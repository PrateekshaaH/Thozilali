import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  SafeAreaView,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ProviderRequestsScreenProps } from '../../navigation/types';
import { theme } from '../../theme';
import { Card } from '../../components/Card';
import { StatusBadge } from '../../components/StatusBadge';
import { Button } from '../../components/Button';
import { CardSkeleton } from '../../components/Skeleton';
import { EmptyState } from '../../components/EmptyState';
import { api } from '../../api';
import { useToast } from '../../context/ToastContext';
import { getCategoryIcon } from '../../utils/categoryIcons';
import { Ionicons } from '@expo/vector-icons';

type Props = ProviderRequestsScreenProps;

interface BookingResponse {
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

export const ProviderRequestsScreen: React.FC<Props> = ({ navigation }) => {
  const [requests, setRequests] = useState<BookingResponse[]>([]);
  const [profiles, setProfiles] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const { showSuccess, showError } = useToast();

  const fetchProfiles = useCallback(async () => {
    try {
      const data = await api.get<any[]>('/providers/me/profiles');
      setProfiles(data || []);
    } catch (err: any) {
      setProfiles([]);
    }
  }, []);

  const fetchRequests = useCallback(async () => {
    try {
      const data = await api.get<BookingResponse[]>('/bookings/me', { role: 'provider' });
      // Filter for status == 'pending'
      const pending = (data || []).filter(
        b => (b.status || '').toLowerCase() === 'pending'
      );
      setRequests(pending);
    } catch (err: any) {
      showError(err.message || 'Failed to fetch pending requests');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
    fetchProfiles();
  }, [fetchRequests, fetchProfiles]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      fetchRequests();
      fetchProfiles();
    });
    return unsubscribe;
  }, [navigation, fetchRequests, fetchProfiles]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchRequests(), fetchProfiles()]);
    setRefreshing(false);
  };

  const handleUpdateStatus = async (bookingId: string, targetStatus: 'accepted' | 'rejected') => {
    setActionLoadingId(bookingId);
    try {
      await api.patch(`/bookings/${bookingId}/status`, { status: targetStatus });
      showSuccess(
        targetStatus === 'accepted'
          ? 'Booking accepted! Check your Jobs tab.'
          : 'Booking request rejected.'
      );
      fetchRequests();
    } catch (err: any) {
      showError(err.message || `Failed to ${targetStatus} booking`);
    } finally {
      setActionLoadingId(null);
    }
  };

  const hasNoProfiles = !loading && profiles !== null && profiles.length === 0;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>New Booking Requests</Text>
        <Text style={styles.headerSubtitle}>Respond to incoming service requests from clients</Text>
      </View>

      {/* Onboarding Banner for Providers without a Profile */}
      {hasNoProfiles && (
        <View style={styles.bannerContainer}>
          <Card style={styles.onboardingBanner}>
            <View style={styles.onboardingHeaderRow}>
              <View style={styles.onboardingIconCircle}>
                <Ionicons name="construct-outline" size={20} color={theme.colors.primary} />
              </View>
              <View style={styles.onboardingTextWrapper}>
                <Text style={styles.onboardingTitle}>Complete your service profile</Text>
                <Text style={styles.onboardingSubtitle}>
                  Complete your service profile to start receiving requests.
                </Text>
              </View>
            </View>
            <Button
              title="Create Profile"
              size="sm"
              onPress={() => navigation.navigate('CreateEditProfile', {})}
              style={styles.onboardingBtn}
            />
          </Card>
        </View>
      )}

      {loading ? (
        <View style={{ padding: theme.spacing.md }}>
          <CardSkeleton />
          <CardSkeleton />
        </View>
      ) : requests.length === 0 ? (
        <EmptyState
          icon="notifications-outline"
          title="No pending requests"
          description={
            hasNoProfiles
              ? "Complete your service profile to start receiving booking requests from clients."
              : "You will see client booking requests here when clients request your services."
          }
          actionTitle={hasNoProfiles ? "Create Profile" : undefined}
          onAction={hasNoProfiles ? () => navigation.navigate('CreateEditProfile', {}) : undefined}
        />
      ) : (
        <FlatList
          data={requests}
          keyExtractor={item => item.booking_id}
          contentContainerStyle={{ padding: theme.spacing.md }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.colors.primary}
              colors={[theme.colors.primary]}
            />
          }
          renderItem={({ item }) => {
            const isActionLoading = actionLoadingId === item.booking_id;

            return (
              <Card
                onPress={() => navigation.navigate('BookingDetail', { booking_id: item.booking_id })}
                style={styles.card}
              >
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={styles.serviceTitle} numberOfLines={1}>
                      {item.service_title || item.profile_title || 'Service Request'}
                    </Text>
                    {item.category_name ? (
                      <View style={styles.categoryBadge}>
                        <Ionicons
                          name={getCategoryIcon(item.category_name)}
                          size={12}
                          color={theme.colors.primary}
                          style={{ marginRight: 4 }}
                        />
                        <Text style={styles.categoryBadgeText}>{item.category_name}</Text>
                      </View>
                    ) : null}
                  </View>
                  <StatusBadge status={item.status} />
                </View>

                {/* Customer Name */}
                <View style={styles.infoRow}>
                  <Ionicons name="person-outline" size={14} color={theme.colors.textSecondary} style={styles.infoIcon} />
                  <Text style={styles.customerNameText}>
                    Client: {item.customer_name || item.client_name || 'Customer'}
                  </Text>
                </View>

                {/* Scheduled Date & Time */}
                <View style={styles.infoRow}>
                  <Ionicons name="calendar-outline" size={14} color={theme.colors.textSecondary} style={styles.infoIcon} />
                  <Text style={styles.dateText}>
                    {new Date(item.scheduled_time).toLocaleString(undefined, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </Text>
                </View>

                {/* Service Address */}
                {item.address ? (
                  <View style={styles.infoRow}>
                    <Ionicons name="location-outline" size={14} color={theme.colors.textSecondary} style={styles.infoIcon} />
                    <Text style={styles.addressText} numberOfLines={2}>
                      {item.address}
                    </Text>
                  </View>
                ) : null}

                {/* Task Notes */}
                {(item.notes || item.description) ? (
                  <View style={styles.notesBox}>
                    <Text style={styles.notesLabel}>Task Notes:</Text>
                    <Text style={styles.descriptionText} numberOfLines={3}>
                      {item.notes || item.description}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.priceRow}>
                  <Text style={styles.priceLabel}>Proposed Price:</Text>
                  <Text style={styles.priceText}>₹{item.agreed_price}</Text>
                </View>

                <View style={styles.actionRow}>
                  <Button
                    title="Reject"
                    variant="outline"
                    size="sm"
                    loading={isActionLoading}
                    onPress={() => handleUpdateStatus(item.booking_id, 'rejected')}
                    style={[styles.btn, { marginRight: 8 }]}
                    fullWidth={false}
                  />

                  <Button
                    title="Accept Request"
                    variant="primary"
                    size="sm"
                    loading={isActionLoading}
                    onPress={() => handleUpdateStatus(item.booking_id, 'accepted')}
                    style={styles.btn}
                    fullWidth={false}
                  />
                </View>
              </Card>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    backgroundColor: theme.colors.card,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  headerTitle: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.xl,
    color: theme.colors.primary,
  },
  headerSubtitle: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  card: {
    marginBottom: theme.spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.xs,
  },
  serviceTitle: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.md,
    color: theme.colors.textPrimary,
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primaryMuted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: theme.radius.sm,
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  categoryBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  infoIcon: {
    marginRight: 6,
  },
  customerNameText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  dateText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
  },
  addressText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    flex: 1,
  },
  notesBox: {
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.xs,
    borderRadius: theme.radius.sm,
    marginTop: theme.spacing.xs,
  },
  notesLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textMuted,
    marginBottom: 2,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: theme.spacing.xs,
  },
  priceLabel: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    marginRight: 4,
  },
  priceText: {
    fontSize: theme.fontSize.md,
    fontWeight: '800',
    color: theme.colors.primary,
  },
  descriptionText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    marginVertical: theme.spacing.xs,
    lineHeight: 18,
  },
  actionRow: {
    marginTop: theme.spacing.sm,
    paddingTop: theme.spacing.xs,
    borderTopWidth: 1,
    borderTopColor: theme.colors.cardBorder,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  btn: {
    paddingHorizontal: 20,
  },
  bannerContainer: {
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.md,
  },
  onboardingBanner: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.md,
    borderWidth: 1.5,
    borderColor: theme.colors.primary,
    ...theme.shadows.sm,
  },
  onboardingHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  onboardingIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  onboardingTextWrapper: {
    flex: 1,
  },
  onboardingTitle: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.sm,
    color: theme.colors.primary,
    marginBottom: 2,
  },
  onboardingSubtitle: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    lineHeight: 18,
  },
  onboardingBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
  },
});
