import React, { memo } from 'react';
import { View, ActivityIndicator, StyleSheet, Modal } from 'react-native';
import AppText from './AppText';
import useTheme from '../hooks/useTheme';

const Loader = ({ visible = false, percent = null, message = null }) => {
    const themeCtx = useTheme();
    const theme = themeCtx?.theme ?? require('../theme/Theme').darkTheme;
    const isDarkMode = themeCtx?.isDarkMode ?? true;
    if (!visible) return null;

    return (
        <Modal transparent animationType="fade" visible={visible}>
            <View style={[styles.container, { backgroundColor: isDarkMode ? 'rgba(0,0,0,0.3)' : 'rgba(0,0,0,0.15)' }]}> 
                <View style={styles.simpleLoader}>
                    <ActivityIndicator size="large" color={theme.colors.primary} />
                    {typeof percent === 'number' && (
                        <AppText style={[styles.text, { marginTop: 12 }]}>{percent}%</AppText>
                    )}
                    {typeof percent !== 'number' && message && (
                        <AppText style={[styles.text, { marginTop: 12 }]}>{message}</AppText>
                    )}
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    simpleLoader: {
        padding: 8,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    text: {
        marginTop: 15,
        fontSize: 16,
        fontWeight: '600',
    },
});

export default memo(Loader);
