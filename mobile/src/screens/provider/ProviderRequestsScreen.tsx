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

type Props = ProviderRequestsScreenProps;

interface BookingResponse {
  booking_id: string;
  client_id: string;
  provider_id: string;
  profile_id: string;
  status: string;
  agreed_price: number;
  scheduled_time: string;
  description?: string;
}

export const ProviderRequestsScreen: React.FC<Props> = ({ navigation }) => {
  const [requests, setRequests] = useState<BookingResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const { showSuccess, showError } = useToast();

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
  }, [fetchRequests]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchRequests();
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

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>New Booking Requests</Text>
        <Text style={styles.headerSubtitle}>Respond to incoming service requests from clients</Text>
      </View>

      {loading ? (
        <View style={{ padding: theme.spacing.md }}>
          <CardSkeleton />
          <CardSkeleton />
        </View>
      ) : requests.length === 0 ? (
        <EmptyState
          icon="notifications-outline"
          title="No pending requests"
          description="You will see client booking requests here when clients request your services."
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
                  <View>
                    <Text style={styles.priceText}>Agreed: ₹{item.agreed_price}</Text>
                    <Text style={styles.dateText}>
                      {new Date(item.scheduled_time).toLocaleString(undefined, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </Text>
                  </View>
                  <StatusBadge status={item.status} />
                </View>

                {item.description ? (
                  <Text style={styles.descriptionText} numberOfLines={3}>
                    {item.description}
                  </Text>
                ) : null}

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
  priceText: {
    fontSize: theme.fontSize.lg,
    fontWeight: '800',
    color: theme.colors.primary,
  },
  dateText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    marginTop: 2,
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
});
