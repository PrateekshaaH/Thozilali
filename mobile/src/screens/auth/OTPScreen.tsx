import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Platform,
  ScrollView,
  SafeAreaView,
  Image,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { AuthStackParamList } from '../../navigation/types';
import { theme } from '../../theme';
import { Button } from '../../components/Button';
import { api } from '../../api';
import { useAuth } from '../../auth/AuthContext';
import { useToast } from '../../context/ToastContext';

type Props = NativeStackScreenProps<AuthStackParamList, 'OTP'>;

export const OTPScreen: React.FC<Props> = ({ navigation, route }) => {
  const { phone_number, dev_otp, full_name, delivery, masked_email } = route.params;
  // Canonical bare 10-digit — must match what signup/login stored for OTP lookup
  const canonicalPhone = phone_number.replace(/\D/g, '').slice(-10);
  const [currentDelivery, setCurrentDelivery] = useState<string | undefined>(delivery);
  const [currentMaskedEmail, setCurrentMaskedEmail] = useState<string | undefined>(masked_email);
  const [otpCode, setOtpCode] = useState((delivery !== 'email' && dev_otp) ? dev_otp : '');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(30);
  const [currentDevOtp, setCurrentDevOtp] = useState<string | undefined>(
    delivery === 'email' ? undefined : dev_otp
  );

  const { login } = useAuth();
  const { showError, showSuccess } = useToast();

  useEffect(() => {
    if (dev_otp && currentDelivery !== 'email') {
      setCurrentDevOtp(dev_otp);
      setOtpCode(dev_otp);
    }
  }, [dev_otp, currentDelivery]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const handleVerify = async () => {
    const trimmedOtp = otpCode.trim();
    if (trimmedOtp.length !== 6) {
      showError('Please enter the 6-digit OTP code');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post<{
        access_token: string;
        token_type: string;
        user_id: string;
        user_type: string;
        full_name?: string;
      }>('/auth/verify-otp', {
        phone_number: canonicalPhone,
        otp_code: trimmedOtp,
      });

      showSuccess('Verification successful!');
      await login(
        response.access_token,
        response.user_id,
        response.user_type,
        canonicalPhone,
        response.full_name || full_name
      );
    } catch (err: any) {
      if (err?.status === 503) {
        showError("We couldn't send the code right now. Please try again.");
      } else if (err?.status === 429) {
        showError(err.message || 'Too many attempts. Please try again later.');
      } else {
        showError(err.message || 'Invalid or expired OTP code');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (countdown > 0 || resending) return;
    setResending(true);
    try {
      const res = await api.post<{
        message: string;
        phone_number: string;
        otp_code?: string;
        delivery?: string;
        masked_email?: string;
      }>('/auth/login', { phone_number: canonicalPhone });

      if (res.delivery) setCurrentDelivery(res.delivery);
      if (res.masked_email) setCurrentMaskedEmail(res.masked_email);

      if (res.delivery !== 'email' && res.otp_code) {
        setCurrentDevOtp(res.otp_code);
        setOtpCode(res.otp_code);
      } else {
        setCurrentDevOtp(undefined);
      }

      setCountdown(30);
      showSuccess(
        res.delivery === 'email'
          ? `Code sent to ${res.masked_email || 'your email'}`
          : 'New OTP code sent!'
      );
    } catch (err: any) {
      if (err?.status === 503) {
        showError("We couldn't send the code right now. Please try again.");
      } else if (err?.status === 429) {
        showError(err.message || 'Too many attempts. Please try again later.');
      } else {
        showError(err.message || 'Failed to resend code');
      }
    } finally {
      setResending(false);
    }
  };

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
        <Text style={styles.title}>Verify OTP</Text>
        {currentDelivery === 'email' ? (
          <Text style={styles.subtitle}>
            We sent a 6-digit code to{' '}
            <Text style={styles.phoneHighlight}>{currentMaskedEmail || 'your email'}</Text>
            {'\n'}Check your inbox and spam folder.
          </Text>
        ) : (
          <Text style={styles.subtitle}>
            Enter the 6-digit code sent to <Text style={styles.phoneHighlight}>+91 {canonicalPhone}</Text>
          </Text>
        )}

        {currentDevOtp && currentDelivery !== 'email' ? (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setOtpCode(currentDevOtp)}
            style={styles.devOtpBanner}
          >
            <Ionicons name="key-outline" size={20} color={theme.colors.primary} />
            <Text style={styles.devOtpText}>
              Your OTP: <Text style={styles.devOtpCode}>{currentDevOtp}</Text>
            </Text>
            <Text style={styles.autofillBadge}>Autofilled</Text>
          </TouchableOpacity>
        ) : null}

        <View style={styles.form}>
          <Text style={styles.label}>6-Digit Code</Text>
          <TextInput
            style={styles.otpInput}
            placeholder="123456"
            placeholderTextColor={theme.colors.textMuted}
            keyboardType={Platform.OS === 'web' ? 'default' : 'number-pad'}
            value={otpCode}
            onChangeText={setOtpCode}
            maxLength={6}
            autoFocus={Platform.OS !== 'web'}
            editable={true}
          />

          <Button
            title="Verify & Continue"
            onPress={handleVerify}
            loading={loading}
            size="lg"
            style={styles.submitBtn}
          />

          <View style={styles.resendRow}>
            <Text style={styles.resendPrompt}>Didn't receive the code?</Text>
            <TouchableOpacity onPress={handleResendOtp} disabled={resending || countdown > 0}>
              <Text style={[styles.resendBtnText, (resending || countdown > 0) && { color: theme.colors.textMuted }]}>
                {resending ? 'Sending...' : countdown > 0 ? `Resend code (${countdown}s)` : 'Resend code'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.changePhoneBtn}>
          <Text style={styles.changePhoneText}>← Change Phone Number</Text>
        </TouchableOpacity>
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
  phoneHighlight: {
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  devOtpBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.warningBg,
    borderRadius: theme.radius.md,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: theme.colors.warning,
    marginBottom: 20,
  },
  devOtpText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textPrimary,
    marginLeft: 8,
    fontWeight: '500',
  },
  devOtpCode: {
    fontWeight: '800',
    color: theme.colors.primary,
    letterSpacing: 2,
  },
  autofillBadge: {
    marginLeft: 10,
    backgroundColor: theme.colors.primary,
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: theme.radius.pill,
    overflow: 'hidden',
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
  otpInput: {
    backgroundColor: theme.colors.inputBg,
    borderRadius: theme.radius.md,
    borderWidth: 1.5,
    borderColor: theme.colors.primary,
    height: 60,
    fontSize: 28,
    fontWeight: '800',
    color: theme.colors.primary,
    textAlign: 'center',
    letterSpacing: 8,
  },
  submitBtn: {
    marginTop: 16,
  },
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },
  resendPrompt: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    marginRight: 6,
  },
  resendBtnText: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  changePhoneBtn: {
    marginTop: 24,
    alignSelf: 'center',
    padding: theme.spacing.sm,
  },
  changePhoneText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
});
