import {
  DataTypes,
  Model,
  type CreationOptional,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  type NonAttribute,
  type Sequelize,
} from 'sequelize';
import type { GeoPoint } from '../../database/geo.js';
import {
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  GENDERS,
  REQUEST_STATUSES,
  URGENCY_LEVELS,
  type BloodComponent,
  type BloodGroup,
  type Gender,
  type RequestStatus,
  type UrgencyLevel,
} from '../../shared/domain.js';
import type { BloodBank } from '../blood-banks/blood-bank.model.js';
import type { District } from '../geo/district.model.js';
import type { Division } from '../geo/division.model.js';
import type { Upazila } from '../geo/upazila.model.js';
import type { User } from '../users/user.model.js';
import type { RequestResponse } from './request-response.model.js';

/**
 * An emergency or planned blood request. `uuid` is the public id in URLs.
 * `location` is the hospital's location (public), not the requester's.
 * `escalationTier` tracks the multi-tier broadcast (0 = not yet broadcast, max 3).
 */
export class BloodRequest extends Model<InferAttributes<BloodRequest>, InferCreationAttributes<BloodRequest>> {
  declare id: CreationOptional<number>;
  declare uuid: CreationOptional<string>;
  declare requesterId: ForeignKey<User['id']>;
  declare patientName: string;
  declare patientAge: number | null;
  declare patientGender: Gender | null;
  declare medicalCondition: string | null;
  declare bloodGroup: BloodGroup;
  declare component: BloodComponent;
  declare unitsRequired: number;
  declare unitsFulfilled: CreationOptional<number>;
  declare allowCompatible: CreationOptional<boolean>;
  declare hospitalName: string;
  declare bloodBankId: ForeignKey<BloodBank['id']> | null;
  declare hospitalAddress: string | null;
  declare divisionId: ForeignKey<Division['id']>;
  declare districtId: ForeignKey<District['id']>;
  declare upazilaId: ForeignKey<Upazila['id']> | null;
  declare location: GeoPoint;
  declare urgency: UrgencyLevel;
  declare requiredBy: Date;
  declare contactPhone: string;
  declare prescriptionFileKey: string | null;
  declare status: CreationOptional<RequestStatus>;
  declare escalationTier: CreationOptional<number>;
  declare lastEscalatedAt: Date | null;
  declare fulfilledAt: Date | null;
  declare expiredAt: Date | null;
  declare cancelledAt: Date | null;
  declare cancellationReason: string | null;
  declare chatArchivedAt: Date | null;
  declare idempotencyKey: string | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
  declare deletedAt: Date | null;

  declare responses?: NonAttribute<RequestResponse[]>;

  static initModel(sequelize: Sequelize): typeof BloodRequest {
    return BloodRequest.init(
      {
        id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
        uuid: { type: DataTypes.UUID, allowNull: false, unique: true, defaultValue: DataTypes.UUIDV4 },
        patientName: { type: DataTypes.STRING(120), allowNull: false, validate: { len: [1, 120] } },
        patientAge: { type: DataTypes.TINYINT.UNSIGNED, allowNull: true, validate: { min: 0, max: 130 } },
        patientGender: { type: DataTypes.ENUM(...GENDERS), allowNull: true },
        medicalCondition: { type: DataTypes.STRING(255), allowNull: true },
        bloodGroup: { type: DataTypes.ENUM(...BLOOD_GROUPS), allowNull: false },
        component: { type: DataTypes.ENUM(...BLOOD_COMPONENTS), allowNull: false },
        unitsRequired: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, validate: { min: 1, max: 20 } },
        unitsFulfilled: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 0 },
        allowCompatible: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        hospitalName: { type: DataTypes.STRING(160), allowNull: false },
        hospitalAddress: { type: DataTypes.STRING(255), allowNull: true },
        location: { type: DataTypes.GEOMETRY('POINT'), allowNull: false },
        urgency: { type: DataTypes.ENUM(...URGENCY_LEVELS), allowNull: false },
        requiredBy: { type: DataTypes.DATE, allowNull: false },
        contactPhone: { type: DataTypes.STRING(20), allowNull: false },
        prescriptionFileKey: { type: DataTypes.STRING(255), allowNull: true },
        status: { type: DataTypes.ENUM(...REQUEST_STATUSES), allowNull: false, defaultValue: 'open' },
        escalationTier: {
          type: DataTypes.TINYINT.UNSIGNED,
          allowNull: false,
          defaultValue: 0,
          validate: { min: 0, max: 3 },
        },
        lastEscalatedAt: { type: DataTypes.DATE, allowNull: true },
        fulfilledAt: { type: DataTypes.DATE, allowNull: true },
        expiredAt: { type: DataTypes.DATE, allowNull: true },
        cancelledAt: { type: DataTypes.DATE, allowNull: true },
        cancellationReason: { type: DataTypes.STRING(255), allowNull: true },
        chatArchivedAt: { type: DataTypes.DATE, allowNull: true },
        idempotencyKey: { type: DataTypes.STRING(64), allowNull: true, unique: true },
        createdAt: DataTypes.DATE,
        updatedAt: DataTypes.DATE,
        deletedAt: DataTypes.DATE,
      },
      { sequelize, underscored: true, tableName: 'blood_requests', modelName: 'BloodRequest', paranoid: true },
    );
  }
}
