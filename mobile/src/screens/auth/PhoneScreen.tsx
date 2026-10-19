import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
  Image,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../navigation/types';
import { theme } from '../../theme';
import { Button } from '../../components/Button';
import { api, ApiError } from '../../api';
import { useToast } from '../../context/ToastContext';

type Props = NativeStackScreenProps<AuthStackParamList, 'Phone'>;

export const PhoneScreen: React.FC<Props> = ({ navigation }) => {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const { showError, showSuccess } = useToast();

  const handleContinue = async () => {
    const trimmed = phoneNumber.trim();
    if (!trimmed) {
      showError('Please enter a valid phone number');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post<{ message: string; phone_number: string; otp_code?: string }>(
        '/auth/login',
        { phone_number: trimmed }
      );

      showSuccess('OTP code sent successfully!');
      navigation.navigate('OTP', {
        phone_number: trimmed,
        dev_otp: response.otp_code,
      });
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 404) {
        // User not found -> navigate to signup to register
        navigation.navigate('Signup', { phone_number: trimmed });
      } else {
        showError(err.message || 'Failed to request OTP');
      }
    } finally {
      setLoading(false);
    }
  };

  const content = (
    <View style={styles.inner}>
      <View style={styles.header}>
        <Image
          source={require('../../../assets/brand/png/thozilali-logo-burgundy.png')}
          style={styles.logo}
          resizeMode="contain"
          accessibilityLabel="Thozilali"
        />
        <Text style={styles.title}>Enter Phone Number</Text>
        <Text style={styles.subtitle}>
          We will send a 6-digit verification code to confirm your number.
        </Text>
      </View>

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
            onChangeText={setPhoneNumber}
            autoFocus={Platform.OS !== 'web'}
            maxLength={15}
            editable={true}
          />
        </View>

        <Button
          title="Send Verification Code"
          onPress={handleContinue}
          loading={loading}
          size="lg"
          style={styles.submitBtn}
        />
      </View>

      <View style={styles.footer}>
        <Text style={styles.termsText}>
          By continuing, you agree to our Terms of Service & Privacy Policy.
        </Text>
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      enabled={Platform.OS !== 'web'}
    >
      {Platform.OS === 'web' ? (
        content
      ) : (
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          {content}
        </TouchableWithoutFeedback>
      )}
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
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    alignItems: 'center',
    width: '100%',
    marginBottom: 32,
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
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: theme.spacing.md,
    lineHeight: 20,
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
  submitBtn: {
    marginTop: 16,
  },
  footer: {
    position: 'absolute',
    bottom: 24,
    left: theme.spacing.xl,
    right: theme.spacing.xl,
    alignItems: 'center',
  },
  termsText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    textAlign: 'center',
  },
});
