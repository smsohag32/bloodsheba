import { DataTypes, type QueryInterface } from 'sequelize';
import type { MigrationFn } from 'umzug';
import { TABLE_OPTIONS, createdAt, pk } from '../migration-helpers.js';

export const up: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.createTable(
    'audit_logs',
    {
      id: pk('bigint'),
      // No FK on purpose: the trail must survive, unchanged, any user removal.
      actor_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
      actor_role: { type: DataTypes.STRING(40), allowNull: true },
      action: { type: DataTypes.STRING(80), allowNull: false },
      entity_type: { type: DataTypes.STRING(40), allowNull: false },
      entity_id: { type: DataTypes.STRING(64), allowNull: true },
      changes: { type: DataTypes.JSON, allowNull: true },
      ip_address: { type: DataTypes.STRING(45), allowNull: true },
      user_agent: { type: DataTypes.STRING(255), allowNull: true },
      correlation_id: { type: DataTypes.STRING(64), allowNull: true },
      created_at: createdAt(),
    },
    TABLE_OPTIONS,
  );
  await qi.addIndex('audit_logs', ['entity_type', 'entity_id', 'created_at'], { name: 'audit_logs_entity' });
  await qi.addIndex('audit_logs', ['actor_id', 'created_at'], { name: 'audit_logs_actor' });
  await qi.addIndex('audit_logs', ['action', 'created_at'], { name: 'audit_logs_action' });

  // Immutability is enforced by the database itself, not only by app code:
  // any UPDATE or DELETE, from any client, is rejected.
  await qi.sequelize.query(`
    CREATE TRIGGER audit_logs_block_update BEFORE UPDATE ON audit_logs
    FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'audit_logs is append-only'
  `);
  await qi.sequelize.query(`
    CREATE TRIGGER audit_logs_block_delete BEFORE DELETE ON audit_logs
    FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'audit_logs is append-only'
  `);
};

export const down: MigrationFn<QueryInterface> = async ({ context: qi }) => {
  await qi.sequelize.query('DROP TRIGGER IF EXISTS audit_logs_block_delete');
  await qi.sequelize.query('DROP TRIGGER IF EXISTS audit_logs_block_update');
  await qi.dropTable('audit_logs');
};
