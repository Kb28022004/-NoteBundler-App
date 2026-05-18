import { apiSlice } from "./apiSlice";

export const lectureApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getLectures: builder.query({
      query: (params) => ({
        url: "/lectures",
        params,
      }),
      transformResponse: (response) => ({
        lectures: response.data || [],
        pagination: response.pagination || {}
      }),
      providesTags: ["Lecture"],
    }),

    getLectureDetails: builder.query({
      query: (lectureId) => `/lectures/${lectureId}`,
      transformResponse: (response) => response.data,
      providesTags: (result, error, arg) => [{ type: "Lecture", id: arg }],
    }),

    getMyLectures: builder.query({
      query: (params) => ({
        url: "/lectures/me",
        params,
      }),
      serializeQueryArgs: ({ endpointName, queryArgs }) => {
        const { page, limit, ...rest } = queryArgs || {};
        return { endpointName, ...rest };
      },
      merge: (currentCache, newResponse, { arg }) => {
        if (!arg?.page || arg.page === 1 || !currentCache) return newResponse;
        const existingMap = new Map(currentCache.lectures.map(l => [l._id, l]));
        newResponse.lectures.forEach(l => existingMap.set(l._id, l));
        return {
          ...newResponse,
          lectures: Array.from(existingMap.values()),
        };
      },
      forceRefetch({ currentArg, previousArg }) {
        return currentArg !== previousArg;
      },
      transformResponse: (response) => ({
        lectures: response.data || [],
        pagination: response.pagination || {}
      }),
      providesTags: ["Lecture"],
    }),

    getPurchasedLectures: builder.query({
      query: (params) => ({
        url: "/lectures/purchased/me",
        params,
      }),
      transformResponse: (response) => ({
        lectures: response.data || [],
        pagination: response.pagination || {}
      }),
      providesTags: ["Lecture"],
    }),

    getFavoriteLectures: builder.query({
      query: (params) => ({
        url: "/lectures/favorites/me",
        params,
      }),
      transformResponse: (response) => ({
        lectures: response.data || [],
        pagination: response.pagination || {}
      }),
      providesTags: ["Lecture"],
    }),

    uploadLecture: builder.mutation({
      query: (formData) => ({
        url: "/lectures",
        method: "POST",
        body: formData,
        formData: true,
      }),
      invalidatesTags: ["Lecture"],
    }),

    getMyLectureSalesDetails: builder.query({
      query: (lectureId) => `/lectures/me/sales/${lectureId}`,
      providesTags: (result, error, arg) => [{ type: "Lecture", id: `SALES_${arg}` }],
    }),

    addReviewLecture: builder.mutation({
      query: ({ lectureId, ...reviewData }) => ({
        url: `/lectures/${lectureId}/reviews`,
        method: "POST",
        body: reviewData,
      }),
      invalidatesTags: (result, error, arg) => [
        { type: "Lecture", id: arg.lectureId },
      ],
    }),

    toggleFavoriteLecture: builder.mutation({
      query: (lectureId) => ({
        url: `/lectures/${lectureId}/favorite`,
        method: "POST",
      }),
      invalidatesTags: (result, error, arg) => [
        { type: "Lecture", id: arg },
      ],
    }),

    updateLecture: builder.mutation({
      query: ({ lectureId, ...body }) => ({
        url: `/lectures/${lectureId}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (result, error, arg) => [
        { type: "Lecture", id: arg.lectureId },
        "Lecture"
      ],
    }),

    deleteLecture: builder.mutation({
      query: (lectureId) => ({
        url: `/lectures/${lectureId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Lecture"],
    }),

    getLectureReviews: builder.query({
      query: (lectureId) => `/lectures/${lectureId}/reviews`,
      providesTags: (result, error, arg) => [{ type: "Lecture", id: `REVIEWS_${arg}` }],
    }),
  }),
});

export const {
  useGetLecturesQuery,
  useGetLectureDetailsQuery,
  useGetMyLecturesQuery,
  useGetPurchasedLecturesQuery,
  useGetFavoriteLecturesQuery,
  useUploadLectureMutation,
  useGetMyLectureSalesDetailsQuery,
  useAddReviewLectureMutation,
  useToggleFavoriteLectureMutation,
  useUpdateLectureMutation,
  useDeleteLectureMutation,
  useGetLectureReviewsQuery
} = lectureApi;
