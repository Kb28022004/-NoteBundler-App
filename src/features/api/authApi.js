import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

// Use 10.0.2.2 for Android Emulator, localhost for iOS Simulator
// Use 10.0.2.2 for Android Emulator to access host machine
import { API_BASE_URL } from "../../config";

// Use 10.0.2.2 for Android Emulator, localhost for iOS Simulator
// Use 10.0.2.2 for Android Emulator to access host machine
const AUTH_API = `${API_BASE_URL}/auth`;

export const authApi = createApi({
  reducerPath: "authApi",
  baseQuery: fetchBaseQuery({
    baseUrl: AUTH_API,
    credentials: "include",
  }),

  endpoints: (builder) => ({
    sendOtp: builder.mutation({
      query: ({phone,role}) => ({
        url: "/send-otp",
        method: "POST",
        body: {phone,role},
      }),
    }),

    // Login user
    verifyOtp: builder.mutation({
      query: ({phone,otp}) => ({
        url: "/verify-otp",
        method: "POST",
        body: {phone,otp},
      }),
    }),

    // Update Profile
    updateProfile: builder.mutation({
      query: ({userId,data}) => ({
        url: "/update-profile",
        method: "PUT",
        body: {userId,data},
      }),
    }),
    // Restore soft-deleted account using restore token
    restoreAccount: builder.mutation({
      query: ({restoreToken}) => ({
        url: "/restore-account",
        method: "POST",
        body: { restoreToken },
      }),
    }),
    // Release phone held by INACTIVE account so a new registration can use same number
    releasePhone: builder.mutation({
      query: ({phone}) => ({
        url: "/release-phone",
        method: "POST",
        body: { phone },
      }),
    }),
  }),
});

export const {
  useSendOtpMutation,
  useVerifyOtpMutation,
  useUpdateProfileMutation,
  useRestoreAccountMutation,
  useReleasePhoneMutation,
} = authApi;
