import {
  DataTypes,
  Model,
  type CreationOptional,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import {
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  INVENTORY_STATUSES,
  type BloodComponent,
  type BloodGroup,
  type InventoryStatus,
} from '../../shared/domain.js';
import type { DonationLog } from '../donors/donation-log.model.js';
import type { BloodBank } from './blood-bank.model.js';

/**
 * One bag or batch of blood in a facility. Batch-level rows make FEFO
 * (first-expiry-first-out) issuing and expiry alerts possible.
 * CONFIDENTIAL: the public only ever sees an aggregate level
 * (in stock / low / out of stock), never these rows.
 */
export class BloodInventory extends Model<
  InferAttributes<BloodInventory>,
  InferCreationAttributes<BloodInventory>
> {
  declare id: CreationOptional<number>;
  declare bloodBankId: ForeignKey<BloodBank['id']>;
  declare donationLogId: ForeignKey<DonationLog['id']> | null;
  declare bagNumber: string;
  declare bloodGroup: BloodGroup;
  declare component: BloodComponent;
  declare quantity: CreationOptional<number>;
  declare volumeMl: number | null;
  declare collectedAt: Date;
  declare expiresAt: Date;
  declare status: CreationOptional<InventoryStatus>;
  declare notes: string | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  static initModel(sequelize: Sequelize): typeof BloodInventory {
    return BloodInventory.init(
      {
        id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
        bagNumber: { type: DataTypes.STRING(64), allowNull: false },
        bloodGroup: { type: DataTypes.ENUM(...BLOOD_GROUPS), allowNull: false },
        component: { type: DataTypes.ENUM(...BLOOD_COMPONENTS), allowNull: false },
        quantity: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 1, validate: { min: 0 } },
        volumeMl: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: true },
        collectedAt: { type: DataTypes.DATE, allowNull: false },
        expiresAt: {
          type: DataTypes.DATE,
          allowNull: false,
          validate: {
            afterCollection(this: BloodInventory, value: Date) {
              if (this.collectedAt && new Date(value) <= new Date(this.collectedAt)) {
                throw new Error('expiresAt must be after collectedAt');
              }
            },
          },
        },
        status: { type: DataTypes.ENUM(...INVENTORY_STATUSES), allowNull: false, defaultValue: 'available' },
        notes: { type: DataTypes.STRING(500), allowNull: true },
        createdAt: DataTypes.DATE,
        updatedAt: DataTypes.DATE,
      },
      { sequelize, underscored: true, tableName: 'blood_inventory', modelName: 'BloodInventory' },
    );
  }
}
