import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  SafeAreaView,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ProviderJobsScreenProps } from '../../navigation/types';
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

type Props = ProviderJobsScreenProps;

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

export const ProviderJobsScreen: React.FC<Props> = ({ navigation }) => {
  const [activeTab, setActiveTab] = useState<'active' | 'history'>('active');
  const [bookings, setBookings] = useState<BookingResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const { showSuccess, showError } = useToast();

  const fetchJobs = useCallback(async () => {
    try {
      const data = await api.get<BookingResponse[]>('/bookings/me', { role: 'provider' });
      setBookings(data || []);
    } catch (err: any) {
      showError(err.message || 'Failed to fetch provider jobs');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchJobs();
    setRefreshing(false);
  };

  const handleUpdateStatus = async (bookingId: string, nextStatus: 'in_progress' | 'completed') => {
    setActionLoadingId(bookingId);
    try {
      await api.patch(`/bookings/${bookingId}/status`, { status: nextStatus });
      showSuccess(
        nextStatus === 'in_progress'
          ? 'Job started! Status updated to In Progress.'
          : 'Job marked as Completed! Awaiting client payment.'
      );
      fetchJobs();
    } catch (err: any) {
      showError(err.message || `Failed to update job status to ${nextStatus}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  // Filter jobs based on activeTab
  const activeJobs = bookings.filter(b => {
    const s = (b.status || '').toLowerCase();
    return s === 'accepted' || s === 'in_progress' || s === 'completed';
  });

  const historyJobs = bookings.filter(b => {
    const s = (b.status || '').toLowerCase();
    return s === 'paid' || s === 'cancelled' || s === 'rejected';
  });

  const displayList = activeTab === 'active' ? activeJobs : historyJobs;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Jobs & Assignments</Text>

        {/* Tab Toggle */}
        <View style={styles.tabToggleRow}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setActiveTab('active')}
            style={[styles.tabBtn, activeTab === 'active' && styles.tabBtnActive]}
          >
            <Text style={[styles.tabBtnText, activeTab === 'active' && styles.tabBtnTextActive]}>
              Active Jobs ({activeJobs.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setActiveTab('history')}
            style={[styles.tabBtn, activeTab === 'history' && styles.tabBtnActive]}
          >
            <Text style={[styles.tabBtnText, activeTab === 'history' && styles.tabBtnTextActive]}>
              History ({historyJobs.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <View style={{ padding: theme.spacing.md }}>
          <CardSkeleton />
          <CardSkeleton />
        </View>
      ) : displayList.length === 0 ? (
        <EmptyState
          icon={activeTab === 'active' ? 'briefcase-outline' : 'archive-outline'}
          title={activeTab === 'active' ? 'No active jobs' : 'No job history'}
          description={
            activeTab === 'active'
              ? 'Accept requests in the Requests tab to start work.'
              : 'Completed & paid jobs will be archived here.'
          }
        />
      ) : (
        <FlatList
          data={displayList}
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
            const statusLower = (item.status || '').toLowerCase();
            const isActionLoading = actionLoadingId === item.booking_id;

            return (
              <Card
                onPress={() => navigation.navigate('BookingDetail', { booking_id: item.booking_id })}
                style={styles.card}
              >
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={styles.serviceTitle} numberOfLines={1}>
                      {item.service_title || item.profile_title || 'Service Job'}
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
                    <Text style={styles.descriptionText} numberOfLines={2}>
                      {item.notes || item.description}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.priceRow}>
                  <Text style={styles.priceLabel}>Agreed Price:</Text>
                  <Text style={styles.priceText}>₹{item.agreed_price}</Text>
                </View>

                {/* State Machine Action Button */}
                <View style={styles.actionRow}>
                  {statusLower === 'accepted' && (
                    <Button
                      title="Start Job"
                      variant="primary"
                      size="sm"
                      loading={isActionLoading}
                      onPress={() => handleUpdateStatus(item.booking_id, 'in_progress')}
                      fullWidth={false}
                      style={styles.actionBtn}
                    />
                  )}

                  {statusLower === 'in_progress' && (
                    <Button
                      title="Mark Completed"
                      variant="primary"
                      size="sm"
                      loading={isActionLoading}
                      onPress={() => handleUpdateStatus(item.booking_id, 'completed')}
                      fullWidth={false}
                      style={styles.actionBtn}
                    />
                  )}

                  {statusLower === 'completed' && (
                    <Text style={styles.awaitingPaymentText}>
                      ✓ Completed — Awaiting Client Payment
                    </Text>
                  )}

                  {statusLower === 'paid' && (
                    <Text style={styles.paidBadgeText}>
                      ★ Paid & Finished
                    </Text>
                  )}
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
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
    backgroundColor: theme.colors.card,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  headerTitle: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.xl,
    color: theme.colors.primary,
    marginBottom: theme.spacing.sm,
  },
  tabToggleRow: {
    flexDirection: 'row',
    backgroundColor: theme.colors.inputBg,
    borderRadius: theme.radius.md,
    padding: 3,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: theme.radius.sm,
  },
  tabBtnActive: {
    backgroundColor: theme.colors.primary,
  },
  tabBtnText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  tabBtnTextActive: {
    color: '#FFFFFF',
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
    alignItems: 'center',
  },
  actionBtn: {
    paddingHorizontal: 24,
  },
  awaitingPaymentText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    color: theme.colors.warning,
  },
  paidBadgeText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    color: theme.colors.success,
  },
});
