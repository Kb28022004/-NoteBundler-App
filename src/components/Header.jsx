import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from '@react-navigation/native';
import useTheme from '../hooks/useTheme';

const Header = ({ title, onBack }) => {
    const navigation = useNavigation();

    const themeCtx = useTheme();
    const theme = themeCtx?.theme ?? require('../theme/Theme').darkTheme;

    const handleBack = () => {
        if (onBack) {
            onBack();
        } else {
            navigation.goBack();
        }
    };

    return (
        <View style={styles.header}>
                    {(onBack || navigation.canGoBack()) && (
                <TouchableOpacity onPress={handleBack} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
                </TouchableOpacity>
            )}
            <Text style={[styles.headerText, { color: theme.colors.text }]}>{title}</Text>
        </View>
    );
};

const styles = StyleSheet.create({
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        position: 'relative',
        marginTop: 60,



    },
    backButton: {
        position: 'absolute',
        left: 0,
        zIndex: 1,
        padding: 5,
    },
    headerText: {
        fontSize: 18,
        fontWeight: "bold",
        color: "white",
        textAlign: "center",
    },
});

export default Header;
