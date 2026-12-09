import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { QueryInterface, Sequelize } from 'sequelize';
import { SequelizeStorage, Umzug, type MigrationFn } from 'umzug';

interface MigrationModule {
  up: MigrationFn<QueryInterface>;
  down: MigrationFn<QueryInterface>;
}

const migrationsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');

/**
 * Umzug migrator. Migrations are TypeScript in development (run via tsx) and
 * compiled JavaScript in production. Names are stored without the extension
 * so both resolve to the same history row in `schema_migrations`.
 *
 * MySQL DDL auto-commits, so a migration cannot be rolled back atomically:
 * keep each migration small and focused on one table group.
 */
export function createMigrator(sequelize: Sequelize, options: { silent?: boolean } = {}) {
  return new Umzug<QueryInterface>({
    migrations: {
      glob: ['*.{ts,js}', { cwd: migrationsDir, ignore: ['*.d.ts', '*.map'] }],
      resolve: ({ name, path: filepath, context }) => {
        if (!filepath) throw new Error(`Migration ${name} has no file path`);
        const load = () => import(pathToFileURL(filepath).href) as Promise<MigrationModule>;
        const baseName = name.replace(/\.(ts|js)$/, '');
        return {
          name: baseName,
          up: async () => (await load()).up({ name: baseName, path: filepath, context }),
          down: async () => (await load()).down({ name: baseName, path: filepath, context }),
        };
      },
    },
    context: sequelize.getQueryInterface(),
    storage: new SequelizeStorage({ sequelize, tableName: 'schema_migrations' }),
    logger: options.silent ? undefined : console,
  });
}

export type Migrator = ReturnType<typeof createMigrator>;
