import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import type { BloodComponent, BloodGroup, UrgencyLevel } from '@/lib/constants';
import { clearSession, setSession, type AuthUser } from './authSlice';
import type { RootState } from './store';

interface ApiEnvelope<T> {
  success: true;
  data: T;
}

export interface PublicDonorCard {
  donorUuid: string;
  fullName: string;
  maskedPhone: string;
  bloodGroup: BloodGroup;
  isExactMatch: boolean;
  divisionId: number;
  districtId: number;
  upazilaId: number | null;
  approximateLocation: { lat: number; lng: number } | null;
  distanceKm: number | null;
  isAvailable: boolean;
  eligibilityStatus: 'eligible' | 'cooldown' | 'deferred' | 'ineligible';
  totalDonations: number;
  badges: {
    phoneVerified: boolean;
    idVerified: boolean;
    regularDonor: boolean;
  };
}

export interface DonorSearchResult {
  items: PublicDonorCard[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
  disclaimer: string;
}

export interface SelfDonorProfile {
  id: number;
  userId: number;
  bloodGroup: BloodGroup;
  gender: 'male' | 'female' | 'other' | null;
  dateOfBirth: string | null;
  weightKg: number | null;
  divisionId: number;
  districtId: number;
  upazilaId: number | null;
  addressLine: string | null;
  location: { lat: number; lng: number };
  isAvailable: boolean;
  showOnMap: boolean;
  allowEmergencySms: boolean;
  totalDonations: number;
  lastDonatedAt: string | null;
  eligibility: {
    eligible: boolean;
    status: 'eligible' | 'cooldown' | 'deferred' | 'ineligible';
    reasons: string[];
    nextEligibleAt: string | null;
    daysRemaining: number;
  };
}

export interface DonationLogItem {
  id: number;
  uuid: string;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  units: number;
  donatedAt: string;
  locationName: string | null;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  nextEligibleAt: string | null;
}

export interface RequestResponseItem {
  id: number;
  donorUuid: string;
  donorName: string;
  contactPhone: string;
  contactRevealed: boolean;
  status:
    | 'notified'
    | 'accepted'
    | 'declined'
    | 'on_the_way'
    | 'at_hospital'
    | 'donated'
    | 'cancelled'
    | 'no_show';
  etaMinutes: number | null;
  distanceKm: number | null;
  respondedAt: string | null;
  arrivedAt: string | null;
  donatedAt: string | null;
}

export interface BloodRequestItem {
  uuid: string;
  patientName: string;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  unitsRequired: number;
  unitsFulfilled: number;
  hospitalName: string;
  hospitalAddress: string | null;
  divisionId: number;
  districtId: number;
  location: { lat: number; lng: number };
  urgency: UrgencyLevel;
  requiredBy: string;
  contactPhone: string;
  contactRevealed: boolean;
  status: 'open' | 'donor_assigned' | 'fulfilled' | 'expired' | 'cancelled';
  escalationTier: number;
  createdAt: string;
  responses?: RequestResponseItem[];
}

export interface ChatMessageItem {
  id: number;
  responseId: number;
  senderRole: 'requester' | 'donor' | 'system';
  senderLabel: string;
  isOwnMessage: boolean;
  type: 'text' | 'quick_action' | 'system';
  body: string;
  quickAction: string | null;
  deliveredAt: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface BloodBankItem {
  id: number;
  organizationId: number;
  name: string;
  licenseNumber: string | null;
  phone: string | null;
  address: string;
  isOpen24h: boolean;
  acceptsEmergency: boolean;
}

export interface InventoryUnitItem {
  id: number;
  bloodBankId: number;
  bagNumber: string;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  quantity: number;
  volumeMl: number | null;
  collectedAt: string;
  expiresAt: string;
  status: 'available' | 'reserved' | 'issued' | 'transferred' | 'expired' | 'discarded';
  notes: string | null;
}

export interface OrganizationItem {
  id: number;
  slug: string;
  name: string;
  type: 'university_club' | 'ngo' | 'volunteer_group' | 'hospital' | 'blood_bank';
  description: string | null;
  status: 'pending' | 'active' | 'suspended';
  verifiedAt: string | null;
}

export interface OrganizationMemberItem {
  id: number;
  organizationId: number;
  userId: number;
  fullName: string;
  phone: string;
  role: 'owner' | 'admin' | 'manager' | 'coordinator' | 'member';
  memberCode: string | null;
  endorsedAt: string | null;
}

export interface BloodCampItem {
  id: number;
  uuid: string;
  organizationId: number;
  title: string;
  venueName: string;
  startsAt: string;
  endsAt: string;
  targetDonors: number | null;
  status: 'draft' | 'published' | 'ongoing' | 'completed' | 'cancelled';
}

export interface ReportItem {
  id: number;
  reporterId: number | null;
  reportedUserId: number | null;
  targetType: 'user' | 'blood_request' | 'organization' | 'chat_message';
  targetId: number;
  reason: string;
  description: string | null;
  status: 'open' | 'under_review' | 'resolved' | 'dismissed';
  resolutionNote: string | null;
  createdAt: string;
}

export interface PlatformAnalytics {
  donors: {
    total: number;
    activeAvailable: number;
    verified: number;
    byBloodGroup: Partial<Record<BloodGroup, number>>;
  };
  requests: { total: number; open: number; fulfilled: number };
  donations: { totalVerified: number };
  inventory: { availableUnits: number };
  organizations: { activeCount: number; publishedCamps: number };
  moderation: { openReports: number };
  notifications: { totalSent: number; totalFailed: number };
}

export interface AuditLogItem {
  id: number;
  actorId: number | null;
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  changes: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
}

export interface DigitalDonorCard {
  donorUuid: string;
  fullName: string;
  bloodGroup: BloodGroup;
  totalDonations: number;
  eligibilityStatus: string;
  badges: { phoneVerified: boolean; idVerified: boolean; regularDonor: boolean };
  milestones: string[];
  verificationUrl: string;
  qrDataUrl: string;
}

const rawBaseQuery = fetchBaseQuery({
  baseUrl: '/api/v1',
  credentials: 'include',
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as RootState).auth.accessToken;
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    return headers;
  },
});

