import React, { useState, useEffect } from 'react';
import useTheme from '../hooks/useTheme';
import { View, StyleSheet, TouchableOpacity, Keyboard, Platform } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Stepper from "../components/Stepper";
import AppText from '../components/AppText';
import ReusableButton from '../components/ReausableButton';
import Loader from '../components/Loader';
import OtpInput from '../components/OtpInput';
import TermsAndPrivacy from '../components/TermsAndPrivacy';
import Header from '../components/Header';

import { useVerifyOtpMutation, useRestoreAccountMutation, useReleasePhoneMutation, useSendOtpMutation } from '../features/api/authApi';
import useApiFeedback from '../hooks/useApiFeedback';
import useInitialLoad from '../hooks/useInitialLoad';
import { useDispatch } from 'react-redux';
import { noteApi } from '../features/api/noteApi';
import BottomSheet from '../components/BottomSheet';

const VerifyOtp = ({ navigation, route }) => {
    const phoneNumber = route.params?.phoneNumber || '';
    const { role } = route.params || {};
    const _themeCtx = useTheme();
    const theme = (_themeCtx && _themeCtx.theme) ? _themeCtx.theme : require('../theme/Theme').darkTheme;
    const styles = React.useMemo(() => createStyles(theme), [theme]);

    const [otp, setOtp] = useState('');
    const [error, setError] = useState('');
    const [timer, setTimer] = useState(60);
    const isLoading = useInitialLoad(1000);

    const dispatch = useDispatch();
    const [verifyOtp, { isLoading: isVerifying, isSuccess, data, isError, error: verifyError }] = useVerifyOtpMutation();
    const [restoreAccount, { isLoading: isRestoring }] = useRestoreAccountMutation();
    const [restoreToken, setRestoreToken] = useState(null);
    const [showRestoreModal, setShowRestoreModal] = useState(false);
    const [restoreUserDetails, setRestoreUserDetails] = useState(null);
    const [releasePhone, { isLoading: isReleasing }] = useReleasePhoneMutation();
    const [sendOtp, { isLoading: isSendingOtp }] = useSendOtpMutation();

    useEffect(() => {
        const countdown = setInterval(() => {
            setTimer((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(countdown);
    }, []);

    const handleSuccess = React.useCallback(async (responseData) => {
        // Handle nested data structure { success: true, data: { token, user } }
        const result = responseData?.data || responseData;

        // If backend indicates this phone belongs to an INACTIVE account,
        // surface a restore modal so user can review details and restore.
        // Also consider cases where backend may omit `restoreCandidate` but the
        // returned user has status 'INACTIVE'. Treat both as restore candidates.
        if (result?.restoreCandidate || result?.user?.status === 'INACTIVE') {
            setRestoreToken(result.restoreToken || null);
            setRestoreUserDetails(result.user || null);
            setShowRestoreModal(true);
            return;
        }

        if (result?.token) {
            await AsyncStorage.setItem('token', result.token);
            await AsyncStorage.setItem('user', JSON.stringify(result.user));

            // Invalidate notes cache so marketplace/home lists refetch with the new auth
            try {
                dispatch(noteApi.util.invalidateTags([{ type: 'Notes', id: 'LIST' }]));
            } catch (e) {
                // ignore dispatch errors
            }
        }

        if (result?.user?.profileCompleted) {
            // Topper users who have completed basic profile should proceed
            // to the approval/status screen if they are not yet verified,
            // otherwise go to Home.
            if (result?.user?.role === 'TOPPER') {
                if (result?.user?.isTopperVerified) {
                    navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
                } else {
                    navigation.reset({ index: 0, routes: [{ name: 'TopperApprovalPending' }] });
                }
            } else if (result?.user?.role === 'ADMIN') {
                navigation.reset({
                    index: 0,
                    routes: [{ name: 'AdminDashboard' }],
                });
            } else {
                navigation.reset({
                    index: 0,
                    routes: [{ name: 'Home' }],
                });
            }
        } else {
            // Check role and navigate
            if (result?.user?.role === 'TOPPER') {
                navigation.reset({
                    index: 0,
                    routes: [{ name: 'TopperProfileSetup' }],
                });
            } else if (result?.user?.role === 'ADMIN') {
                navigation.reset({
                    index: 0,
                    routes: [{ name: 'AdminProfileSetup' }],
                });
            } else {
                navigation.reset({
                    index: 0,
                    routes: [{ name: 'StudentProfileSetup' }],
                });
            }
        }
    }, [navigation]);

    useApiFeedback(
        isSuccess,
        data,
        isError,
        verifyError,
        handleSuccess
    );

    const handleVerifyOtp = () => {
        Keyboard.dismiss();
        if (otp.length !== 6) {
            setError('Please enter a valid 6-digit code');
            return;
        }
        setError('');
        verifyOtp({ phone: phoneNumber, otp }).unwrap();
    };

    const handleRestore = async () => {
        if (!restoreToken) return;
        try {
            const resp = await restoreAccount({ restoreToken }).unwrap();
            // resp is expected to be { success, message, data: { token, user } }
                // no modal state to toggle; just proceed
            // Let the normal success handler process login result
            await handleSuccess(resp);
        } catch (e) {
            const msg = e?.data?.message || e?.message || 'Failed to restore account';
            setError(msg);
        }
    };

    const handleResendOtp = () => {
        if (timer > 0) return;
        // Logic to resend OTP
        // Ideally call sendOtp again or navigate back
        navigation.goBack();
    };

    return (
        <View style={{ flex: 1 }}>
                <KeyboardAwareScrollView
                contentContainerStyle={styles.mainContainer}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                enableOnAndroid={true}
                extraScrollHeight={20}
            >
                {/* <Loader visible={isLoading} /> */}
                <View style={styles.container}>
                    <Header title="Verification" />

                    <Stepper currentStep={2} totalSteps={role === 'TOPPER' ? 4 : 3} />

                    <View style={styles.contentContainer}>
                        <AppText style={styles.title}>Enter the code</AppText>
                        <AppText style={styles.subtitle}>
                            Sent to <AppText weight="bold" style={{ color: theme.colors.text }}>{`+91 ${phoneNumber}`}</AppText>
                        </AppText>

                        <OtpInput
                            length={6}
                            value={otp}
                            onChange={(code) => {
                                setOtp(code);
                                if (error) setError('');
                            }}
                            onComplete={async (code) => {
                                // Auto-trigger verify when full code entered
                                try {
                                    Keyboard.dismiss();
                                    setOtp(code);
                                    setError('');
                                    await verifyOtp({ phone: phoneNumber, otp: code }).unwrap();
                                } catch (e) {
                                    // let useApiFeedback / hook handle errors; also show inline error
                                    const msg = e?.data?.message || e?.message || 'Verification failed';
                                    setError(msg);
                                }
                            }}
                            error={!!error}
                        />

                        {error ? <AppText style={styles.errorText}>{error}</AppText> : null}
                        {/* If server says number is deleted, show quick actions */}
                        {error && /deleted account|deleted account\.|deleted account/i.test(error) && (
                            <TouchableOpacity onPress={() => navigation.navigate('SendOtp')} style={{ marginTop: 12 }}>
                                <AppText style={{ color: theme.colors.primary, textAlign: 'center' }}>Use another number to create a new account</AppText>
                            </TouchableOpacity>
                        )}

                        <View style={styles.resendContainer}>
                            <AppText style={styles.resendText}>Didn't receive code? </AppText>
                            <TouchableOpacity onPress={handleResendOtp} disabled={timer > 0}>
                                <AppText
                                    style={[
                                        styles.resendLink,
                                        timer > 0 ? styles.resendDisabled : null
                                    ]}
                                >
                                    {timer > 0 ? `Resend in ${timer}s` : 'Resend Code'}
                                </AppText>
                            </TouchableOpacity>
                        </View>

                        <ReusableButton
                            title="Verify & Continue"
                            loading={isVerifying}
                            loadingText="Verifying..."
                            onPress={handleVerifyOtp}
                            style={styles.button}
                        />

                        <BottomSheet visible={showRestoreModal} onClose={() => { setShowRestoreModal(false); navigation.navigate('SendOtp'); }} paddingHorizontal={20}>
                            <View style={{ marginBottom: 8 }}>
                                <AppText style={{ fontSize: 18, color: theme.colors.text }} weight="bold">Restore previous account</AppText>
                            </View>
                            <View style={{ marginTop: 6 }}>
                                <AppText style={{ color: theme.colors.textMuted, marginBottom: 8 }}>We found an account for this phone:</AppText>
                                <AppText style={{ color: theme.colors.text, marginBottom: 4 }}>Phone: +91 {restoreUserDetails ? restoreUserDetails.phone : phoneNumber}</AppText>

                                <ReusableButton title="Restore previous account" loading={isRestoring} onPress={async () => { await handleRestore(); }} style={styles.button} />

                                <TouchableOpacity onPress={async () => {
                                    try {
                                        // Release the old INACTIVE account's phone so new registration can use it
                                        await releasePhone({ phone: phoneNumber }).unwrap();
                                    } catch (e) {
                                        // ignore release errors
                                    }

                                    try {
                                        // Directly request a new OTP for this phone so user can continue
                                        const resp = await sendOtp({ phone: phoneNumber, role }).unwrap();
                                        // backend returns { success, message, data: { expiresInSeconds } }
                                        const expires = resp?.data?.expiresInSeconds || resp?.expiresInSeconds || 60;
                                        setTimer(expires);
                                    } catch (e) {
                                        // ignore sendOtp errors; user can retry
                                    }

                                    setShowRestoreModal(false);
                                }} style={{ marginTop: 12 }}>
                                    <AppText style={{ textAlign: 'center', color: theme.colors.primary }}>Create a new account instead</AppText>
                                </TouchableOpacity>
                            </View>
                        </BottomSheet>
                    </View>
                </View>

                <TermsAndPrivacy />
            </KeyboardAwareScrollView>
        </View>
    );
};

const createStyles = (theme) => StyleSheet.create({
    mainContainer: {
        flexGrow: 1,
        justifyContent: "space-between",
        backgroundColor: theme.colors.background
    },
    container: {
        flex: 1,
        paddingHorizontal: theme.layout.screenPadding,
        paddingTop: 55,
    },
    contentContainer: {
        marginTop: 20,
    },
    title: {
        fontSize: 34,
        fontWeight: "bold",
        color: theme.colors.text,
        marginBottom: 8,
    },
    subtitle: {
        fontSize: 16,
        color: theme.colors.textMuted,
        marginBottom: 40,
        lineHeight: 22,
    },
    errorText: {
        color: theme.colors.danger + '96',
        fontSize: 12,
        marginBottom: 15,
        textAlign: 'center',
    },
    resendContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        marginBottom: 30,
    },
    resendText: {
        color: theme.colors.textMuted,
        fontSize: 14,
    },
    resendLink: {
        color: theme.colors.primary,
        fontWeight: 'bold',
        fontSize: 14,
    },
    resendDisabled: {
        color: theme.colors.textSubtle,
    },
    button: {
        marginTop: 10,
    },
});

export default VerifyOtp;
