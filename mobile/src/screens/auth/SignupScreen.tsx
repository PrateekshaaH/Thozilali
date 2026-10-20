import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Image,
  Platform,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { AuthStackParamList } from '../../navigation/types';
import { theme } from '../../theme';
import { Button } from '../../components/Button';
import { api, ApiError } from '../../api';
import { useToast } from '../../context/ToastContext';

type Props = NativeStackScreenProps<AuthStackParamList, 'Signup'>;

export const SignupScreen: React.FC<Props> = ({ navigation, route }) => {
  const initialParam = route.params?.phone_number || '';
  const initialDigits = initialParam.replace(/\D/g, '').slice(-10);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState(initialDigits);
  const [userRole, setUserRole] = useState<'customer' | 'provider'>('customer');
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [alreadyRegisteredError, setAlreadyRegisteredError] = useState(false);
  const [emailAlreadyRegistered, setEmailAlreadyRegistered] = useState(false);

  const { showError, showSuccess } = useToast();

  useEffect(() => {
    if (route.params?.phone_number) {
      const digits = route.params.phone_number.replace(/\D/g, '').slice(-10);
      setPhoneNumber(digits);
      setAlreadyRegisteredError(false);
    }
  }, [route.params?.phone_number]);

  const getFullPhoneNumber = () => {
    const digits = phoneNumber.trim().replace(/\D/g, '').slice(-10);
    return digits ? `+91${digits}` : '';
  };

  const isEmailValid = (val: string) => {
    const trimmed = val.trim().toLowerCase();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
  };

  const isFormValid =
    fullName.trim().length > 0 &&
    isEmailValid(email) &&
    phoneNumber.trim().replace(/\D/g, '').length === 10 &&
    agreedToTerms;

  const handleSignup = async () => {
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const digits = phoneNumber.trim().replace(/\D/g, '').slice(-10);

    if (!trimmedName) {
      showError('Please enter your full name');
      return;
    }
    if (!trimmedEmail || !isEmailValid(trimmedEmail)) {
      showError('Please enter a valid email address');
      return;
    }
    if (!digits || digits.length < 10) {
      showError('Please enter a valid 10-digit phone number');
      return;
    }
    if (!agreedToTerms) {
      showError('You must agree to the Terms of Service & Privacy Policy');
      return;
    }

    const fullPhone = `+91${digits}`;
    setLoading(true);
    setAlreadyRegisteredError(false);
    setEmailAlreadyRegistered(false);

    try {
      const response = await api.post<{
        message: string;
        phone_number: string;
        otp_code?: string;
        delivery?: string;
        masked_email?: string;
      }>(
        '/auth/signup',
        {
          full_name: trimmedName,
          email: trimmedEmail,
          phone_number: fullPhone,
          user_type: userRole,
          accepted_terms: true,
        }
      );

      showSuccess('Verification code sent.');
      navigation.navigate('OTP', {
        phone_number: fullPhone,
        dev_otp: response.otp_code,
        delivery: response.delivery,
        masked_email: response.masked_email,
        email: trimmedEmail,
        full_name: trimmedName,
        user_type: userRole,
      });
    } catch (err: any) {
      const msg = (err?.message || '').toLowerCase();
      if (err?.status === 400 && msg.includes('email is already registered')) {
        setEmailAlreadyRegistered(true);
      } else if (
        err?.status === 400 &&
        (msg.includes('already registered') || msg.includes('already exists'))
      ) {
        setAlreadyRegisteredError(true);
      } else if (err?.status === 503) {
        showError("We couldn't send the code right now. Please try again.");
      } else if (err?.status === 429) {
        showError(err.message || 'Too many attempts. Please try again later.');
      } else {
        showError(err.message || 'Signup failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const currentFullPhone = getFullPhoneNumber();

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Image
          source={require('../../../assets/brand/png/thozilali-logo-burgundy.png')}
          style={styles.logo}
          resizeMode="contain"
          accessibilityLabel="Thozilali"
        />
        <Text style={styles.title}>Create Account</Text>
        <Text style={styles.subtitle}>
          Join Thozhilali to get services done or offer your skills.
        </Text>

        <View style={styles.form}>
          {/* Full Name */}
          <Text style={styles.label}>Full Name</Text>
          <TextInput
            style={styles.inputFull}
            placeholder="e.g. Ramesh Kumar"
            placeholderTextColor={theme.colors.textMuted}
            value={fullName}
            onChangeText={setFullName}
            autoCapitalize="words"
          />

          {/* Email Address */}
          <Text style={[styles.label, { marginTop: 16 }]}>Email Address</Text>
          <TextInput
            style={styles.inputFull}
            placeholder="e.g. ramesh@example.com"
            placeholderTextColor={theme.colors.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            value={email}
            onChangeText={val => {
              setEmail(val);
              if (emailAlreadyRegistered) setEmailAlreadyRegistered(false);
            }}
          />

          {/* Inline Error for already registered email */}
          {emailAlreadyRegistered && (
            <View style={styles.inlineErrorBox}>
              <View style={styles.inlineErrorRow}>
                <Ionicons name="alert-circle-outline" size={18} color={theme.colors.error} style={{ marginRight: 6 }} />
                <Text style={styles.inlineErrorText}>Email is already registered.</Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() =>
                  navigation.navigate('Phone', {
                    phone_number: currentFullPhone || undefined,
                  })
                }
                style={styles.inlineActionBtn}
              >
                <Text style={styles.inlineActionText}>Sign in instead →</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Phone Number Field */}
          <Text style={[styles.label, { marginTop: 16 }]}>Phone Number</Text>
          <View style={styles.inputWrapper}>
            <Text style={styles.prefix}>+91</Text>
            <TextInput
              style={styles.input}
              placeholder="9876543210"
              placeholderTextColor={theme.colors.textMuted}
              keyboardType={Platform.OS === 'web' ? 'default' : 'phone-pad'}
              value={phoneNumber}
              onChangeText={val => {
                setPhoneNumber(val);
                if (alreadyRegisteredError) setAlreadyRegisteredError(false);
              }}
              maxLength={10}
            />
          </View>

          {/* Inline Error for already registered */}
          {alreadyRegisteredError && (
            <View style={styles.inlineErrorBox}>
              <View style={styles.inlineErrorRow}>
                <Ionicons name="alert-circle-outline" size={18} color={theme.colors.error} style={{ marginRight: 6 }} />
                <Text style={styles.inlineErrorText}>Phone number is already registered.</Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() =>
                  navigation.navigate('Phone', {
                    phone_number: currentFullPhone || undefined,
                  })
                }
                style={styles.inlineActionBtn}
              >
                <Text style={styles.inlineActionText}>Sign in instead →</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Role Selection */}
          <Text style={[styles.label, { marginTop: 16 }]}>I want to use Thozhilali to:</Text>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setUserRole('customer')}
            style={[
              styles.roleOption,
              userRole === 'customer' && styles.roleOptionSelected,
            ]}
          >
            <View style={styles.roleIconCircle}>
              <Ionicons
                name="person-outline"
                size={22}
                color={userRole === 'customer' ? theme.colors.primary : theme.colors.textSecondary}
              />
            </View>
            <View style={styles.roleTextWrapper}>
              <Text style={styles.roleTitle}>I need work done</Text>
              <Text style={styles.roleDescription}>Hire verified local professionals for home & office tasks</Text>
            </View>
            <Ionicons
              name={userRole === 'customer' ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={userRole === 'customer' ? theme.colors.primary : theme.colors.border}
            />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setUserRole('provider')}
            style={[
              styles.roleOption,
              userRole === 'provider' && styles.roleOptionSelected,
            ]}
          >
            <View style={styles.roleIconCircle}>
              <Ionicons
                name="construct-outline"
                size={22}
                color={userRole === 'provider' ? theme.colors.primary : theme.colors.textSecondary}
              />
            </View>
            <View style={styles.roleTextWrapper}>
              <Text style={styles.roleTitle}>I offer services</Text>
              <Text style={styles.roleDescription}>Offer your expertise, accept booking requests & get paid</Text>
            </View>
            <Ionicons
              name={userRole === 'provider' ? 'checkmark-circle' : 'ellipse-outline'}
              size={24}
              color={userRole === 'provider' ? theme.colors.primary : theme.colors.border}
            />
          </TouchableOpacity>

          {/* Required Terms Checkbox */}
          <View style={styles.checkboxContainer}>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setAgreedToTerms(!agreedToTerms)}
              style={styles.checkboxTouchable}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: agreedToTerms }}
            >
              <Ionicons
                name={agreedToTerms ? 'checkbox' : 'square-outline'}
                size={22}
                color={agreedToTerms ? theme.colors.primary : theme.colors.textMuted}
              />
            </TouchableOpacity>
            <Text style={styles.checkboxLabelText}>
              I agree to the{' '}
              <Text
                style={styles.legalLink}
                onPress={() => navigation.navigate('Legal', { type: 'terms' })}
              >
                Terms of Service
              </Text>
              {' and '}
              <Text
                style={styles.legalLink}
                onPress={() => navigation.navigate('Legal', { type: 'privacy' })}
              >
                Privacy Policy
              </Text>
            </Text>
          </View>

          {/* Create Account Submit Button */}
          <Button
            title="Create Account"
            onPress={handleSignup}
            loading={loading}
            disabled={!isFormValid}
            size="lg"
            style={styles.submitBtn}
          />

          {/* Footer Link */}
          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('Phone', {
                  phone_number: currentFullPhone || undefined,
                })
              }
              activeOpacity={0.7}
            >
              <Text style={styles.footerLink}>Sign in</Text>
            </TouchableOpacity>
          </View>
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
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 24,
  },
  logo: {
    width: 180,
    height: 55,
    aspectRatio: 3.25,
    marginBottom: 24,
    alignSelf: 'center',
  },
  title: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.fontSize.xxl,
    color: theme.colors.primary,
    marginTop: 0,
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: theme.spacing.md,
    marginBottom: 28,
  },
  form: {
    width: '100%',
  },
  label: {
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.xs,
  },
  inputFull: {
    backgroundColor: theme.colors.inputBg,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md,
    height: 52,
    fontSize: theme.fontSize.md,
    color: theme.colors.textPrimary,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.inputBg,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md,
    height: 52,
  },
  prefix: {
    fontSize: theme.fontSize.md,
    fontWeight: '700',
    color: theme.colors.primary,
    marginRight: theme.spacing.sm,
  },
  input: {
    flex: 1,
    fontSize: theme.fontSize.md,
    color: theme.colors.textPrimary,
    height: '100%',
  },
  inlineErrorBox: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#FDF2F2',
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: '#F87171',
  },
  inlineErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  inlineErrorText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.error,
    fontWeight: '500',
    flex: 1,
  },
  inlineActionBtn: {
    marginTop: 8,
    alignSelf: 'flex-start',
  },
  inlineActionText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    color: theme.colors.primary,
    textDecorationLine: 'underline',
  },
  roleOption: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.md,
    borderWidth: 1.5,
    borderColor: theme.colors.cardBorder,
    marginTop: theme.spacing.sm,
    ...theme.shadows.sm,
  },
  roleOptionSelected: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.surface,
  },
  roleIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: theme.spacing.md,
  },
  roleTextWrapper: {
    flex: 1,
    marginRight: theme.spacing.xs,
  },
  roleTitle: {
    fontSize: theme.fontSize.md,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  roleDescription: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 20,
    paddingHorizontal: 2,
  },
  checkboxTouchable: {
    marginRight: 10,
    marginTop: 1,
  },
  checkboxLabelText: {
    flex: 1,
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    lineHeight: 20,
  },
  legalLink: {
    color: theme.colors.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  submitBtn: {
    marginTop: 24,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 18,
  },
  footerText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
  },
  footerLink: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.primary,
  },
});
