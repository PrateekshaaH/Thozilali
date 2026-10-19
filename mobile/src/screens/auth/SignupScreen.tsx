import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Image,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { AuthStackParamList } from '../../navigation/types';
import { theme } from '../../theme';
import { Button } from '../../components/Button';
import { api } from '../../api';
import { useToast } from '../../context/ToastContext';

type Props = NativeStackScreenProps<AuthStackParamList, 'Signup'>;

export const SignupScreen: React.FC<Props> = ({ navigation, route }) => {
  const initialPhone = route.params?.phone_number || '';
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState(initialPhone);
  const [userRole, setUserRole] = useState<'customer' | 'provider'>('customer');
  const [loading, setLoading] = useState(false);
  const { showError, showSuccess } = useToast();

  const handleSignup = async () => {
    const trimmedName = fullName.trim();
    const trimmedPhone = phoneNumber.trim();

    if (!trimmedName) {
      showError('Please enter your full name');
      return;
    }
    if (!trimmedPhone) {
      showError('Please enter a valid phone number');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post<{ message: string; phone_number: string; otp_code?: string }>(
        '/auth/signup',
        {
          full_name: trimmedName,
          phone_number: trimmedPhone,
          user_type: userRole,
        }
      );

      showSuccess('Account created! Verification code sent.');
      navigation.navigate('OTP', {
        phone_number: trimmedPhone,
        dev_otp: response.otp_code,
        full_name: trimmedName,
        user_type: userRole,
      });
    } catch (err: any) {
      showError(err.message || 'Signup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Image
            source={require('../../../assets/brand/png/thozilali-logo-burgundy.png')}
            style={styles.logo}
            resizeMode="contain"
            accessibilityLabel="Thozilali"
          />
          <Text style={styles.title}>Create Your Account</Text>
          <Text style={styles.subtitle}>
            Join Thozhilali to get services done or offer your skills.
          </Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.label}>Full Name</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Ramesh Kumar"
            placeholderTextColor={theme.colors.textMuted}
            value={fullName}
            onChangeText={setFullName}
            autoCapitalize="words"
          />

          <Text style={[styles.label, { marginTop: theme.spacing.md }]}>Phone Number</Text>
          <TextInput
            style={styles.input}
            placeholder="Phone number"
            placeholderTextColor={theme.colors.textMuted}
            keyboardType="phone-pad"
            value={phoneNumber}
            onChangeText={setPhoneNumber}
          />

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

          <Button
            title="Create Account"
            onPress={handleSignup}
            loading={loading}
            size="lg"
            style={styles.submitBtn}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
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
    paddingHorizontal: theme.spacing.xl,
    paddingTop: theme.spacing.xl,
    paddingBottom: theme.spacing.xxl,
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
  input: {
    backgroundColor: theme.colors.inputBg,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md,
    height: 52,
    fontSize: theme.fontSize.md,
    color: theme.colors.textPrimary,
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
  submitBtn: {
    marginTop: 16,
  },
});
