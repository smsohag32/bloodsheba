import type { Sequelize } from 'sequelize';
import { AuditLog } from '../modules/audit/audit-log.model.js';
import { OtpCode } from '../modules/auth/otp-code.model.js';
import { RefreshToken } from '../modules/auth/refresh-token.model.js';
import { BloodBank } from '../modules/blood-banks/blood-bank.model.js';
import { BloodInventory } from '../modules/blood-banks/blood-inventory.model.js';
import { BloodCamp } from '../modules/camps/blood-camp.model.js';
import { CampRegistration } from '../modules/camps/camp-registration.model.js';
import { ChatMessage } from '../modules/chat/chat-message.model.js';
import { DonationLog } from '../modules/donors/donation-log.model.js';
import { DonorProfile } from '../modules/donors/donor-profile.model.js';
import { District } from '../modules/geo/district.model.js';
import { Division } from '../modules/geo/division.model.js';
import { Upazila } from '../modules/geo/upazila.model.js';
import { Report } from '../modules/moderation/report.model.js';
import { NotificationLog } from '../modules/notifications/notification-log.model.js';
import { OrganizationMember } from '../modules/organizations/organization-member.model.js';
import { Organization } from '../modules/organizations/organization.model.js';
import { BloodRequest } from '../modules/requests/blood-request.model.js';
import { RequestResponse } from '../modules/requests/request-response.model.js';
import { User } from '../modules/users/user.model.js';

/**
 * Models are owned by their modules; this file only registers them and wires
 * the associations, so cross-module relations live in one reviewable place.
 *
 * The schema itself is owned by migrations (never `sequelize.sync()`).
 * `onDelete` here mirrors the FK rules in the migrations.
 */

export const models = {
  Division,
  District,
  Upazila,
  User,
  DonorProfile,
  DonationLog,
  Organization,
  OrganizationMember,
  BloodBank,
  BloodInventory,
  BloodRequest,
  RequestResponse,
  BloodCamp,
  CampRegistration,
  ChatMessage,
  NotificationLog,
  Report,
  AuditLog,
  RefreshToken,
  OtpCode,
} as const;

export type Models = typeof models;

const initialized = new WeakSet<Sequelize>();

export function initModels(sequelize: Sequelize): Models {
  if (initialized.has(sequelize)) return models;

  for (const model of Object.values(models)) {
    model.initModel(sequelize);
  }
  associate();
  initialized.add(sequelize);
  return models;
}

