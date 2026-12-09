import type { Sequelize, Transaction } from 'sequelize';
import { initModels } from '../models.js';
import { seedSuperAdmin } from './admin.seeder.js';
import { seedDemo } from './demo.seeder.js';
import { seedGeo } from './geo.seeder.js';

export interface SeedOptions {
  /** Also insert labelled demo data. Refused in production. */
  demo?: boolean;
  isProduction?: boolean;
}

/**
 * Seeders are idempotent functions, each run in its own transaction, on every
 * `db:seed`. That keeps reference data in sync and makes re-runs safe.
 */
export async function runSeeders(sequelize: Sequelize, options: SeedOptions = {}): Promise<void> {
  if (options.demo && options.isProduction) {
    throw new Error('Demo data cannot be seeded in production.');
  }
  const models = initModels(sequelize);

  const run = async (name: string, seed: (t: Transaction) => Promise<string>) => {
    const result = await sequelize.transaction((t) => seed(t));
    console.log(`✔ ${name}: ${result}`);
  };

  await run('geo', (t) => seedGeo(models, t));
  await run('super admin', (t) => seedSuperAdmin(models, t));
  if (options.demo) await run('demo', (t) => seedDemo(models, t));
}
