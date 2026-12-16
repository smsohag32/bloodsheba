/**
 * Database CLI:  tsx src/database/cli.ts <command> [options]
 *
 *   create              Create the dev and test databases if missing
 *   migrate             Apply pending migrations
 *   rollback [--to 0]   Revert the last migration, or everything with --to 0
 *   status              List executed and pending migrations
 *   seed [--demo]       Run idempotent seeders (--demo: sample data, dev only)
 *   reset [--demo]      Revert all, migrate, seed (refused in production)
 */
import { Sequelize } from 'sequelize';
import { config, env } from '../config/index.js';
import { sequelize } from './connection.js';
import { createMigrator } from './migrator.js';
import { runSeeders } from './seeders/index.js';

const SAFE_IDENTIFIER = /^[A-Za-z0-9_]+$/;

async function createDatabases(): Promise<void> {
  const names = [...new Set([env.DB_NAME, env.DB_TEST_NAME])];
  const admin = new Sequelize('', config.database.user, config.database.password, {
    host: config.database.host,
    port: config.database.port,
    dialect: 'mysql',
    logging: false,
    dialectOptions: {
      allowPublicKeyRetrieval: !config.isProduction,
    },
  });
  try {
    for (const name of names) {
      if (!SAFE_IDENTIFIER.test(name)) throw new Error(`Unsafe database name: ${name}`);
      await admin.query(
        `CREATE DATABASE IF NOT EXISTS \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`,
      );
      console.log(`✔ database ready: ${name}`);
    }
  } finally {
    await admin.close();
  }
}

function assertNotProduction(command: string): void {
  if (config.isProduction) {
    throw new Error(`"${command}" is disabled in production.`);
  }
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);
  const demo = args.includes('--demo');
  const option = (flag: string) => {
    const index = args.indexOf(flag);
    return index >= 0 ? args[index + 1] : undefined;
  };

  if (command === 'create') {
    await createDatabases();
    return;
  }

  const migrator = createMigrator(sequelize);
  try {
    switch (command) {
      case 'migrate': {
        const applied = await migrator.up();
        console.log(applied.length ? `✔ applied ${applied.length} migration(s)` : '✔ schema is up to date');
        break;
      }
      case 'rollback': {
        const to = option('--to');
        if (to === '0') assertNotProduction('rollback --to 0');
        const reverted = to === '0' ? await migrator.down({ to: 0 }) : await migrator.down();
        console.log(`✔ reverted ${reverted.length} migration(s)`);
        break;
      }
      case 'status': {
        const executed = await migrator.executed();
        const pending = await migrator.pending();
        executed.forEach((m) => console.log(`  ✔ ${m.name}`));
        pending.forEach((m) => console.log(`  … ${m.name} (pending)`));
        console.log(`${executed.length} executed, ${pending.length} pending — database: ${config.database.name}`);
        break;
      }
      case 'seed': {
        await runSeeders(sequelize, { demo, isProduction: config.isProduction });
        break;
      }
      case 'reset': {
        assertNotProduction('reset');
        await migrator.down({ to: 0 });
        await migrator.up();
        await runSeeders(sequelize, { demo, isProduction: config.isProduction });
        console.log('✔ database reset');
        break;
      }
      default:
        console.error('Usage: cli.ts <create|migrate|rollback|status|seed|reset> [--demo]');
        process.exitCode = 1;
    }
  } finally {
    await sequelize.close();
  }
}

main().catch((error: unknown) => {
  console.error('✖', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
