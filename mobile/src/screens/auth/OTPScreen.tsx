import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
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
  const { phone_number, dev_otp, full_name } = route.params;
  const [otpCode, setOtpCode] = useState(dev_otp || '');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [currentDevOtp, setCurrentDevOtp] = useState<string | undefined>(dev_otp);

  const { login } = useAuth();
  const { showError, showSuccess } = useToast();

  useEffect(() => {
    if (dev_otp) {
      setOtpCode(dev_otp);
    }
  }, [dev_otp]);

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
      }>('/auth/verify-otp', {
        phone_number,
        otp_code: trimmedOtp,
      });

      showSuccess('Verification successful!');
      await login(
        response.access_token,
        response.user_id,
        response.user_type,
        phone_number,
        full_name
      );
    } catch (err: any) {
      showError(err.message || 'Invalid or expired OTP code');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setResending(true);
    try {
      const res = await api.post<{ message: string; phone_number: string; otp_code?: string }>(
        '/auth/login',
        { phone_number }
      );
      if (res.otp_code) {
        setCurrentDevOtp(res.otp_code);
        setOtpCode(res.otp_code);
      }
      showSuccess('New OTP code sent!');
    } catch (err: any) {
      showError(err.message || 'Failed to resend OTP');
    } finally {
      setResending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      enabled={Platform.OS !== 'web'}
    >
      <View style={styles.inner}>
        <View style={styles.header}>
          <Image
            source={require('../../../assets/brand/png/thozilali-logo-burgundy.png')}
            style={styles.logo}
            resizeMode="contain"
            accessibilityLabel="Thozilali"
          />
          <Text style={styles.title}>Verify OTP</Text>
          <Text style={styles.subtitle}>
            Enter the 6-digit code sent to <Text style={styles.phoneHighlight}>+91 {phone_number}</Text>
          </Text>

          {currentDevOtp ? (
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
        </View>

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
            <TouchableOpacity onPress={handleResendOtp} disabled={resending}>
              <Text style={styles.resendBtnText}>{resending ? 'Sending...' : 'Resend OTP'}</Text>
            </TouchableOpacity>
          </View>
        </View>

        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.changePhoneBtn}>
          <Text style={styles.changePhoneText}>← Change Phone Number</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  inner: {
    flex: 1,
    paddingHorizontal: theme.spacing.xl,
    justifyContent: 'space-between',
    paddingTop: theme.spacing.xxl,
    paddingBottom: theme.spacing.xl,
  },
  header: {
    alignItems: 'center',
    marginTop: 10,
  },
  logo: {
    width: 180,
    aspectRatio: 3.25,
    marginBottom: 24,
  },
  title: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.fontSize.xxl,
    color: theme.colors.primary,
    marginTop: 0,
    marginBottom: theme.spacing.xs,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: theme.spacing.md,
    lineHeight: 20,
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
    marginTop: theme.spacing.lg,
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
    marginVertical: theme.spacing.lg,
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
    marginTop: theme.spacing.lg,
  },
  resendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: theme.spacing.md,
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
    alignSelf: 'center',
    padding: theme.spacing.sm,
  },
  changePhoneText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
});
