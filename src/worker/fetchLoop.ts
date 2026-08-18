import { env } from '../config/env';
import { sequelize } from '../db/sequelize';
import { IngestState } from '../db/models/IngestState';
import { Message } from '../db/models/Message';
import { fetchMessagesPage, fetchMetrics } from '../provider/client';
import { logger } from '../util/logger';
import { sleep } from '../util/sleep';

async function logProviderMetrics(): Promise<void> {
  try {
    const metrics = await fetchMetrics();
    logger.info(`provider metrics: ${JSON.stringify(metrics)}`);
  } catch (err) {
    logger.warn(`failed to fetch provider metrics: ${(err as Error).message}`);
  }
}

/**
 * Request pacing adapts to the provider's actual rate limit (the allowedRate
 * field, coming from "разрешённая_частота" in /v1/metrics). If the metrics
 * are unavailable at startup, fall back to the default value from env.
 */
async function determinePageDelayMs(): Promise<number> {
  try {
    const metrics = await fetchMetrics();
    const allowedRate = metrics.allowedRate;
    if (typeof allowedRate === 'number' && allowedRate > 0) {
      const delayMs = Math.ceil(1000 / allowedRate);
      logger.info(`fetch: provider allows ${allowedRate} req/s, pacing at ${delayMs}ms/request`);
      return delayMs;
    }
  } catch (err) {
    logger.warn(
      `fetch: could not read rate limit from /v1/metrics, falling back to PAGE_DELAY_MS=${env.pageDelayMs}: ${(err as Error).message}`,
    );
  }
  return env.pageDelayMs;
}

/**
 * Sequentially walks the provider's feed cursor by cursor.
 */
export async function runFetchLoop(): Promise<void> {
  await IngestState.findOrCreate({
    where: { id: 1 },
    defaults: { id: 1, nextCursor: null, completed: false },
  });

  const pageDelayMs = await determinePageDelayMs();

  let reachedEnd: boolean;
  do {
    reachedEnd = await sequelize.transaction(async (t) => {
      const state = await IngestState.findByPk(1, { transaction: t, lock: t.LOCK.UPDATE });
      if (!state) throw new Error('ingest_state row missing');
      if (state.completed) return true;

      const page = await fetchMessagesPage(state.nextCursor);

      if (page.items.length > 0) {
        await Message.bulkCreate(
          page.items.map((m) => ({
            externalId: m.message_id,
            inReplyTo: m.in_reply_to ?? null,
            references: m.references ?? [],
            subject: m.subject ?? '',
            fromAddr: m.from ?? '',
            toAddrs: m.to ?? [],
            sentAt: new Date(m.sent_at),
          })),
          { ignoreDuplicates: true, transaction: t },
        );
      }

      state.nextCursor = page.next_cursor;
      state.completed = page.next_cursor === null;
      await state.save({ transaction: t });

      logger.info(
        `fetch page: +${page.items.length} messages, next_cursor=${page.next_cursor ?? 'null'}`,
      );
      return state.completed;
    });

    if (!reachedEnd) {
      await sleep(pageDelayMs);
    }
  } while (!reachedEnd);

  logger.info('fetch: reached the end of the feed');
  await logProviderMetrics();
}
