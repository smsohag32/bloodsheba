import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface AuthUser {
  id: number;
  uuid: string;
  fullName: string;
  phone: string;
  email: string | null;
  role: 'user' | 'moderator' | 'super_admin';
  status: 'active' | 'suspended' | 'deactivated';
  preferredLanguage: 'en' | 'bn';
  phoneVerifiedAt: string | null;
  emailVerifiedAt: string | null;
  idVerifiedAt: string | null;
  permissions: string[];
}

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  initialized: boolean;
}

const initialState: AuthState = {
  user: null,
  accessToken: null,
  initialized: false,
};

/**
 * Holds short-lived JWT access token in memory only (never localStorage);
 * session persistence relies on the backend's HttpOnly rotating refresh cookie.
 */
const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setSession(state, action: PayloadAction<{ user: AuthUser; accessToken: string }>) {
      state.user = action.payload.user;
      state.accessToken = action.payload.accessToken;
      state.initialized = true;
    },
    setUser(state, action: PayloadAction<AuthUser>) {
      state.user = action.payload;
      state.initialized = true;
    },
    clearSession(state) {
      state.user = null;
      state.accessToken = null;
      state.initialized = true;
    },
    markInitialized(state) {
      state.initialized = true;
    },
  },
});

export const { setSession, setUser, clearSession, markInitialized } = authSlice.actions;
export default authSlice.reducer;
