import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../theme';
import { LegalScreenProps } from '../../navigation/types';

export const LegalScreen: React.FC<LegalScreenProps> = ({ navigation, route }) => {
  const type = route.params?.type || 'terms';
  const isTerms = type === 'terms';

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={24} color={theme.colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {isTerms ? 'Terms of Service' : 'Privacy Policy'}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>
          {isTerms ? 'Terms of Service' : 'Privacy Policy'}
        </Text>
        <Text style={styles.lastUpdated}>Last updated: 19 October 2026</Text>

        {isTerms ? (
          <View style={styles.contentGroup}>
            <View style={styles.section}>
              <Text style={styles.sectionHeading}>1. Marketplace Platform</Text>
              <Text style={styles.paragraph}>
                Thozhilali is a digital marketplace platform connecting customers with independent skilled local workers and service providers. Providers are independent contractors and are not employees, partners, or agents of Thozhilali.
              </Text>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionHeading}>2. User Responsibilities</Text>
              <Text style={styles.paragraph}>
                All users agree to provide truthful and accurate profile and booking details. Customers must maintain a safe work environment, and providers agree to perform agreed tasks with due professional care and standard safety practices.
              </Text>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionHeading}>3. Bookings & Cancellations</Text>
              <Text style={styles.paragraph}>
                Customers may schedule bookings based on advertised provider availability and rates. Cancellations should be communicated reasonably in advance. Repeated cancellations without valid cause may lead to booking restrictions.
              </Text>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionHeading}>4. Pricing & Payments</Text>
              <Text style={styles.paragraph}>
                Pricing is transparent and mutually agreed before work commences. Payment for completed services must be settled promptly upon completion in accordance with the agreed quote.
              </Text>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionHeading}>5. Prohibited Conduct</Text>
              <Text style={styles.paragraph}>
                Harassment, discrimination, fraud, offensive communications, and intentional attempts to compromise platform security or bypass safety safeguards are strictly prohibited.
              </Text>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionHeading}>6. Suspension of Accounts</Text>
              <Text style={styles.paragraph}>
                Thozhilali reserves the right to review and temporarily suspend or permanently terminate any account that violates these terms or endangers community trust.
              </Text>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionHeading}>7. Limitation of Liability</Text>
              <Text style={styles.paragraph}>
                To the fullest extent permitted by applicable law, Thozhilali is not liable for direct, indirect, incidental, or consequential damages resulting from services arranged through the platform.
              </Text>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionHeading}>8. Contact</Text>
              <Text style={styles.paragraph}>
                For legal inquiries or dispute assistance, please contact us at legal@thozilali.com or submit a ticket through the Help & Support section.
              </Text>
            </View>
          </View>
        ) : (
          <View style={styles.contentGroup}>
            <View style={styles.section}>
              <Text style={styles.sectionHeading}>1. What We Collect</Text>
              <Text style={styles.paragraph}>
                We collect information you provide directly: your full name, phone number, account type (customer or provider), service requests, completed bookings, ratings, reviews, and support correspondence.
              </Text>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionHeading}>2. Why We Collect It</Text>
              <Text style={styles.paragraph}>
                Your data is used to authenticate your account via secure OTP, facilitate service bookings, display service listings, prevent fraud, and provide customer support.
              </Text>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionHeading}>3. Who Sees It</Text>
              <Text style={styles.paragraph}>
                Phone numbers stay hidden between users during general browsing. Contact details are shared only between matched customer and provider upon active booking confirmation. We do not sell personal data to third parties.
              </Text>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionHeading}>4. Data Retention</Text>
              <Text style={styles.paragraph}>
                We retain your account and booking history for as long as your account remains active to provide continuous access to your service records and comply with tax and audit requirements.
              </Text>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionHeading}>5. User Rights</Text>
              <Text style={styles.paragraph}>
                You have the right to access, update, or request deletion of your personal data at any time. To request data deletion, contact our support team.
              </Text>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionHeading}>6. Contact</Text>
              <Text style={styles.paragraph}>
                If you have questions about this Privacy Policy or how your data is handled, please contact privacy@thozilali.com.
              </Text>
            </View>
          </View>
        )}

        <View style={styles.academicNoteContainer}>
          <Text style={styles.academicNote}>
            Sample policy for academic project use.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    backgroundColor: theme.colors.card,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  backBtn: {
    padding: theme.spacing.xs,
    marginRight: theme.spacing.sm,
  },
  headerTitle: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.lg,
    color: theme.colors.primary,
    flex: 1,
  },
  scrollContent: {
    padding: theme.spacing.lg,
    paddingBottom: theme.spacing.xxl * 2,
  },
  title: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.fontSize.xxl,
    color: theme.colors.primary,
    marginBottom: 4,
  },
  lastUpdated: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    marginBottom: 24,
    fontWeight: '500',
  },
  contentGroup: {
    width: '100%',
  },
  section: {
    marginBottom: 20,
  },
  sectionHeading: {
    fontSize: theme.fontSize.md,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginBottom: 6,
  },
  paragraph: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    lineHeight: 22,
  },
  academicNoteContainer: {
    marginTop: 24,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    alignItems: 'center',
  },
  academicNote: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    fontStyle: 'italic',
    textAlign: 'center',
  },
});
