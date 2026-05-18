import React from 'react';
import { ScrollView, View, StyleSheet, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import AppText from '../components/AppText';
import Header from '../components/Header';
import useTheme from '../hooks/useTheme';

const Section = ({ title, children }) => (
  <View style={{ marginBottom: 18 }}>
    <AppText style={{ fontSize: 16, fontWeight: '700', color: '#1976d2', marginBottom: 6 }}>{title}</AppText>
    <View style={{ paddingLeft: 6 }}>{children}</View>
  </View>
);

const Terms = () => {
  const { theme } = useTheme();
  const styles = React.useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation();

  return (
    <View style={{ flex: 1 }}>
      <Header style={{marginTop: 30}} title="Terms & Conditions" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.container}>
        <AppText style={styles.intro} />

        <Section title="1. User Roles">
          <AppText style={styles.text}>• Students: Purchase and access notes</AppText>
          <AppText style={styles.text}>• Toppers: Upload and sell notes</AppText>
          <AppText style={styles.text}>• Admins: Manage and moderate the platform</AppText>
        </Section>

        <Section title="2. Account Responsibilities">
          <AppText style={styles.text}>Users must provide accurate information and maintain the confidentiality of their login credentials. Any misuse of the platform is strictly prohibited.</AppText>
        </Section>

        <Section title="3. Topper Verification">
          <AppText style={styles.text}>Toppers must submit valid academic proof. Any fake or misleading data may lead to account suspension.</AppText>
        </Section>

        <Section title="4. Content Rules">
          <AppText style={styles.text}>Content must be original, non-offensive, and must not violate copyright laws. We reserve the right to remove any inappropriate content.</AppText>
        </Section>

        <Section title="5. Pricing & Payments">
          <AppText style={styles.text}>Notes are priced between ₹49–₹199. Platform commission applies. Payments are processed through secure payment gateways.</AppText>
        </Section>

        <Section title="6. Refund Policy">
          <AppText style={styles.text}>Purchases are non-refundable once accessed. Exceptions may apply in case of duplicate payment or technical issues.</AppText>
        </Section>

        <Section title="7. Intellectual Property">
          <AppText style={styles.text}>Notes remain the property of the creator. Buyers receive only personal usage rights. Redistribution is strictly prohibited.</AppText>
        </Section>

        <Section title="8. DRM & Security">
          <AppText style={styles.text}>Notes may include watermarking. Unauthorized distribution may lead to account suspension and legal action.</AppText>
        </Section>

        <Section title="9. Reviews & Ratings">
          <AppText style={styles.text}>Only verified buyers can review notes. Fake or abusive reviews will be removed.</AppText>
        </Section>

        <Section title="10. Payouts (For Toppers)">
          <AppText style={styles.text}>Minimum payout: ₹500. Payments are processed via UPI/Bank transfer on a weekly/monthly basis.</AppText>
        </Section>

        <Section title="11. Account Suspension">
          <AppText style={styles.text}>Accounts may be suspended for fraudulent activity, policy violations, or misuse of the platform.</AppText>
        </Section>

        <Section title="12. Limitation of Liability">
          <AppText style={styles.text}>We are not responsible for content accuracy or outcomes such as exam results.</AppText>
        </Section>

        <Section title="13. Termination">
          <AppText style={styles.text}>Users can delete their account anytime. We may terminate accounts that violate policies.</AppText>
        </Section>

        <Section title="14. Governing Law">
          <AppText style={styles.text}>These terms are governed by the laws of India.</AppText>
        </Section>

        <Section title="15. Contact">
          <AppText style={styles.text}>For any queries or support, please visit our Contact page.</AppText>
          <TouchableOpacity onPress={() => navigation.navigate('ContactUs')}>
            <AppText style={[styles.text, { color: theme.colors.primary, marginTop: 8 }]}>Open Contact Us</AppText>
          </TouchableOpacity>
        </Section>

      </ScrollView>
    </View>
  );
};

const createStyles = (theme) => ({
  container: {
    padding: 20,
    paddingBottom: 80,
    backgroundColor: theme.colors.background,
  },
  intro: {
    marginBottom: 12,
    color: theme.colors.textMuted,
  },
  text: {
    color: theme.colors.text,
    fontSize: 14,
    marginBottom: 6,
  }
});

export default Terms;
