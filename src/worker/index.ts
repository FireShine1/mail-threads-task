import { ChildProcess, fork } from 'node:child_process';
import path from 'node:path';
import { runMigrations } from '../db/runMigrations';
import { sequelize } from '../db/sequelize';
import { logger } from '../util/logger';
import { runFetchLoop } from './fetchLoop';

function waitForExit(child: ChildProcess): Promise<number> {
  return new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('exit', (code) => resolve(code ?? 1));
  });
}

async function main(): Promise<void> {
  await runMigrations();

  const analyzerPath = path.join(__dirname, 'analyzer.js');
  const analyzer = fork(analyzerPath, { stdio: ['inherit', 'inherit', 'inherit', 'ipc'] });
  const analyzerExit = waitForExit(analyzer);

  await runFetchLoop();
  logger.info('worker: fetch finished, waiting for analyzer to drain the queue');

  const analyzerExitCode = await analyzerExit;
  if (analyzerExitCode !== 0) {
    throw new Error(`analyzer process exited with code ${analyzerExitCode}`);
  }

  logger.info('worker: done');
}

main()
  .then(() => sequelize.close())
  .then(() => process.exit(0))
  .catch(async (err) => {
    logger.error(`worker failed: ${err.stack ?? err}`);
    await sequelize.close().catch(() => {});
    process.exit(1);
  });
