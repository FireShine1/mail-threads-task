import { env } from '../config/env';
import { logger } from '../util/logger';
import { sleep } from '../util/sleep';

export interface ProviderMessage {
  message_id: string;
  in_reply_to: string | null;
  references: string[];
  subject: string;
  from: string;
  to: string[];
  sent_at: string;
}

export interface MessagesPage {
  items: ProviderMessage[];
  next_cursor: string | null;
}

// Base delay before retrying after a 500/503/dropped connection.
const BASE_BACKOFF_MS = 200;
const MAX_BACKOFF_MS = 30_000;

function backoffDelay(attempt: number): number {
  const cap = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** attempt);
  return Math.floor(cap / 2 + Math.random() * (cap / 2));
}

export async function fetchMessagesPage(cursor: string | null): Promise<MessagesPage> {
  const url = new URL('/v1/messages', env.providerUrl);
  url.searchParams.set('limit', String(env.pageLimit));
  if (cursor) url.searchParams.set('cursor', cursor);

  for (let attempt = 0; ; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), env.httpTimeoutMs);
    let res: Response;
    try {
      res = await fetch(url, { signal: controller.signal });
    } catch (err) {
      logger.warn(`provider request failed: ${(err as Error).message}, retrying`);
      await sleep(backoffDelay(attempt));
      continue;
    } finally {
      clearTimeout(timeout);
    }

    if (res.status === 429) {
      const retryAfterHeader = Number(res.headers.get('retry-after'));
      const delay =
        Number.isFinite(retryAfterHeader) && retryAfterHeader > 0
          ? retryAfterHeader * 1000
          : backoffDelay(attempt);
      logger.warn(`provider rate limited (429), waiting ${delay}ms`);
      await sleep(delay);
      continue;
    }

    if (res.status >= 500) {
      const delay = backoffDelay(attempt);
      logger.warn(`provider error ${res.status}, retrying in ${delay}ms`);
      await sleep(delay);
      continue;
    }

    if (!res.ok) {
      const delay = backoffDelay(attempt);
      logger.warn(`unexpected status ${res.status}, retrying in ${delay}ms`);
      await sleep(delay);
      continue;
    }

    return (await res.json()) as MessagesPage;
  }
}

interface ProviderMetricsResponse {
  "обращений_всего": number;
  "успешных": number;
  "отказов_по_частоте": number;
  "из_них_досрочных": number;
  "ошибок_сервиса": number;
  "оборванных_соединений": number;
  "неверных_курсоров": number;
  "страниц_отдано": number;
  "писем_отдано": number;
  "наибольшая_одновременность": number;
  "секунд_с_первого_обращения": number;
  "средняя_частота": number;
  "разрешённая_частота": number;
  "минимально_возможное_время_для_сделанных_обращений": number;
  "подсказка": string;
}

export interface ProviderMetrics {
  totalRequests: number;
  successful: number;
  rateLimitedCount: number;
  prematureRateLimitedCount: number;
  serviceErrors: number;
  droppedConnections: number;
  invalidCursors: number;
  pagesServed: number;
  messagesServed: number;
  maxConcurrency: number;
  secondsSinceFirstRequest: number;
  averageRate: number;
  allowedRate: number;
  minPossibleTimeForRequestsMade: number;
  hint: string;
}

function mapProviderMetrics(raw: ProviderMetricsResponse): ProviderMetrics {
  return {
    totalRequests: raw["обращений_всего"],
    successful: raw["успешных"],
    rateLimitedCount: raw["отказов_по_частоте"],
    prematureRateLimitedCount: raw["из_них_досрочных"],
    serviceErrors: raw["ошибок_сервиса"],
    droppedConnections: raw["оборванных_соединений"],
    invalidCursors: raw["неверных_курсоров"],
    pagesServed: raw["страниц_отдано"],
    messagesServed: raw["писем_отдано"],
    maxConcurrency: raw["наибольшая_одновременность"],
    secondsSinceFirstRequest: raw["секунд_с_первого_обращения"],
    averageRate: raw["средняя_частота"],
    allowedRate: raw["разрешённая_частота"],
    minPossibleTimeForRequestsMade: raw["минимально_возможное_время_для_сделанных_обращений"],
    hint: raw["подсказка"],
  };
}

export async function fetchMetrics(): Promise<ProviderMetrics> {
  const url = new URL('/v1/metrics', env.providerUrl);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.httpTimeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`unexpected status ${res.status}`);
    }
    const raw = (await res.json()) as ProviderMetricsResponse;
    return mapProviderMetrics(raw);
  } finally {
    clearTimeout(timeout);
  }
}
