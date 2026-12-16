import { Sequelize } from 'sequelize';
import { config } from '../config/index.js';

export interface DatabaseOptions {
  host: string;
  port: number;
  name: string;
  user: string;
  password: string;
  poolMax: number;
  logging: boolean;
}

export function createSequelize(options: DatabaseOptions): Sequelize {
  return new Sequelize(options.name, options.user, options.password, {
    host: options.host,
    port: options.port,
    dialect: 'mysql',
    // Store and read every DATETIME as UTC; the client localizes for display.
    timezone: '+00:00',
    logging: options.logging ? (sql) => console.debug(sql) : false,
    pool: { max: options.poolMax, min: 0, acquire: 30_000, idle: 10_000 },
    dialectOptions: {
      charset: 'utf8mb4',
      dateStrings: false,
      // MySQL 8 caching_sha2_password requires public key retrieval on non-TLS local connections.
      allowPublicKeyRetrieval: !config.isProduction,
    },
    define: {
      underscored: true, // snake_case columns, camelCase attributes
      charset: 'utf8mb4',
      collate: 'utf8mb4_0900_ai_ci',
      timestamps: true,
    },
  });
}

/** Application-wide connection, configured from the validated environment. */
export const sequelize = createSequelize(config.database);
