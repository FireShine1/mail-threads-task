import { env } from '../config/env';
import { sequelize } from '../db/sequelize';
import { IngestState } from '../db/models/IngestState';
import { Message } from '../db/models/Message';
import { DsuNode } from '../db/models/DsuNode';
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

    for (const msg of batch) {
      for (const link of linksOf(msg)) {
        await union(dsu, msg.externalId, link);
      }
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
