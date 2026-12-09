/**
 * Domain vocabulary shared by models, validation and (later) the API.
 * MySQL ENUMs are part of the schema: migrations keep their own frozen copies of
 * these values, so adding a value here also needs a new migration that alters
 * the column. tests/db/schema.test.ts fails if the two drift apart.
 */

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export const BLOOD_COMPONENTS = ['whole_blood', 'packed_rbc', 'platelets', 'plasma'] as const;
export type BloodComponent = (typeof BLOOD_COMPONENTS)[number];

export const GENDERS = ['male', 'female', 'other'] as const;
export type Gender = (typeof GENDERS)[number];

export const LANGUAGES = ['en', 'bn'] as const;
export type Language = (typeof LANGUAGES)[number];

/**
 * Platform-wide role. Context roles (hospital manager, club admin) come from
 * organization_members, and "donor" from having a donor profile, so one person
 * can be a donor, a requester and a club admin at once.
 */
export const PLATFORM_ROLES = ['user', 'moderator', 'super_admin'] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export const USER_STATUSES = ['active', 'suspended', 'deactivated'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const ELIGIBILITY_STATUSES = ['eligible', 'cooldown', 'deferred', 'ineligible'] as const;
export type EligibilityStatus = (typeof ELIGIBILITY_STATUSES)[number];

export const ORGANIZATION_TYPES = [
  'university_club',
  'ngo',
  'volunteer_group',
  'hospital',
  'blood_bank',
] as const;
export type OrganizationType = (typeof ORGANIZATION_TYPES)[number];

export const ORGANIZATION_STATUSES = ['pending', 'active', 'suspended'] as const;
export type OrganizationStatus = (typeof ORGANIZATION_STATUSES)[number];

export const ORGANIZATION_MEMBER_ROLES = ['owner', 'admin', 'manager', 'coordinator', 'member'] as const;
export type OrganizationMemberRole = (typeof ORGANIZATION_MEMBER_ROLES)[number];

export const MEMBERSHIP_STATUSES = ['invited', 'active', 'removed'] as const;
export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number];

export const BLOOD_BANK_STATUSES = ['active', 'inactive'] as const;
export type BloodBankStatus = (typeof BLOOD_BANK_STATUSES)[number];

export const INVENTORY_STATUSES = [
  'available',
  'reserved',
  'issued',
  'transferred',
  'expired',
  'discarded',
] as const;
export type InventoryStatus = (typeof INVENTORY_STATUSES)[number];

export const URGENCY_LEVELS = ['critical', 'urgent', 'standard'] as const;
export type UrgencyLevel = (typeof URGENCY_LEVELS)[number];

/** Request-level lifecycle. Per-donor progress lives on request_responses. */
export const REQUEST_STATUSES = ['open', 'donor_assigned', 'fulfilled', 'expired', 'cancelled'] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

/** Per-donor lifecycle: notified → accepted → on_the_way → at_hospital → donated. */
export const RESPONSE_STATUSES = [
  'notified',
  'accepted',
  'declined',
  'on_the_way',
  'at_hospital',
  'donated',
  'cancelled',
  'no_show',
] as const;
export type ResponseStatus = (typeof RESPONSE_STATUSES)[number];

export const RESPONSE_SOURCES = ['notification', 'search', 'self'] as const;
export type ResponseSource = (typeof RESPONSE_SOURCES)[number];

export const DONATION_VERIFICATION_STATUSES = ['pending', 'verified', 'rejected'] as const;
export type DonationVerificationStatus = (typeof DONATION_VERIFICATION_STATUSES)[number];

export const CAMP_STATUSES = ['draft', 'published', 'ongoing', 'completed', 'cancelled'] as const;
export type CampStatus = (typeof CAMP_STATUSES)[number];

export const CAMP_REGISTRATION_STATUSES = [
  'registered',
  'checked_in',
  'donated',
  'cancelled',
  'no_show',
] as const;
export type CampRegistrationStatus = (typeof CAMP_REGISTRATION_STATUSES)[number];

export const CHAT_MESSAGE_TYPES = ['text', 'quick_action', 'system'] as const;
export type ChatMessageType = (typeof CHAT_MESSAGE_TYPES)[number];

export const NOTIFICATION_CHANNELS = ['sms', 'push', 'web_push', 'whatsapp', 'email', 'in_app'] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export const NOTIFICATION_STATUSES = ['queued', 'sent', 'delivered', 'failed', 'dead'] as const;
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];

export const REPORT_TARGET_TYPES = ['user', 'blood_request', 'organization', 'chat_message'] as const;
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

export const REPORT_REASONS = [
  'fake_number',
  'broker_scam',
  'fake_request',
  'harassment',
  'impersonation',
  'inappropriate',
  'other',
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_STATUSES = ['open', 'under_review', 'resolved', 'dismissed'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const OTP_CHANNELS = ['sms', 'email'] as const;
export type OtpChannel = (typeof OTP_CHANNELS)[number];

export const OTP_PURPOSES = ['phone_verification', 'password_reset', 'login'] as const;
export type OtpPurpose = (typeof OTP_PURPOSES)[number];
