import React from 'react';
import { ScrollView, View, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import AppText from '../components/AppText';
import Header from '../components/Header';
import useTheme from '../hooks/useTheme';

const Section = ({ title, children }) => (
  <View style={{ marginBottom: 18 }}>
    <AppText style={{ fontSize: 16, fontWeight: '700', color: '#1976d2', marginBottom: 6 }}>
      {title}
    </AppText>
    <View style={{ paddingLeft: 6 }}>{children}</View>
  </View>
);

const Privacy = () => {
  const { theme } = useTheme();
  const styles = React.useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation();

  return (
    <View style={{ flex: 1 }}>
<Header 
  title="Privacy Policy" 
  onBack={() => navigation.goBack()} 
  style={{ marginTop: 30 }} 
/>      <ScrollView contentContainerStyle={styles.container}>
        
        <Section title="1. Information We Collect">
          <AppText style={styles.text}>
            • Personal Info: Name, phone number (OTP login), email, profile details
          </AppText>
          <AppText style={styles.text}>
            • Academic Data: Marksheet, subject scores, board details (for toppers)
          </AppText>
          <AppText style={styles.text}>
            • Payment Data: UPI/Bank details for payouts (we do not store card details)
          </AppText>
          <AppText style={styles.text}>
            • Usage Data: App activity, device info, IP address
          </AppText>
          <AppText style={styles.text}>
            • Camera Access: Used to upload images such as notes, profile photos, or documents
          </AppText>
        </Section>

        <Section title="2. How We Use Your Information">
          <AppText style={styles.text}>
            We use your data to manage accounts, verify toppers, process payments, deliver content,
            improve recommendations, and prevent fraud.
          </AppText>
        </Section>

        <Section title="3. Sharing of Information">
          <AppText style={styles.text}>
            Data may be shared with payment gateways, cloud providers, and legal authorities when required.
            We do not sell your personal data.
          </AppText>
        </Section>

        <Section title="4. Data Security">
          <AppText style={styles.text}>
            We use OTP authentication, encrypted storage, secure APIs, and watermarking.
            We do not store sensitive financial data such as card details on our servers.
            However, no system is completely secure.
          </AppText>
        </Section>

        <Section title="5. Data Retention">
          <AppText style={styles.text}>
            Data is retained until account deletion. Transaction data is kept for legal compliance.
          </AppText>
        </Section>

        <Section title="6. Your Rights">
          <AppText style={styles.text}>
            You can access, update, or delete your data anytime. Contact us for account deletion requests.
          </AppText>
        </Section>

        <Section title="7. Children’s Privacy">
          <AppText style={styles.text}>
            Users under 18 must use the platform with parental consent.
          </AppText>
        </Section>

        <Section title="8. Cookies & Tracking">
          <AppText style={styles.text}>
            We may use cookies and analytics tools to improve performance and user experience.
          </AppText>
        </Section>

        <Section title="9. Third-Party Links">
          <AppText style={styles.text}>
            We are not responsible for third-party services or links.
          </AppText>
        </Section>

        <Section title="10. Changes to Policy">
          <AppText style={styles.text}>
            This policy may be updated periodically. Changes will be notified via app or email.
          </AppText>
        </Section>

        <Section title="11. Contact Us">
          <AppText style={styles.text}>
            For questions about privacy or data requests, please visit our Contact page.
          </AppText>
          <TouchableOpacity onPress={() => navigation.navigate('ContactUs')}>
            <AppText style={[styles.text, { color: theme.colors.primary, marginTop: 8 }]}>
              Open Contact Us
            </AppText>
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
  text: {
    color: theme.colors.text,
    fontSize: 14,
    marginBottom: 6,
  }
});

export default Privacy;