import { SequelizeStorage, Umzug } from 'umzug';
import { sequelize } from './sequelize';
import { logger } from '../util/logger';

export async function runMigrations(): Promise<void> {
  const umzug = new Umzug({
    migrations: {
      glob: ['migrations/*.js', { cwd: __dirname }],
    },
    context: sequelize.getQueryInterface(),
    storage: new SequelizeStorage({ sequelize }),
    logger: undefined,
  });

  const pending = await umzug.pending();
  if (pending.length > 0) {
    logger.info(`applying ${pending.length} migration(s): ${pending.map((m) => m.name).join(', ')}`);
  }
  await umzug.up();
}
