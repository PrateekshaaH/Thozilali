import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { CustomerStackParamList } from '../../navigation/types';
import { theme } from '../../theme';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { api } from '../../api';
import { useToast } from '../../context/ToastContext';

type Props = NativeStackScreenProps<CustomerStackParamList, 'BookingForm'>;

export const BookingFormScreen: React.FC<Props> = ({ navigation, route }) => {
  const { provider_id, profile_id, provider_name, title, rate } = route.params;

  // Default scheduled time to tomorrow at 10:00 AM
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(10, 0, 0, 0);

  const [dateStr, setDateStr] = useState(tomorrow.toISOString().split('T')[0]); // YYYY-MM-DD
  const [timeStr, setTimeStr] = useState('10:00'); // HH:MM
  const [agreedPrice, setAgreedPrice] = useState(String(rate || 500));
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  const { showSuccess, showError } = useToast();

  const handleCreateBooking = async () => {
    const priceNum = parseFloat(agreedPrice);
    if (isNaN(priceNum) || priceNum <= 0) {
      showError('Please enter a valid agreed price');
      return;
    }

    if (!address.trim()) {
      showError('Please enter your service address / location details');
      return;
    }

    // Parse date and time into ISO string
    let scheduledDateTime: string;
    try {
      const combinedIso = `${dateStr}T${timeStr}:00.000Z`;
      const parsedDate = new Date(combinedIso);
      if (isNaN(parsedDate.getTime())) {
        throw new Error('Invalid date/time');
      }
      scheduledDateTime = parsedDate.toISOString();
    } catch {
      showError('Invalid date or time format. Use YYYY-MM-DD and HH:MM');
      return;
    }

    if (!provider_id) {
      showError('Provider ID is missing. Please select the provider again.');
      return;
    }
    if (!profile_id) {
      showError('Service Profile ID is missing. Please select the provider again.');
      return;
    }

    const description = `Address: ${address.trim()}\nNotes: ${notes.trim()}`;

    setLoading(true);
    try {
      await api.post('/bookings', {
        provider_id,
        profile_id,
        agreed_price: priceNum,
        scheduled_time: scheduledDateTime,
        description,
        address: address.trim(),
        notes: notes.trim(),
      });

      showSuccess('Booking request sent successfully!');
      // Navigate to Bookings tab
      navigation.navigate('CustomerTabs');
    } catch (err: any) {
      showError(err.message || 'Failed to submit booking request');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>New Booking Request</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Provider Summary Card */}
        <Card style={styles.providerCard}>
          <View style={styles.providerRow}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>{(provider_name || 'P').charAt(0).toUpperCase()}</Text>
            </View>
            <View style={styles.providerDetails}>
              <Text style={styles.providerName}>{provider_name}</Text>
              <Text style={styles.providerTitle}>{title}</Text>
            </View>
          </View>
        </Card>

        <View style={styles.formSection}>
          <Text style={styles.formTitle}>Schedule & Details</Text>

          {/* Date & Time Row */}
          <View style={styles.row}>
            <View style={[styles.field, { flex: 1, marginRight: 8 }]}>
              <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
              <View style={styles.inputWrapper}>
                <Ionicons name="calendar-outline" size={18} color={theme.colors.primary} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  value={dateStr}
                  onChangeText={setDateStr}
                  placeholder="2026-10-09"
                  placeholderTextColor={theme.colors.textMuted}
                />
              </View>
            </View>

            <View style={[styles.field, { flex: 1, marginLeft: 8 }]}>
              <Text style={styles.label}>Time (HH:MM 24h)</Text>
              <View style={styles.inputWrapper}>
                <Ionicons name="time-outline" size={18} color={theme.colors.primary} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  value={timeStr}
                  onChangeText={setTimeStr}
                  placeholder="10:00"
                  placeholderTextColor={theme.colors.textMuted}
                />
              </View>
            </View>
          </View>

          {/* Agreed Price */}
          <View style={styles.field}>
            <Text style={styles.label}>Agreed Service Price (₹)</Text>
            <View style={styles.inputWrapper}>
              <Text style={styles.currencyPrefix}>₹</Text>
              <TextInput
                style={styles.input}
                value={agreedPrice}
                onChangeText={setAgreedPrice}
                keyboardType="numeric"
                placeholder="500"
                placeholderTextColor={theme.colors.textMuted}
              />
            </View>
          </View>

          {/* Service Address */}
          <View style={styles.field}>
            <Text style={styles.label}>Service Address / Location *</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={address}
              onChangeText={setAddress}
              placeholder="e.g. Flat 302, Green Acres Apt, Anna Nagar, Chennai"
              placeholderTextColor={theme.colors.textMuted}
              multiline
              numberOfLines={3}
            />
          </View>

          {/* Additional Notes */}
          <View style={styles.field}>
            <Text style={styles.label}>Task Notes & Instructions (Optional)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Describe what needs to be fixed or installed..."
              placeholderTextColor={theme.colors.textMuted}
              multiline
              numberOfLines={3}
            />
          </View>
        </View>

        <Button
          title="Confirm & Submit Booking"
          onPress={handleCreateBooking}
          loading={loading}
          size="lg"
          style={styles.submitBtn}
        />
      </ScrollView>
    </KeyboardAvoidingView>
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
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.card,
  },
  backBtn: {
    padding: 6,
    marginRight: 8,
  },
  headerTitle: {
    flex: 1,
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.lg,
    color: theme.colors.primary,
  },
  scrollContent: {
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
  },
  providerCard: {
    marginBottom: theme.spacing.lg,
  },
  providerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: theme.spacing.md,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  providerDetails: {
    flex: 1,
  },
  providerName: {
    fontSize: theme.fontSize.md,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  providerTitle: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  formSection: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    marginBottom: theme.spacing.lg,
    ...theme.shadows.sm,
  },
  formTitle: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.md,
    color: theme.colors.primary,
    marginBottom: theme.spacing.md,
  },
  row: {
    flexDirection: 'row',
  },
  field: {
    marginBottom: theme.spacing.md,
  },
  label: {
    fontSize: theme.fontSize.xs,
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
    paddingHorizontal: theme.spacing.sm,
    height: 48,
  },
  inputIcon: {
    marginRight: 6,
  },
  currencyPrefix: {
    fontSize: theme.fontSize.md,
    fontWeight: '700',
    color: theme.colors.primary,
    marginRight: 6,
  },
  input: {
    flex: 1,
    fontSize: theme.fontSize.sm,
    color: theme.colors.textPrimary,
  },
  textArea: {
    backgroundColor: theme.colors.inputBg,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.sm,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  submitBtn: {
    marginTop: theme.spacing.sm,
  },
});
