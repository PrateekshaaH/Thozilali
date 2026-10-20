import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Platform,
  Modal,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { CustomerStackParamList, ProviderStackParamList } from '../../navigation/types';
import { theme } from '../../theme';
import { Card } from '../../components/Card';
import { StatusBadge } from '../../components/StatusBadge';
import { Skeleton } from '../../components/Skeleton';
import { Button } from '../../components/Button';
import { api } from '../../api';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../auth/AuthContext';
import { getCategoryIcon } from '../../utils/categoryIcons';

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
  provider_name?: string;
  customer_name?: string;
  client_name?: string;
  category_name?: string;
  profile_title?: string;
  service_title?: string;
  notes?: string;
  address?: string;
}

export const BookingDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const { booking_id } = route.params;
  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [callsEnabled, setCallsEnabled] = useState(false);
  const [calling, setCalling] = useState(false);
  const [callCooldown, setCallCooldown] = useState(0);
  const [showCallModal, setShowCallModal] = useState(false);
  const [callNotice, setCallNotice] = useState<string | null>(null);

  const { showError, showSuccess } = useToast();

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

  useEffect(() => {
    // Check if calls are enabled on the backend
    api.get<{ enabled: boolean }>('/calls/config')
      .then((res) => setCallsEnabled(!!res.enabled))
      .catch(() => setCallsEnabled(false));
  }, []);

  useEffect(() => {
    if (callCooldown <= 0) return;
    const timer = setInterval(() => {
      setCallCooldown((c) => c - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [callCooldown]);

  const { user } = useAuth();
  const isProvider = user?.user_type === 'provider' || (booking ? user?.user_id === booking.provider_id : false);
  const personRoleLabel = isProvider ? 'Customer Name' : 'Service Provider';
  const personName = isProvider
    ? (booking?.customer_name || booking?.client_name || 'Customer')
    : (booking?.provider_name || 'Service Provider');

  const isActiveBooking = booking ? (booking.status === 'accepted' || booking.status === 'in_progress') : false;
  const showCallButton = callsEnabled && isActiveBooking;
  const callButtonLabel = isProvider ? 'Call Customer' : 'Call Provider';

  const handleStartCall = async () => {
    if (!booking) return;
    setShowCallModal(false);
    setCalling(true);
    setCallNotice(null);

    try {
      const res = await api.post<{ call_id: string; status: string; message: string }>(
        '/calls/start',
        { booking_id: booking.booking_id }
      );

      const noticeMsg = res.message || 'Calling your phone now. Pick up to be connected.';
      setCallNotice(noticeMsg);
      showSuccess(noticeMsg);
      setCallCooldown(30);
    } catch (err: any) {
      const msg = err?.message || '';
      if (
        msg.includes("isn't verified") ||
        msg.toLowerCase().includes('unverified') ||
        err?.data?.code === 21608
      ) {
        showError("This number isn't verified for calling yet. Please contact support.");
      } else if (err?.status === 400 || err?.status === 403) {
        showError(err.message || 'Calling is not allowed for this booking.');
      } else if (err?.status === 429) {
        showError('Too many call attempts. Please try again later.');
      } else if (err?.status === 503) {
        showError(err.message || 'Calling is currently unavailable.');
      } else {
        showError(err.message || 'Failed to initiate call.');
      }
    } finally {
      setCalling(false);
    }
  };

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
          {/* Service Title and Category */}
          <Text style={styles.serviceTitle}>
            {booking.service_title || booking.profile_title || 'Service Booking'}
          </Text>

          {booking.category_name ? (
            <View style={styles.categoryBadge}>
              <Ionicons
                name={getCategoryIcon(booking.category_name)}
                size={13}
                color={theme.colors.primary}
                style={{ marginRight: 6 }}
              />
              <Text style={styles.categoryBadgeText}>{booking.category_name}</Text>
            </View>
          ) : null}

          {/* Status Row with Price */}
          <View style={styles.statusRow}>
            <StatusBadge status={booking.status} />
            <Text style={styles.priceTag}>₹{booking.agreed_price}</Text>
          </View>

          {/* Call Button for Active Bookings */}
          {showCallButton && (
            <View style={styles.callSection}>
              <Button
                title={
                  calling
                    ? 'Connecting call...'
                    : callCooldown > 0
                    ? `Call again (${callCooldown}s)`
                    : callButtonLabel
                }
                variant="outline"
                icon={<Ionicons name="call-outline" size={18} color={theme.colors.primary} style={{ marginRight: 8 }} />}
                loading={calling}
                disabled={calling || callCooldown > 0}
                onPress={() => setShowCallModal(true)}
                style={styles.callButton}
              />
              {callNotice && (
                <View style={styles.callNoticeBox}>
                  <Ionicons name="information-circle-outline" size={16} color={theme.colors.primary} style={{ marginRight: 6 }} />
                  <Text style={styles.callNoticeText}>{callNotice}</Text>
                </View>
              )}
            </View>
          )}

          <View style={styles.divider} />

          {/* Customer / Provider Name */}
          <View style={styles.infoGroup}>
            <Ionicons name="person-circle-outline" size={22} color={theme.colors.primary} style={styles.infoIcon} />
            <View>
              <Text style={styles.infoLabel}>{personRoleLabel}</Text>
              <Text style={styles.infoValue}>{personName}</Text>
            </View>
          </View>

          {/* Scheduled Date/Time */}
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

          {/* Service Address */}
          <View style={styles.infoGroup}>
            <Ionicons name="location-outline" size={20} color={theme.colors.primary} style={styles.infoIcon} />
            <View style={{ flex: 1 }}>
              <Text style={styles.infoLabel}>Service Address</Text>
              <Text style={styles.infoValue}>
                {booking.address || 'Address not specified'}
              </Text>
            </View>
          </View>

          {/* Task Notes */}
          <View style={styles.infoGroup}>
            <Ionicons name="document-text-outline" size={20} color={theme.colors.primary} style={styles.infoIcon} />
            <View style={{ flex: 1 }}>
              <Text style={styles.infoLabel}>Task Notes & Instructions</Text>
              <Text style={styles.infoValue}>
                {booking.notes || booking.description || 'No additional instructions provided.'}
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
            <Ionicons name="key-outline" size={20} color={theme.colors.primary} style={styles.infoIcon} />
            <View>
              <Text style={styles.infoLabel}>Booking ID</Text>
              <Text style={styles.idValue}>{booking.booking_id}</Text>
            </View>
          </View>
        </Card>
      </ScrollView>

      {/* Confirmation Modal */}
      <Modal
        visible={showCallModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCallModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.modalIconCircle}>
                <Ionicons name="call" size={24} color={theme.colors.primary} />
              </View>
              <Text style={styles.modalTitle}>Connect via Private Call</Text>
            </View>

            <Text style={styles.modalBody}>
              We'll call your phone first, then connect you to{' '}
              <Text style={styles.boldText}>{personName}</Text>. Your number stays private.
            </Text>

            <View style={styles.modalButtonRow}>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setShowCallModal(false)}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleStartCall}
                style={styles.modalConfirmBtn}
              >
                <Text style={styles.modalConfirmText}>Call Me</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  serviceTitle: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.lg,
    color: theme.colors.textPrimary,
    marginBottom: 6,
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primaryMuted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.sm,
    alignSelf: 'flex-start',
    marginBottom: theme.spacing.md,
  },
  categoryBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  priceTag: {
    fontSize: 24,
    fontWeight: '800',
    color: theme.colors.primary,
  },
  callSection: {
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.xs,
  },
  callButton: {
    borderColor: theme.colors.primary,
  },
  callNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primaryMuted,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 8,
  },
  callNoticeText: {
    fontSize: 12,
    color: theme.colors.primary,
    fontWeight: '600',
    flex: 1,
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
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.lg,
  },
  modalContent: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.xl,
    width: '100%',
    maxWidth: 380,
    borderWidth: 1,
    borderColor: theme.colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  modalHeader: {
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  modalIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.primaryMuted,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  modalTitle: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.lg,
    color: theme.colors.primary,
    textAlign: 'center',
  },
  modalBody: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: theme.spacing.xl,
  },
  boldText: {
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  modalButtonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
    color: theme.colors.textSecondary,
  },
  modalConfirmBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
  },
  modalConfirmText: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
