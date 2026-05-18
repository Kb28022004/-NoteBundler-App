import React from 'react';
import { View, StyleSheet } from 'react-native';
import PageHeader from '../../components/PageHeader';
import AppText from '../../components/AppText';
import useTheme from '../../hooks/useTheme';

export default function OrderDetails({ route, navigation }) {
    const { theme } = useTheme();
    const styles = createStyles(theme);
    const { orderId } = route.params || {};

    return (
        <View style={styles.container}>
            <PageHeader title="Order Details" onBackPress={() => navigation.goBack()} />
            <View style={styles.content}>
                <AppText weight="bold">Order ID</AppText>
                <AppText style={styles.id}>{orderId || 'N/A'}</AppText>
                <AppText style={styles.note}>If this is a purchase notification, open this screen to view order status and details.</AppText>
            </View>
        </View>
    );
}

const createStyles = (theme) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    content: {
        padding: 20,
    },
    id: {
        marginTop: 8,
        marginBottom: 12,
        color: theme.colors.text,
    },
    note: {
        color: theme.colors.textMuted,
    }
});