function associate(): void {
  const restrict = { onDelete: 'RESTRICT', onUpdate: 'CASCADE' } as const;
  const cascade = { onDelete: 'CASCADE', onUpdate: 'CASCADE' } as const;
  const setNull = { onDelete: 'SET NULL', onUpdate: 'CASCADE' } as const;

  // ── Geography ────────────────────────────────────────────
  Division.hasMany(District, { foreignKey: 'divisionId', as: 'districts', ...restrict });
  District.belongsTo(Division, { foreignKey: 'divisionId', as: 'division' });
  District.hasMany(Upazila, { foreignKey: 'districtId', as: 'upazilas', ...restrict });
  Upazila.belongsTo(District, { foreignKey: 'districtId', as: 'district' });

  // ── Users & donors ───────────────────────────────────────
  User.hasOne(DonorProfile, { foreignKey: 'userId', as: 'donorProfile', ...cascade });
  DonorProfile.belongsTo(User, { foreignKey: 'userId', as: 'user' });
  DonorProfile.belongsTo(Division, { foreignKey: 'divisionId', as: 'division', ...restrict });
  DonorProfile.belongsTo(District, { foreignKey: 'districtId', as: 'district', ...restrict });
  DonorProfile.belongsTo(Upazila, { foreignKey: 'upazilaId', as: 'upazila', ...setNull });

  User.hasMany(DonationLog, { foreignKey: 'donorId', as: 'donations', ...restrict });
  DonationLog.belongsTo(User, { foreignKey: 'donorId', as: 'donor' });
  DonationLog.belongsTo(User, { foreignKey: 'verifiedById', as: 'verifiedBy', ...setNull });
  DonationLog.belongsTo(BloodRequest, { foreignKey: 'requestId', as: 'request', ...setNull });
  DonationLog.belongsTo(BloodCamp, { foreignKey: 'campId', as: 'camp', ...setNull });
  DonationLog.belongsTo(BloodBank, { foreignKey: 'bloodBankId', as: 'bloodBank', ...setNull });

  // ── Organizations ────────────────────────────────────────
  Organization.belongsTo(User, { foreignKey: 'createdById', as: 'createdBy', ...setNull });
  Organization.belongsTo(Division, { foreignKey: 'divisionId', as: 'division', ...setNull });
  Organization.belongsTo(District, { foreignKey: 'districtId', as: 'district', ...setNull });
  Organization.hasMany(OrganizationMember, { foreignKey: 'organizationId', as: 'members', ...cascade });
  OrganizationMember.belongsTo(Organization, { foreignKey: 'organizationId', as: 'organization' });
  User.hasMany(OrganizationMember, { foreignKey: 'userId', as: 'memberships', ...cascade });
  OrganizationMember.belongsTo(User, { foreignKey: 'userId', as: 'user' });
  OrganizationMember.belongsTo(User, { foreignKey: 'endorsedById', as: 'endorsedBy', ...setNull });

  // ── Blood banks & inventory ──────────────────────────────
  Organization.hasMany(BloodBank, { foreignKey: 'organizationId', as: 'facilities', ...restrict });
  BloodBank.belongsTo(Organization, { foreignKey: 'organizationId', as: 'organization' });
  BloodBank.belongsTo(Division, { foreignKey: 'divisionId', as: 'division', ...restrict });
  BloodBank.belongsTo(District, { foreignKey: 'districtId', as: 'district', ...restrict });
  BloodBank.belongsTo(Upazila, { foreignKey: 'upazilaId', as: 'upazila', ...setNull });
  BloodBank.hasMany(BloodInventory, { foreignKey: 'bloodBankId', as: 'inventory', ...restrict });
  BloodInventory.belongsTo(BloodBank, { foreignKey: 'bloodBankId', as: 'bloodBank' });
  BloodInventory.belongsTo(DonationLog, { foreignKey: 'donationLogId', as: 'donationLog', ...setNull });

  // ── Requests & responses ─────────────────────────────────
  User.hasMany(BloodRequest, { foreignKey: 'requesterId', as: 'bloodRequests', ...restrict });
  BloodRequest.belongsTo(User, { foreignKey: 'requesterId', as: 'requester' });
  BloodRequest.belongsTo(BloodBank, { foreignKey: 'bloodBankId', as: 'bloodBank', ...setNull });
  BloodRequest.belongsTo(Division, { foreignKey: 'divisionId', as: 'division', ...restrict });
  BloodRequest.belongsTo(District, { foreignKey: 'districtId', as: 'district', ...restrict });
  BloodRequest.belongsTo(Upazila, { foreignKey: 'upazilaId', as: 'upazila', ...setNull });
  BloodRequest.hasMany(RequestResponse, { foreignKey: 'requestId', as: 'responses', ...cascade });
  RequestResponse.belongsTo(BloodRequest, { foreignKey: 'requestId', as: 'request' });
  User.hasMany(RequestResponse, { foreignKey: 'donorId', as: 'requestResponses', ...cascade });
  RequestResponse.belongsTo(User, { foreignKey: 'donorId', as: 'donor' });

  // ── Camps ────────────────────────────────────────────────
  Organization.hasMany(BloodCamp, { foreignKey: 'organizationId', as: 'camps', ...restrict });
  BloodCamp.belongsTo(Organization, { foreignKey: 'organizationId', as: 'organization' });
  BloodCamp.belongsTo(User, { foreignKey: 'createdById', as: 'createdBy', ...setNull });
  BloodCamp.belongsTo(Division, { foreignKey: 'divisionId', as: 'division', ...restrict });
  BloodCamp.belongsTo(District, { foreignKey: 'districtId', as: 'district', ...restrict });
  BloodCamp.hasMany(CampRegistration, { foreignKey: 'campId', as: 'registrations', ...cascade });
  CampRegistration.belongsTo(BloodCamp, { foreignKey: 'campId', as: 'camp' });
  CampRegistration.belongsTo(User, { foreignKey: 'userId', as: 'user', ...cascade });
  CampRegistration.belongsTo(User, { foreignKey: 'checkedInById', as: 'checkedInBy', ...setNull });
  CampRegistration.belongsTo(DonationLog, { foreignKey: 'donationLogId', as: 'donationLog', ...setNull });

  // ── Chat ─────────────────────────────────────────────────
  RequestResponse.hasMany(ChatMessage, { foreignKey: 'responseId', as: 'messages', ...cascade });
  ChatMessage.belongsTo(RequestResponse, { foreignKey: 'responseId', as: 'response' });
  ChatMessage.belongsTo(User, { foreignKey: 'senderId', as: 'sender', ...setNull });

  // ── Notifications & moderation ───────────────────────────
  NotificationLog.belongsTo(User, { foreignKey: 'userId', as: 'user', ...setNull });
  Report.belongsTo(User, { foreignKey: 'reporterId', as: 'reporter', ...setNull });
  Report.belongsTo(User, { foreignKey: 'reportedUserId', as: 'reportedUser', ...setNull });
  Report.belongsTo(User, { foreignKey: 'assignedToId', as: 'assignedTo', ...setNull });
  Report.belongsTo(User, { foreignKey: 'resolvedById', as: 'resolvedBy', ...setNull });

  // ── Auth sessions & OTP ──────────────────────────────────
  User.hasMany(RefreshToken, { foreignKey: 'userId', as: 'refreshTokens', ...cascade });
  RefreshToken.belongsTo(User, { foreignKey: 'userId', as: 'user' });
  RefreshToken.belongsTo(RefreshToken, { foreignKey: 'replacedById', as: 'replacedBy', ...setNull });
  User.hasMany(OtpCode, { foreignKey: 'userId', as: 'otpCodes', ...cascade });
  OtpCode.belongsTo(User, { foreignKey: 'userId', as: 'user' });
  // AuditLog has no associations by design (see its model).
}
