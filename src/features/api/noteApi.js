import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import AsyncStorage from '@react-native-async-storage/async-storage';

// Use host IP for Android Emulator
import { API_BASE_URL } from "../../config";

// Use host IP for Android Emulator
const NOTE_API = `${API_BASE_URL}/notes`;

export const noteApi = createApi({
  reducerPath: "noteApi",
  baseQuery: fetchBaseQuery({
    baseUrl: API_BASE_URL,
    prepareHeaders: async (headers) => {
      const token = await AsyncStorage.getItem('token');
      if (token) headers.set("Authorization", `Bearer ${token}`);
      return headers;
    },
  }),
  tagTypes: ["Notes", "PublicTopper"],
  endpoints: (builder) => ({
    getNotes: builder.query({
      query: (params) => ({
        url: "/notes",
        params: {
            ...params,
            page: params?.page || 1,
            limit: params?.limit || 10
        },
      }),
      // Unified cache key across pages for the same subject/search
      serializeQueryArgs: ({ endpointName, queryArgs }) => {
        const { page, limit, ...rest } = queryArgs || {};
        return { endpointName, ...rest };
      },
      // Deduplicate when merging new pages
      merge: (currentCache, newResponse, { arg }) => {
        if (arg?.page === 1 || !currentCache) {
          return newResponse;
        }
        
        // Use Map to ensure unique notes by _id
        const existingNotes = new Map(currentCache.notes.map(n => [n._id || n.id, n]));
        newResponse.notes.forEach(n => {
          existingNotes.set(n._id || n.id, n);
        });

        return {
          ...newResponse,
          notes: Array.from(existingNotes.values())
        };
      },
      // Refetch when any param (including page) changes
      forceRefetch({ currentArg, previousArg }) {
        return currentArg !== previousArg;
      },
      transformResponse: (response) => ({
        notes: response.data || [],
        pagination: response.pagination || {}
      }),
      providesTags: (result) =>
        result?.notes
          ? [
              ...result.notes.map(({ _id }) => ({ type: "Notes", id: _id })),
              { type: "Notes", id: "LIST" },
            ]
          : [{ type: "Notes", id: "LIST" }],
    }),
    getNoteDetails: builder.query({
      query: (noteId) => `/notes/${noteId}`,
      transformResponse: (response) => response.data,
      providesTags: (result, error, id) => [{ type: "Notes", id }],
    }),
    uploadNote: builder.mutation({
      query: (formData) => ({
        url: "/notes",
        method: "POST",
        body: formData,
      }),
      invalidatesTags: ["Notes"],
    }),
    updateNote: builder.mutation({
      query: ({ noteId, formData }) => {
        // If formData is a FormData instance (file upload), send multipart
        if (typeof FormData !== 'undefined' && formData instanceof FormData) {
          return {
            url: `/notes/${noteId}`,
            method: 'PATCH',
            body: formData,
          };
        }

        // Otherwise send JSON
        return {
          url: `/notes/${noteId}`,
          method: 'PATCH',
          body: JSON.stringify(formData || {}),
          headers: { 'Content-Type': 'application/json' },
        };
      },
      invalidatesTags: (result, error, { noteId }) => [
        { type: 'Notes', id: noteId },
        { type: 'Notes', id: 'LIST' }
      ],
    }),
    deleteNote: builder.mutation({
      query: (noteId) => ({
        url: `/notes/${noteId}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Notes'],
    }),
    getMyNotes: builder.query({
      query: (params) => ({
        url: "/notes/me",
        params: {
          search:  params?.search  || undefined,
          status:  params?.status  || undefined,
          sortBy:  params?.sortBy  || 'newest',
          sold:    params?.sold    || undefined,
          page:    params?.page    || 1,
          limit:   params?.limit   || 10,
        },
      }),
      serializeQueryArgs: ({ endpointName, queryArgs }) => {
        const { page, limit, ...rest } = queryArgs || {};
        return { endpointName, ...rest };
      },
      merge: (currentCache, newResponse, { arg }) => {
        if (!arg?.page || arg.page === 1 || !currentCache) return newResponse;
        const existingMap = new Map(
          currentCache.notes.map(n => [n._id, n])
        );
        newResponse.notes.forEach(n => existingMap.set(n._id, n));
        return {
          ...newResponse,
          notes: Array.from(existingMap.values()),
        };
      },
      forceRefetch({ currentArg, previousArg }) {
        return currentArg !== previousArg;
      },
      transformResponse: (response) => ({
        notes:      response.data?.notes      ?? [],
        pagination: response.data?.pagination ?? {},
      }),
      providesTags: ['Notes'],
    }),
    getMySalesDetails: builder.query({
      query: (params) => ({
        url: '/notes/me/sales',
        params: {
          search: params?.search || undefined,
          page:   params?.page   || 1,
          limit:  params?.limit  || 10,
        },
      }),
      serializeQueryArgs: ({ endpointName, queryArgs }) => {
        const { page, limit, ...rest } = queryArgs || {};
        return { endpointName, ...rest };
      },
      merge: (currentCache, newResponse, { arg }) => {
        if (!arg?.page || arg.page === 1 || !currentCache) return newResponse;
        const existingMap = new Map(
          currentCache.notes.map(n => [(n.noteId || n._id)?.toString(), n])
        );
        newResponse.notes.forEach(n => existingMap.set((n.noteId || n._id)?.toString(), n));
        return { ...newResponse, notes: Array.from(existingMap.values()) };
      },
      forceRefetch({ currentArg, previousArg }) {
        return currentArg !== previousArg;
      },
      transformResponse: (response) => response.data,
      providesTags: ['Notes'],
    }),
    getPurchasedNotes: builder.query({
      query: (params) => ({
        url: "/notes/purchased/me",
        params: {
          search: params?.search || undefined,
          sortBy: params?.sortBy || 'newest',
          page: params?.page || 1,
          limit: params?.limit || 10
        }
      }),
      // Accumulate pages in a single cache entry per search query
      serializeQueryArgs: ({ endpointName, queryArgs }) => {
        const { page, limit, ...rest } = queryArgs || {};
        return { endpointName, ...rest };
      },
      merge: (currentCache, newResponse, { arg }) => {
        if (!arg?.page || arg.page === 1 || !currentCache) return newResponse;
        const existingMap = new Map(currentCache.notes.map(n => [n._id || n.id, n]));
        newResponse.notes.forEach(n => existingMap.set(n._id || n.id, n));
        return { ...newResponse, notes: Array.from(existingMap.values()) };
      },
      forceRefetch({ currentArg, previousArg }) {
        return currentArg !== previousArg;
      },
      transformResponse: (response) => ({
        notes: response.data || [],
        pagination: response.pagination || {}
      }),
      providesTags: ["Notes"],
    }),
    addReview: builder.mutation({
      query: ({ noteId, review }) => ({
        url: `/reviews/${noteId}`,
        method: "POST",
        body: review,
      }),
      invalidatesTags: (result, error, { noteId }) => [
        { type: "Notes", id: noteId },
        { type: "Notes", id: "LIST" },
        { type: "Notes", id: `${noteId}-REVIEWS` },
      ],
    }),
    getNoteBuyers: builder.query({
      query: (noteId) => `/notes/${noteId}/buyers`,
      transformResponse: (response) => response.data,
      providesTags: (result, error, id) => [{ type: "Notes", id: `${id}-BUYERS` }],
    }),
    getNoteReviews: builder.query({
      query: (noteId) => `/reviews/${noteId}`,
      transformResponse: (response) => response.data,
      providesTags: (result, error, id) => [{ type: "Notes", id: `${id}-REVIEWS` }],
    }),
    getTopperReviews: builder.query({
      query: ({ topperId, ...params }) => ({
        url: `/reviews/topper/${topperId}`,
        params: {
          page:   params?.page || 1,
          limit:  params?.limit || 10,
          search: params?.search || undefined,
          sortBy: params?.sortBy || 'newest',
          rating: params?.rating || undefined
        },
      }),
      serializeQueryArgs: ({ endpointName, queryArgs }) => {
        const { page, limit, ...rest } = queryArgs || {};
        return { endpointName, ...rest };
      },
      merge: (currentCache, newResponse, { arg }) => {
        if (!arg?.page || arg.page === 1 || !currentCache) return newResponse;
        const existingMap = new Map(
          currentCache.reviews.map(r => [r.id || r._id, r])
        );
        newResponse.reviews.forEach(r => existingMap.set(r.id || r._id, r));
        return {
          ...newResponse,
          reviews: Array.from(existingMap.values()),
        };
      },
      forceRefetch({ currentArg, previousArg }) {
        return currentArg !== previousArg;
      },
      transformResponse: (response) => response.data,
      providesTags: (result, error, { topperId }) => [{ type: 'Notes', id: `TOPPER-${topperId}-REVIEWS` }],
    }),
    getFavoriteNotes: builder.query({
      query: (params) => ({
        url: "/notes/favorites/me",
        params: {
          search: params?.search || undefined,
          sortBy: params?.sortBy || 'newest',
          page: params?.page || 1,
          limit: params?.limit || 10
        }
      }),
      serializeQueryArgs: ({ endpointName, queryArgs }) => {
        const { page, limit, ...rest } = queryArgs || {};
        return { endpointName, ...rest };
      },
      merge: (currentCache, newResponse, { arg }) => {
        if (!arg?.page || arg.page === 1 || !currentCache) return newResponse;
        const existingMap = new Map(currentCache.notes.map(n => [n._id || n.id, n]));
        newResponse.notes.forEach(n => existingMap.set(n._id || n.id, n));
        return { ...newResponse, notes: Array.from(existingMap.values()) };
      },
      forceRefetch({ currentArg, previousArg }) {
        return currentArg !== previousArg;
      },
      transformResponse: (response) => ({
        notes: response.data || [],
        pagination: response.pagination || {}
      }),
      providesTags: [{ type: "Notes", id: "FAVORITES" }],
    }),
    toggleFavoriteNote: builder.mutation({
      query: (noteId) => ({
        url: `/notes/${noteId}/favorite`,
        method: "PATCH",
      }),
      // Avoid invalidating the full `getNotes` list to prevent a full reload of the Home/Store lists.
      // Instead perform a targeted optimistic update for `getNoteDetails` so detail views stay in sync.
      async onQueryStarted(noteId, { dispatch, queryFulfilled, getState }) {
        // Helper to toggle isFavorite on a draft that may contain note objects
        const toggleInDraft = (draft) => {
          if (!draft) return;
          // For responses shaped { notes: [...] }
          if (Array.isArray(draft.notes)) {
            const idx = draft.notes.findIndex(n => (n._id || n.id)?.toString() === noteId?.toString());
            if (idx > -1) draft.notes[idx].isFavorite = !draft.notes[idx].isFavorite;
            return;
          }

          // For single note detail
          if (draft && (draft._id || draft.id)?.toString() === noteId?.toString()) {
            draft.isFavorite = !draft.isFavorite;
          }
        };

        // Apply optimistic updates to several common caches so UI updates instantly
        const patches = [];
        try {
          patches.push(dispatch(noteApi.util.updateQueryData('getNoteDetails', noteId, (draft) => toggleInDraft(draft))));

          // Try to read topperId from cached note details and optimistically update topper profile's latestUploads
          try {
            const cached = noteApi.endpoints.getNoteDetails.select(noteId)(getState());
            const cachedNote = cached?.data || null;
            const topperIdFromCache = cachedNote?.topperId || cachedNote?.topper || (cachedNote?.topper?._id) || null;
            if (topperIdFromCache) {
              try {
                const { topperApi } = require('./topperApi');
                patches.push(dispatch(topperApi.util.updateQueryData('getPublicProfile', topperIdFromCache, (draft) => {
                  if (!draft) return;
                  if (!Array.isArray(draft.latestUploads)) return;
                  const idx = draft.latestUploads.findIndex(n => (n._id || n.id)?.toString() === noteId?.toString());
                  if (idx > -1) {
                    draft.latestUploads[idx].isFavorite = !draft.latestUploads[idx].isFavorite;
                  }
                })));
              } catch (e) {
                // ignore topper update errors
              }
            }
          } catch (e) {
            // ignore
          }
        } catch (e) {
          // ignore
        }

        // Update all active `getNotes` cache entries (respecting their original args)
        try {
          const state = getState();
          const apiState = state[noteApi.reducerPath];
          if (apiState && apiState.queries) {
            Object.values(apiState.queries).forEach((q) => {
              try {
                if (q?.endpointName === 'getNotes') {
                  const originalArgs = q?.originalArgs || {};
                  patches.push(dispatch(noteApi.util.updateQueryData('getNotes', originalArgs, (draft) => toggleInDraft(draft))));
                }
              } catch (e) {}
            });
          }
        } catch (e) {}

        try {
          patches.push(dispatch(noteApi.util.updateQueryData('getFavoriteNotes', {}, (draft) => {
            if (!draft || !Array.isArray(draft.notes)) return;
            const idx = draft.notes.findIndex(n => (n._id || n.id)?.toString() === noteId?.toString());
            if (idx > -1) {
              draft.notes[idx].isFavorite = !draft.notes[idx].isFavorite;
              if (!draft.notes[idx].isFavorite) draft.notes.splice(idx, 1);
            }
          })));
        } catch (e) {}

        try {
          patches.push(dispatch(noteApi.util.updateQueryData('getMyNotes', {}, (draft) => toggleInDraft(draft))));
        } catch (e) {}

        try {
          patches.push(dispatch(noteApi.util.updateQueryData('getPurchasedNotes', {}, (draft) => toggleInDraft(draft))));
        } catch (e) {}

        // After server responds, update topper profile cache if possible
        queryFulfilled.then((res) => {
          try {
            const payload = res?.data || res?.data?.data || res;
            const noteObj = payload?.data || payload || null;
            const topperId = noteObj?.topperId || noteObj?.topper || null;
            if (topperId) {
              // Update topper public profile latestUploads if present
              try {
                // Import topperApi lazily to avoid circular imports at module load
                const { topperApi } = require('./topperApi');
                dispatch(topperApi.util.updateQueryData('getPublicProfile', topperId, (draft) => {
                  if (!draft) return;
                  if (Array.isArray(draft.latestUploads)) {
                    const idx = draft.latestUploads.findIndex(n => (n._id || n.id)?.toString() === noteId?.toString());
                    if (idx > -1) {
                      draft.latestUploads[idx].isFavorite = !draft.latestUploads[idx].isFavorite;
                    }
                  }
                }));
              } catch (e) {
                // ignore topper update errors
              }
            }
          } catch (e) {
            // ignore
          }
        }).catch(() => {});

        try {
          await queryFulfilled;
        } catch (err) {
          // rollback optimistic updates on error
          patches.forEach(p => p && p.undo && p.undo());
        }
      },
    }),
  }),
});

export const {
  useGetNotesQuery,
  useGetNoteDetailsQuery,
  useUploadNoteMutation,
  useUpdateNoteMutation,
  useDeleteNoteMutation,
  useGetMyNotesQuery,
  useGetMySalesDetailsQuery,
  useGetPurchasedNotesQuery,
  useAddReviewMutation,
  useGetNoteBuyersQuery,
  useGetNoteReviewsQuery,
  useGetTopperReviewsQuery,
  useGetFavoriteNotesQuery,
  useToggleFavoriteNoteMutation
} = noteApi;
