import React from 'react';
import { View, StyleSheet, TouchableOpacity, Linking, ScrollView } from 'react-native';
import AppText from '../components/AppText';
import useTheme from '../hooks/useTheme';
import PageHeader from '../components/PageHeader';
import ReusableButton from '../components/ReausableButton';

const ContactUs = ({ navigation }) => {
    const { theme } = useTheme();

    const openMail = (to, subject = '', body = '') => {
        const url = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        Linking.openURL(url).catch(() => {});
    };

    const openPhone = (phone) => {
        const url = `tel:${phone}`;
        Linking.openURL(url).catch(() => {});
    };

    return (
        <View style={[styles.container, { backgroundColor: theme.colors.background }]}> 
            <PageHeader title="Contact Us" onBackPress={() => navigation.goBack()} />
            <ScrollView contentContainerStyle={styles.content}>
                <AppText style={[styles.heading, { color: theme.colors.text }]} weight="bold">We’d love to hear from you</AppText>

                <AppText style={[styles.sectionTitle, { color: theme.colors.textMuted }]}>Email Support</AppText>
                <TouchableOpacity onPress={() => openMail('info@scriza.in')}>
                    <AppText style={[styles.link]}>info@scriza.in</AppText>
                </TouchableOpacity>

                <AppText style={[styles.sectionTitle, { color: theme.colors.textMuted }]}>Phone Support</AppText>
                <TouchableOpacity onPress={() => openPhone('+91-911 6011 899')}>
                    <AppText style={[styles.link]}>+91-911 6011 899 (Mon–Sat, 10 AM – 7 PM)</AppText>
                </TouchableOpacity>

                <AppText style={[styles.sectionTitle, { color: theme.colors.textMuted }]}>Business & Partnerships</AppText>
                <TouchableOpacity onPress={() => openMail('info@scriza.in')}>
                    <AppText style={[styles.link]}>info@scriza.in</AppText>
                </TouchableOpacity>

                <AppText style={[styles.sectionTitle, { color: theme.colors.textMuted }]}>Report Issues</AppText>
                <AppText style={[styles.paragraph, { color: theme.colors.textMuted }]}>For problems with payments, downloads, or account access, email us with your registered phone/email, issue details and a screenshot (if possible).</AppText>
                <TouchableOpacity onPress={() => openMail('info@scriza.in', 'Issue with TopperNotes', 'Describe the issue here...')}>
                    <AppText style={[styles.link]}>Report an issue</AppText>
                </TouchableOpacity>

                <AppText style={[styles.sectionTitle, { color: theme.colors.textMuted }]}>Copyright / DMCA</AppText>
                <AppText style={[styles.paragraph, { color: theme.colors.textMuted }]}>If you believe content violates your copyright email legal@scriza.in with proof of ownership and a link to the content. We aim to respond within 48 hours.</AppText>

                <AppText style={[styles.sectionTitle, { color: theme.colors.textMuted }]}>Office Address</AppText>
                <AppText style={[styles.paragraph, { color: theme.colors.textMuted }]}>Scriza Pvt Ltd.{`\n`}[A-4-5, A Block, Sector 16, Noida, Uttar Pradesh 201301]{`\n`}India</AppText>

                <AppText style={[styles.sectionTitle, { color: theme.colors.textMuted }]}>In-App Support</AppText>
                <AppText style={[styles.paragraph, { color: theme.colors.textMuted }]}>Go to Profile → Help & Support to raise a ticket directly from the app.</AppText>

                <AppText style={[styles.smallNote, { color: theme.colors.textMuted }]}>Response time: General queries 24–48 hours; Critical issues within 12 hours.</AppText>

                <ReusableButton title="Email Support" onPress={() => openMail('info@scriza.in')} style={{ marginTop: 18 }} />
            </ScrollView>
        </View>
    );
};

const styles = {
    container: {
        flex: 1,
    },
    content: {
        padding: 20,
    },
    heading: {
        fontSize: 22,
        marginBottom: 12,
    },
    sectionTitle: {
        marginTop: 14,
        fontSize: 13,
        fontWeight: '700',
    },
    paragraph: {
        marginTop: 8,
        fontSize: 14,
        lineHeight: 20,
    },
    link: {
        marginTop: 6,
        color: '#00B1FC',
        fontSize: 14,
    },
    smallNote: {
        marginTop: 18,
        fontSize: 12,
    }
};

export default ContactUs;
