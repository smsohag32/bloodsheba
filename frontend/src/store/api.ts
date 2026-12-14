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
  tagTypes: ['Me', 'DonorProfile', 'Donors', 'Donations', 'Requests', 'DonorCard'],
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
} = api;
