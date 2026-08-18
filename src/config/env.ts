import 'dotenv/config';

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Environment variable ${name} is required`);
  }
  return value;
}

export const env = {
  providerUrl: process.env.PROVIDER_URL ?? 'http://localhost:8080',
  databaseUrl: required('DATABASE_URL'),
  pageLimit: Number(process.env.PAGE_LIMIT ?? 200),
  pageDelayMs: Number(process.env.PAGE_DELAY_MS ?? 150),
  httpTimeoutMs: Number(process.env.HTTP_TIMEOUT_MS ?? 4_000),
  analyzerBatchSize: Number(process.env.ANALYZER_BATCH_SIZE ?? 200),
  analyzerPollIntervalMs: Number(process.env.ANALYZER_POLL_INTERVAL_MS ?? 500),
};
