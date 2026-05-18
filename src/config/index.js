import Constants from 'expo-constants';

// Resolve API base URL from multiple sources (process.env for dev, expo extras for builds)
const envUrl = (typeof process !== 'undefined' && process.env && process.env.EXPO_PUBLIC_API_URL) || null;
const expoExtraUrl = Constants?.expoConfig?.extra?.EXPO_PUBLIC_API_URL || Constants?.manifest?.extra?.EXPO_PUBLIC_API_URL || null;

export const API_BASE_URL = envUrl || expoExtraUrl || 'https://test.stelo.in/back/api/v1';

console.log('API_BASE_URL:', API_BASE_URL);
