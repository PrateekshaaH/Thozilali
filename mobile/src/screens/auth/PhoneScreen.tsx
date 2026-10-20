import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Platform,
  Image,
  ScrollView,
  SafeAreaView,
  TouchableOpacity,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { AuthStackParamList } from '../../navigation/types';
import { theme } from '../../theme';
import { Button } from '../../components/Button';
import { api, ApiError } from '../../api';
import { useToast } from '../../context/ToastContext';

type Props = NativeStackScreenProps<AuthStackParamList, 'Phone'>;

export const PhoneScreen: React.FC<Props> = ({ navigation, route }) => {
  const initialParam = route.params?.phone_number || '';
  const initialDigits = initialParam.replace(/\D/g, '').slice(-10);

  const [phoneNumber, setPhoneNumber] = useState(initialDigits);
  const [loading, setLoading] = useState(false);
  const [notFoundError, setNotFoundError] = useState(false);
  const { showError, showSuccess } = useToast();

  useEffect(() => {
    if (route.params?.phone_number) {
      const digits = route.params.phone_number.replace(/\D/g, '').slice(-10);
      setPhoneNumber(digits);
      setNotFoundError(false);
    }
  }, [route.params?.phone_number]);

  const getFullPhoneNumber = () => {
    const digits = phoneNumber.trim().replace(/\D/g, '').slice(-10);
    return digits ? `+91${digits}` : '';
  };

  const handleContinue = async () => {
    const digits = phoneNumber.trim().replace(/\D/g, '').slice(-10);
    if (!digits || digits.length < 10) {
      showError('Please enter a valid 10-digit phone number');
      return;
    }

    const fullPhone = `+91${digits}`;
    setLoading(true);
    setNotFoundError(false);

    try {
      const response = await api.post<{
        message: string;
        phone_number: string;
        otp_code?: string;
        delivery?: string;
        masked_email?: string;
      }>(
        '/auth/login',
        { phone_number: fullPhone }
      );

      showSuccess('OTP code sent successfully!');
      navigation.navigate('OTP', {
        phone_number: fullPhone,
        dev_otp: response.otp_code,
        delivery: response.delivery,
        masked_email: response.masked_email,
      });
    } catch (err: any) {
      if ((err instanceof ApiError && err.status === 404) || err.status === 404) {
        setNotFoundError(true);
      } else if (err?.status === 503) {
        showError("We couldn't send the code right now. Please try again.");
      } else if (err?.status === 429) {
        showError(err.message || 'Too many attempts. Please try again later.');
      } else {
        showError(err.message || 'Failed to request OTP');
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
        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.subtitle}>
          Sign in with your phone number to access your account.
        </Text>

        <View style={styles.form}>
          <Text style={styles.label}>Phone Number</Text>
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
                if (notFoundError) setNotFoundError(false);
              }}
              autoFocus={Platform.OS !== 'web'}
              maxLength={10}
              editable={true}
            />
          </View>

          {notFoundError && (
            <View style={styles.inlineErrorBox}>
              <View style={styles.inlineErrorRow}>
                <Ionicons name="alert-circle-outline" size={18} color={theme.colors.error} style={{ marginRight: 6 }} />
                <Text style={styles.inlineErrorText}>No account found for this number.</Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() =>
                  navigation.navigate('Signup', {
                    phone_number: currentFullPhone || undefined,
                  })
                }
                style={styles.inlineActionBtn}
              >
                <Text style={styles.inlineActionText}>Create an account →</Text>
              </TouchableOpacity>
            </View>
          )}

          <Button
            title="Sign In"
            onPress={handleContinue}
            loading={loading}
            size="lg"
            style={styles.submitBtn}
          />

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>New here? </Text>
            <TouchableOpacity
              onPress={() =>
                navigation.navigate('Signup', {
                  phone_number: currentFullPhone || undefined,
                })
              }
              activeOpacity={0.7}
            >
              <Text style={styles.footerLink}>Create an account</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Text style={styles.termsText}>
          By continuing, you agree to our{' '}
          <Text
            style={styles.legalLink}
            onPress={() => navigation.navigate('Legal', { type: 'terms' })}
          >
            Terms of Service
          </Text>
          {' & '}
          <Text
            style={styles.legalLink}
            onPress={() => navigation.navigate('Legal', { type: 'privacy' })}
          >
            Privacy Policy
          </Text>
          .
        </Text>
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
    lineHeight: 20,
    marginBottom: 32,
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
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.inputBg,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md,
    height: 54,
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
  submitBtn: {
    marginTop: 20,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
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
  termsText: {
    marginTop: 28,
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: 16,
  },
  legalLink: {
    color: theme.colors.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
