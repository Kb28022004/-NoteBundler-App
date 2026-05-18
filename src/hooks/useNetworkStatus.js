import { useState, useEffect, useCallback } from 'react';
import * as Network from 'expo-network';

// Lightweight hook to determine if device has an active network connection.
// Uses expo-network's getNetworkStateAsync. This does not provide a
// subscription on all platforms; callers can re-run by calling `refresh`.
export default function useNetworkStatus(pollInterval = 0) {
    const [isConnected, setIsConnected] = useState(true);
    const [checking, setChecking] = useState(false);

    const check = useCallback(async () => {
        try {
            setChecking(true);
            const state = await Network.getNetworkStateAsync();
            setIsConnected(!!(state?.isConnected && state?.isInternetReachable));
        } catch (e) {
            setIsConnected(false);
        } finally {
            setChecking(false);
        }
    }, []);

    useEffect(() => {
        check();
        let t;
        if (pollInterval && pollInterval > 0) {
            t = setInterval(check, pollInterval);
        }
        return () => {
            if (t) clearInterval(t);
        };
    }, [check, pollInterval]);

    return { isConnected, checking, refresh: check };
}
