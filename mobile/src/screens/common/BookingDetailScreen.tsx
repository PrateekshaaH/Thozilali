import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Platform,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { CustomerStackParamList, ProviderStackParamList } from '../../navigation/types';
import { theme } from '../../theme';
import { Card } from '../../components/Card';
import { StatusBadge } from '../../components/StatusBadge';
import { Skeleton } from '../../components/Skeleton';
import { api } from '../../api';
import { useToast } from '../../context/ToastContext';

type Props = any;

interface BookingDetail {
  booking_id: string;
  client_id: string;
  provider_id: string;
  profile_id: string;
  status: string;
  agreed_price: number;
  scheduled_time: string;
  completed_at?: string;
  description?: string;
}

export const BookingDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const { booking_id } = route.params;
  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const { showError } = useToast();

  useEffect(() => {
    const fetchDetail = async () => {
      try {
        const data = await api.get<BookingDetail>(`/bookings/${booking_id}`);
        setBooking(data);
      } catch (err: any) {
        showError(err.message || 'Failed to load booking detail');
      } finally {
        setLoading(false);
      }
    };

    fetchDetail();
  }, [booking_id]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={theme.colors.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Booking Details</Text>
        </View>
        <View style={{ padding: theme.spacing.lg }}>
          <Skeleton width="100%" height={140} borderRadius={theme.radius.lg} style={{ marginBottom: 16 }} />
          <Skeleton width="80%" height={24} style={{ marginBottom: 12 }} />
          <Skeleton width="50%" height={18} />
        </View>
      </SafeAreaView>
    );
  }

  if (!booking) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={theme.colors.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Booking Details</Text>
        </View>
        <Text style={styles.errorText}>Booking details unavailable.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Booking Summary</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Card style={styles.summaryCard}>
          <View style={styles.statusRow}>
            <StatusBadge status={booking.status} />
            <Text style={styles.priceTag}>₹{booking.agreed_price}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.infoGroup}>
            <Ionicons name="calendar-outline" size={20} color={theme.colors.primary} style={styles.infoIcon} />
            <View>
              <Text style={styles.infoLabel}>Scheduled Time</Text>
              <Text style={styles.infoValue}>
                {new Date(booking.scheduled_time).toLocaleString(undefined, {
                  dateStyle: 'full',
                  timeStyle: 'short',
                })}
              </Text>
            </View>
          </View>

          {booking.completed_at ? (
            <View style={styles.infoGroup}>
              <Ionicons name="checkmark-circle-outline" size={20} color={theme.colors.success} style={styles.infoIcon} />
              <View>
                <Text style={styles.infoLabel}>Completed At</Text>
                <Text style={styles.infoValue}>
                  {new Date(booking.completed_at).toLocaleString()}
                </Text>
              </View>
            </View>
          ) : null}

          <View style={styles.infoGroup}>
            <Ionicons name="document-text-outline" size={20} color={theme.colors.primary} style={styles.infoIcon} />
            <View style={{ flex: 1 }}>
              <Text style={styles.infoLabel}>Service Notes & Address</Text>
              <Text style={styles.infoValue}>
                {booking.description || 'No additional instructions provided.'}
              </Text>
            </View>
          </View>

          <View style={styles.infoGroup}>
            <Ionicons name="key-outline" size={20} color={theme.colors.primary} style={styles.infoIcon} />
            <View>
              <Text style={styles.infoLabel}>Booking ID</Text>
              <Text style={styles.idValue}>{booking.booking_id}</Text>
            </View>
          </View>
        </Card>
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
  },
  summaryCard: {
    padding: theme.spacing.lg,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  priceTag: {
    fontSize: 24,
    fontWeight: '800',
    color: theme.colors.primary,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.cardBorder,
    marginVertical: theme.spacing.md,
  },
  infoGroup: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.md,
  },
  infoIcon: {
    marginRight: 12,
    marginTop: 2,
  },
  infoLabel: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
  },
  infoValue: {
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    marginTop: 2,
    lineHeight: 20,
  },
  idValue: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginTop: 2,
  },
  errorText: {
    fontSize: theme.fontSize.md,
    color: theme.colors.error,
    textAlign: 'center',
    marginTop: theme.spacing.xl,
  },
});
