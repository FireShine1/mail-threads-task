import fs from 'node:fs';
import path from 'node:path';
import { runMigrations } from '../db/runMigrations';
import { sequelize } from '../db/sequelize';
import { DsuNode } from '../db/models/DsuNode';
import { Message } from '../db/models/Message';
import { MemoryDsuStore } from '../dsu/memoryStore';
import { find } from '../dsu/unionFind';
import { resolveParentId } from '../domain/parentId';
import { logger } from '../util/logger';

async function main(): Promise<void> {
  await runMigrations();

  const outDir = path.resolve(process.cwd(), 'out');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'result.jsonl');

  const [messages, dsuRows] = await Promise.all([
    Message.findAll({ raw: true }),
    DsuNode.findAll({ raw: true }),
  ]);

  logger.info(`exporter: loaded ${messages.length} messages, ${dsuRows.length} dsu nodes`);

  const store = new MemoryDsuStore();
  store.loadFrom(dsuRows);

  const existingIds = new Set(messages.map((m) => m.externalId));

  const out = fs.createWriteStream(outPath, { encoding: 'utf8' });

  for (const m of messages) {
    const root = await find(store, m.externalId);
    const parentId = resolveParentId(
      { externalId: m.externalId, inReplyTo: m.inReplyTo, references: m.references },
      existingIds,
    );

    const line = {
      external_id: m.externalId,
      thread_key: `t-${root}`,
      parent_id: parentId ?? '',
      sent_at: new Date(m.sentAt).toISOString(),
      subject: m.subject,
    };
    out.write(`${JSON.stringify(line)}\n`);
  }

  await new Promise<void>((resolve, reject) => {
    out.end((err?: Error | null) => (err ? reject(err) : resolve()));
  });

  logger.info(`exporter: wrote ${messages.length} lines to ${outPath}`);
}

main()
  .then(() => sequelize.close())
  .then(() => process.exit(0))
  .catch(async (err) => {
    logger.error(`exporter failed: ${err.stack ?? err}`);
    await sequelize.close().catch(() => {});
    process.exit(1);
  });
