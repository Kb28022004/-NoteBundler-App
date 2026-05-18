import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import AppText from './AppText';
import { useNavigation } from '@react-navigation/native';
import useTheme from '../hooks/useTheme';

const TermsAndPrivacy = () => {
    const navigation = useNavigation();
    const { theme } = useTheme();

    return (
        <View style={[styles.bottomContainer, { backgroundColor: theme.colors.background }] }>
            <AppText style={[styles.bottomText, { color: theme.colors.textMuted }]}>By continuing, you agree to Stelo </AppText>
            <View style={styles.linksRow}>
                <TouchableOpacity onPress={() => navigation.navigate('Terms') }>
                    <AppText style={[styles.bottomLink, { color: theme.colors.primary }]}>Terms of Service</AppText>
                </TouchableOpacity>
                <AppText style={[styles.sep, { color: theme.colors.textMuted }]}> & </AppText>
                <TouchableOpacity onPress={() => navigation.navigate('Privacy') }>
                    <AppText style={[styles.bottomLink, { color: theme.colors.primary }]}>Privacy Policy</AppText>
                </TouchableOpacity>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    bottomContainer: {
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 28,
        paddingHorizontal: 20,
    },
    bottomText: {
        fontSize: 13,
        textAlign: "center",
        lineHeight: 20,
        marginBottom: 6,
    },
    bottomLink: {
        fontSize: 13,
        fontWeight: "700",
    },
    linksRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    sep: {
        fontSize: 13,
    }
});

export default TermsAndPrivacy;