/**
 * Wraps fetchBaseQuery with automatic single-retry refresh when an access token
 * expires (401), using the HttpOnly refresh cookie transparently.
 */
const baseQueryWithReauth: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extraOptions,
) => {
  let result = await rawBaseQuery(args, api, extraOptions);

  const url = typeof args === 'string' ? args : args.url;
  const isAuthEndpoint = url.startsWith('/auth/login') || url.startsWith('/auth/refresh');

  if (result.error && result.error.status === 401 && !isAuthEndpoint) {
    const refreshResult = await rawBaseQuery(
      { url: '/auth/refresh', method: 'POST' },
      api,
      extraOptions,
    );

    const payload = refreshResult.data as
      | ApiEnvelope<{ user: AuthUser; accessToken: string }>
      | undefined;

    if (payload?.data?.accessToken) {
      api.dispatch(setSession(payload.data));
      result = await rawBaseQuery(args, api, extraOptions);
    } else {
      api.dispatch(clearSession());
    }
  }

  return result;
};

export const api = createApi({
  reducerPath: 'bloodshebaApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    'Me',
    'DonorProfile',
    'Donors',
    'Donations',
    'Requests',
    'DonorCard',
    'Chat',
    'BloodBanks',
    'Inventory',
    'Organizations',
    'OrgMembers',
    'Camps',
    'Reports',
    'Analytics',
    'AuditLogs',
  ],
  endpoints: (builder) => ({
    login: builder.mutation<
      ApiEnvelope<{ user: AuthUser; accessToken: string }>,
      { identifier: string; password: string }
    >({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
    }),

    register: builder.mutation<
      ApiEnvelope<{ user: AuthUser; accessToken: string }>,
      {
        fullName: string;
        phone: string;
        email?: string;
        password: string;
        preferredLanguage?: 'en' | 'bn';
      }
    >({
      query: (body) => ({ url: '/auth/register', method: 'POST', body }),
    }),

    refreshSession: builder.mutation<ApiEnvelope<{ user: AuthUser; accessToken: string }>, void>({
      query: () => ({ url: '/auth/refresh', method: 'POST' }),
    }),

    logout: builder.mutation<ApiEnvelope<{ loggedOut: boolean }>, void>({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
    }),

    requestOtp: builder.mutation<
      ApiEnvelope<{ sent: boolean; expiresAt?: string }>,
      { target: string; channel: 'sms' | 'email'; purpose: 'phone_verification' | 'password_reset' }
    >({
      query: (body) => ({ url: '/auth/otp/request', method: 'POST', body }),
    }),

    verifyOtp: builder.mutation<
      ApiEnvelope<{ verified: boolean }>,
      { target: string; purpose: 'phone_verification' | 'password_reset'; code: string }
    >({
      query: (body) => ({ url: '/auth/otp/verify', method: 'POST', body }),
    }),

    resetPassword: builder.mutation<
      ApiEnvelope<{ reset: boolean }>,
      { target: string; code: string; newPassword: string }
    >({
      query: (body) => ({ url: '/auth/password/reset', method: 'POST', body }),
    }),

    searchDonors: builder.query<
      ApiEnvelope<DonorSearchResult>,
      {
        bloodGroup?: string;
        component?: BloodComponent;
        includeCompatible?: boolean;
        lat?: number;
        lng?: number;
        radiusKm?: number;
        availableOnly?: boolean;
        eligibleOnly?: boolean;
        page?: number;
        pageSize?: number;
      }
    >({
      query: (params) => ({ url: '/donors/search', params }),
      providesTags: ['Donors'],
    }),

    getMyDonorProfile: builder.query<ApiEnvelope<{ profile: SelfDonorProfile }>, void>({
      query: () => '/donors/me',
      providesTags: ['DonorProfile'],
    }),

    upsertMyDonorProfile: builder.mutation<
      ApiEnvelope<{ profile: SelfDonorProfile }>,
      {
        bloodGroup: BloodGroup;
        gender?: 'male' | 'female' | 'other' | null;
        dateOfBirth?: string | null;
        weightKg?: number | null;
        divisionId: number;
        districtId: number;
        addressLine?: string | null;
        lat: number;
        lng: number;
        isAvailable?: boolean;
        showOnMap?: boolean;
        allowEmergencySms?: boolean;
      }
    >({
      query: (body) => ({ url: '/donors/me', method: 'PUT', body }),
      invalidatesTags: ['DonorProfile', 'Donors', 'DonorCard'],
    }),

    updateAvailability: builder.mutation<
      ApiEnvelope<{ profile: SelfDonorProfile }>,
      { isAvailable?: boolean; showOnMap?: boolean; allowEmergencySms?: boolean }
    >({
      query: (body) => ({ url: '/donors/me/availability', method: 'PATCH', body }),
      invalidatesTags: ['DonorProfile', 'Donors'],
    }),

    listMyDonations: builder.query<ApiEnvelope<{ items: DonationLogItem[] }>, void>({
      query: () => '/donations/me',
      providesTags: ['Donations'],
    }),

    logDonation: builder.mutation<
      ApiEnvelope<{ donation: DonationLogItem }>,
      {
        bloodGroup: BloodGroup;
        component: BloodComponent;
        units?: number;
        donatedAt: string;
        locationName?: string;
      }
    >({
      query: (body) => ({ url: '/donations', method: 'POST', body }),
      invalidatesTags: ['Donations', 'DonorProfile', 'DonorCard'],
    }),

    listRequests: builder.query<
      ApiEnvelope<{
        items: BloodRequestItem[];
        pagination: { page: number; pageSize: number; total: number; totalPages: number };
      }>,
      {
        bloodGroup?: string;
        urgency?: string;
        status?: string;
        page?: number;
        pageSize?: number;
      }
    >({
      query: (params) => ({ url: '/requests', params }),
      providesTags: ['Requests'],
    }),

    createRequest: builder.mutation<
      ApiEnvelope<{ request: BloodRequestItem }>,
      {
        patientName: string;
        bloodGroup: BloodGroup;
        component: BloodComponent;
        unitsRequired: number;
        allowCompatible: boolean;
        hospitalName: string;
        hospitalAddress?: string;
        divisionId: number;
        districtId: number;
        lat: number;
        lng: number;
        urgency: UrgencyLevel;
        requiredBy: string;
        contactPhone: string;
        idempotencyKey?: string;
      }
    >({
      query: (body) => ({ url: '/requests', method: 'POST', body }),
      invalidatesTags: ['Requests'],
    }),

    respondToRequest: builder.mutation<
      ApiEnvelope<{ response: { id: number; status: string } }>,
      { uuid: string; action: 'accept' | 'decline'; etaMinutes?: number }
    >({
      query: ({ uuid, ...body }) => ({ url: `/requests/${uuid}/respond`, method: 'POST', body }),
      invalidatesTags: ['Requests'],
    }),

    getMyDonorCard: builder.query<ApiEnvelope<{ donorCard: DigitalDonorCard }>, void>({
      query: () => '/documents/donor-card/me',
      providesTags: ['DonorCard'],
    }),

    getRequestByUuid: builder.query<ApiEnvelope<{ request: BloodRequestItem }>, string>({
      query: (uuid) => `/requests/${uuid}`,
      providesTags: ['Requests'],
    }),

    updateResponseStatus: builder.mutation<
      ApiEnvelope<{ response: RequestResponseItem }>,
      {
        uuid: string;
        responseId: number;
        status: 'on_the_way' | 'at_hospital' | 'donated' | 'cancelled' | 'no_show';
        etaMinutes?: number;
      }
    >({
      query: ({ uuid, responseId, ...body }) => ({
        url: `/requests/${uuid}/responses/${responseId}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: ['Requests'],
    }),

    cancelRequest: builder.mutation<
      ApiEnvelope<{ request: BloodRequestItem }>,
      { uuid: string; reason?: string }
    >({
      query: ({ uuid, reason }) => ({
        url: `/requests/${uuid}/cancel`,
        method: 'POST',
        body: { reason },
      }),
      invalidatesTags: ['Requests'],
    }),

    listChatMessages: builder.query<
      ApiEnvelope<{ archived: boolean; items: ChatMessageItem[] }>,
      number
    >({
      query: (responseId) => `/chat/responses/${responseId}/messages`,
      providesTags: ['Chat'],
    }),

    sendChatMessage: builder.mutation<
      ApiEnvelope<{ message: ChatMessageItem }>,
      {
        responseId: number;
        type: 'text' | 'quick_action';
        body?: string;
        quickAction?: 'on_my_way' | 'arrived_at_hospital' | 'need_directions' | 'running_late' | 'ready_to_donate';
      }
    >({
      query: ({ responseId, ...body }) => ({
        url: `/chat/responses/${responseId}/messages`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Chat'],
    }),

    listBloodBanks: builder.query<ApiEnvelope<{ items: BloodBankItem[] }>, void>({
      query: () => '/blood-banks',
      providesTags: ['BloodBanks'],
    }),

    listBankInventory: builder.query<ApiEnvelope<{ items: InventoryUnitItem[] }>, number>({
      query: (bankId) => `/blood-banks/${bankId}/inventory`,
      providesTags: ['Inventory'],
    }),

    addBankInventory: builder.mutation<
      ApiEnvelope<{ unit: InventoryUnitItem }>,
      {
        bankId: number;
        bagNumber: string;
        bloodGroup: BloodGroup;
        component: BloodComponent;
        quantity: number;
        collectedAt: string;
        expiresAt: string;
        notes?: string;
      }
    >({
      query: ({ bankId, ...body }) => ({
        url: `/blood-banks/${bankId}/inventory`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Inventory'],
    }),

    issueFefo: builder.mutation<
      ApiEnvelope<{ issuedUnits: InventoryUnitItem[] }>,
      { bankId: number; bloodGroup: BloodGroup; component: BloodComponent; units: number; notes?: string }
    >({
      query: ({ bankId, ...body }) => ({
        url: `/blood-banks/${bankId}/inventory/issue-fefo`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Inventory'],
    }),

    getBankAlerts: builder.query<
      ApiEnvelope<{
        expiredMarked: number;
        expiringSoon: InventoryUnitItem[];
        lowStock: Array<{ bloodGroup: BloodGroup; component: BloodComponent; units: number }>;
      }>,
      number
    >({
      query: (bankId) => `/blood-banks/${bankId}/inventory/alerts`,
      providesTags: ['Inventory'],
    }),

    transferStock: builder.mutation<
      ApiEnvelope<{ transferred: InventoryUnitItem[] }>,
      { bankId: number; targetBloodBankId: number; unitIds: number[]; notes?: string }
    >({
      query: ({ bankId, ...body }) => ({
        url: `/blood-banks/${bankId}/inventory/transfer`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Inventory'],
    }),

    listOrganizations: builder.query<ApiEnvelope<{ items: OrganizationItem[] }>, void>({
      query: () => '/organizations',
      providesTags: ['Organizations'],
    }),

    listOrgMembers: builder.query<ApiEnvelope<{ items: OrganizationMemberItem[] }>, number>({
      query: (organizationId) => `/organizations/${organizationId}/members`,
      providesTags: ['OrgMembers'],
    }),

    endorseOrgMember: builder.mutation<
      ApiEnvelope<{ member: OrganizationMemberItem }>,
      { organizationId: number; userId: number }
    >({
      query: ({ organizationId, userId }) => ({
        url: `/organizations/${organizationId}/members/${userId}/endorse`,
        method: 'POST',
      }),
      invalidatesTags: ['OrgMembers'],
    }),

    importOrgDonorsCsv: builder.mutation<
      ApiEnvelope<{
        totalRows: number;
        importedCount: number;
        duplicateCount: number;
        errorCount: number;
        duplicates: Array<{ rowNumber: number; phone: string; reason: string }>;
        errors: Array<{ rowNumber: number; errors: string[] }>;
      }>,
      { organizationId: number; csv: string }
    >({
      query: ({ organizationId, csv }) => ({
        url: `/organizations/${organizationId}/donors/import`,
        method: 'POST',
        body: { csv },
      }),
      invalidatesTags: ['OrgMembers'],
    }),

    listCamps: builder.query<ApiEnvelope<{ items: BloodCampItem[] }>, void>({
      query: () => '/camps',
      providesTags: ['Camps'],
    }),

    checkinCampDonor: builder.mutation<
      ApiEnvelope<{ attendee: { id: number; fullName: string; status: string } }>,
      { uuid: string; checkinToken: string }
    >({
      query: ({ uuid, checkinToken }) => ({
        url: `/camps/${uuid}/checkin`,
        method: 'POST',
        body: { checkinToken },
      }),
      invalidatesTags: ['Camps'],
    }),

    listReports: builder.query<
      ApiEnvelope<{
        items: ReportItem[];
        pagination: { page: number; pageSize: number; total: number; totalPages: number };
      }>,
      { status?: string; page?: number; pageSize?: number }
    >({
      query: (params) => ({ url: '/moderation/reports', params }),
      providesTags: ['Reports'],
    }),

    updateReport: builder.mutation<
      ApiEnvelope<{ report: ReportItem }>,
      { id: number; status: 'under_review' | 'resolved' | 'dismissed'; resolutionNote?: string }
    >({
      query: ({ id, ...body }) => ({ url: `/moderation/reports/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['Reports', 'Analytics'],
    }),

    verifyUserId: builder.mutation<ApiEnvelope<{ verified: boolean }>, number>({
      query: (userId) => ({ url: `/moderation/users/${userId}/verify-id`, method: 'POST' }),
      invalidatesTags: ['Reports', 'Analytics'],
    }),

    suspendUser: builder.mutation<
      ApiEnvelope<{ suspended: boolean }>,
      { userId: number; reason: string }
    >({
      query: ({ userId, reason }) => ({
        url: `/moderation/users/${userId}/suspend`,
        method: 'POST',
        body: { reason },
      }),
      invalidatesTags: ['Reports', 'Analytics', 'AuditLogs'],
    }),

    getAdminAnalytics: builder.query<ApiEnvelope<{ analytics: PlatformAnalytics }>, void>({
      query: () => '/admin/analytics',
      providesTags: ['Analytics'],
    }),

    listAuditLogs: builder.query<
      ApiEnvelope<{
        items: AuditLogItem[];
        pagination: { page: number; pageSize: number; total: number; totalPages: number };
      }>,
      { action?: string; entityType?: string; page?: number; pageSize?: number }
    >({
      query: (params) => ({ url: '/admin/audit-logs', params }),
      providesTags: ['AuditLogs'],
    }),
  }),
});

export const {
  useLoginMutation,
  useRegisterMutation,
  useRefreshSessionMutation,
  useLogoutMutation,
  useRequestOtpMutation,
  useVerifyOtpMutation,
  useResetPasswordMutation,
  useSearchDonorsQuery,
  useGetMyDonorProfileQuery,
  useUpsertMyDonorProfileMutation,
  useUpdateAvailabilityMutation,
  useListMyDonationsQuery,
  useLogDonationMutation,
  useListRequestsQuery,
  useCreateRequestMutation,
  useRespondToRequestMutation,
  useGetMyDonorCardQuery,
  useGetRequestByUuidQuery,
  useUpdateResponseStatusMutation,
  useCancelRequestMutation,
  useListChatMessagesQuery,
  useSendChatMessageMutation,
  useListBloodBanksQuery,
  useListBankInventoryQuery,
  useAddBankInventoryMutation,
  useIssueFefoMutation,
  useGetBankAlertsQuery,
  useTransferStockMutation,
  useListOrganizationsQuery,
  useListOrgMembersQuery,
  useEndorseOrgMemberMutation,
  useImportOrgDonorsCsvMutation,
  useListCampsQuery,
  useCheckinCampDonorMutation,
  useListReportsQuery,
  useUpdateReportMutation,
  useVerifyUserIdMutation,
  useSuspendUserMutation,
  useGetAdminAnalyticsQuery,
  useListAuditLogsQuery,
} = api;
