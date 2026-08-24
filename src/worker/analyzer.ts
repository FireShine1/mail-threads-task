import { env } from '../config/env';
import { sequelize } from '../db/sequelize';
import { IngestState } from '../db/models/IngestState';
import { Message } from '../db/models/Message';
import { DsuNode } from '../db/models/DsuNode';
import { PendingRef } from '../db/models/PendingRef';
import { MemoryDsuStore } from '../dsu/memoryStore';
import { union } from '../dsu/unionFind';
import { linksOf } from '../domain/links';
import { logger } from '../util/logger';
import { sleep } from '../util/sleep';

const dsu = new MemoryDsuStore();

async function loadDsu(): Promise<void> {
  const rows = await DsuNode.findAll({ raw: true });
  dsu.loadFrom(rows);
  logger.info(`analyzer: loaded ${rows.length} dsu node(s) into memory`);
}

async function processBatch(): Promise<number> {
  let changedNodes: Array<{ id: string; parent: string; rank: number }> = [];

  const processedCount = await sequelize.transaction(async (t) => {
    const batch = await Message.findAll({
      where: { analyzedAt: null },
      limit: env.analyzerBatchSize,
      transaction: t,
      lock: t.LOCK.UPDATE,
      skipLocked: true,
    });

    if (batch.length === 0) return 0;

    const batchIds = batch.map((m) => m.externalId);

    // A message that showed up earlier may have linked to one of these ids before it existed.
    // Resolve those now that the id is backed by a real message.
    const resolved = await PendingRef.findAll({ where: { toId: batchIds }, transaction: t });
    for (const p of resolved) {
      await union(dsu, p.fromId, p.toId);
    }
    if (resolved.length > 0) {
      await PendingRef.destroy({ where: { toId: batchIds }, transaction: t });
    }

    // A link only merges conversations when it points at a message that actually exists.
    // Links to ids with no message behind them are parked in pending_refs instead of
    // being unioned right away, so an id that never arrives can never become a merge hub.
    const linksByMsg = new Map(batch.map((msg) => [msg.externalId, linksOf(msg)] as const));
    const allLinks = new Set<string>();
    for (const links of linksByMsg.values()) {
      for (const link of links) allLinks.add(link);
    }

    const existingIds = new Set<string>(batchIds);
    if (allLinks.size > 0) {
      const existing = await Message.findAll({
        where: { externalId: [...allLinks] },
        attributes: ['externalId'],
        transaction: t,
      });
      for (const m of existing) existingIds.add(m.externalId);
    }

    const newPending: Array<{ fromId: string; toId: string }> = [];
    for (const msg of batch) {
      for (const link of linksByMsg.get(msg.externalId) ?? []) {
        if (existingIds.has(link)) {
          await union(dsu, msg.externalId, link);
        } else {
          newPending.push({ fromId: msg.externalId, toId: link });
        }
      }
    }
    if (newPending.length > 0) {
      await PendingRef.bulkCreate(newPending, { ignoreDuplicates: true, transaction: t });
    }

    changedNodes = dsu.peekDirty();
    if (changedNodes.length > 0) {
      await DsuNode.bulkCreate(changedNodes, {
        updateOnDuplicate: ['parent', 'rank'],
        transaction: t,
      });
    }

    await Message.update(
      { analyzedAt: new Date() },
      { where: { externalId: batch.map((m) => m.externalId) }, transaction: t },
    );

    return batch.length;
  });

  dsu.clearDirty(changedNodes.map((n) => n.id));
  return processedCount;
}

async function isIngestDone(): Promise<boolean> {
  const state = await IngestState.findByPk(1);
  return Boolean(state?.completed);
}

export async function runAnalyzerLoop(): Promise<void> {
  logger.info('analyzer started');
  await loadDsu();
  let done = false;
  do {
    const processed = await processBatch();
    if (processed > 0) {
      logger.info(`analyzer processed ${processed} message(s)`);
      continue;
    }
    done = await isIngestDone();
    if (done) {
      logger.info('analyzer: queue drained and fetch completed, exiting');
    } else {
      await sleep(env.analyzerPollIntervalMs);
    }
  } while (!done);
}

if (require.main === module) {
  runAnalyzerLoop()
    .then(() => process.exit(0))
    .catch((err) => {
      logger.error(`analyzer failed: ${err.stack ?? err}`);
      process.exit(1);
    });
}
