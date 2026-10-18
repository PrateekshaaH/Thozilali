import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  SafeAreaView,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { CustomerBookingsScreenProps } from '../../navigation/types';
import { theme } from '../../theme';
import { Card } from '../../components/Card';
import { StatusBadge } from '../../components/StatusBadge';
import { StarRating } from '../../components/StarRating';
import { Button } from '../../components/Button';
import { CardSkeleton } from '../../components/Skeleton';
import { EmptyState } from '../../components/EmptyState';
import { api } from '../../api';
import { useToast } from '../../context/ToastContext';
import { getCategoryIcon } from '../../utils/categoryIcons';

type Props = CustomerBookingsScreenProps;

export interface BookingResponse {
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

export const CustomerBookingsScreen: React.FC<Props> = ({ navigation }) => {
  const [bookings, setBookings] = useState<BookingResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // Review Modal state
  const [selectedBookingForReview, setSelectedBookingForReview] = useState<BookingResponse | null>(null);
  const [ratingStars, setRatingStars] = useState(5);
  const [commentText, setCommentText] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const { showSuccess, showError } = useToast();

  const fetchBookings = useCallback(async () => {
    try {
      const data = await api.get<BookingResponse[]>('/bookings/me', { role: 'client' });
      setBookings(data || []);
    } catch (err: any) {
      showError(err.message || 'Failed to fetch bookings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchBookings();
    setRefreshing(false);
  };

  const handleCancelBooking = async (bookingId: string) => {
    setActionLoadingId(bookingId);
    try {
      await api.patch(`/bookings/${bookingId}/status`, { status: 'cancelled' });
      showSuccess('Booking cancelled');
      fetchBookings();
    } catch (err: any) {
      showError(err.message || 'Failed to cancel booking');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleMarkPaid = async (bookingId: string) => {
    setActionLoadingId(bookingId);
    try {
      await api.patch(`/bookings/${bookingId}/status`, { status: 'paid' });
      showSuccess('Payment recorded! You can now leave a review.');
      fetchBookings();
    } catch (err: any) {
      showError(err.message || 'Failed to record payment');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleSubmitReview = async () => {
    if (!selectedBookingForReview) return;
    setSubmittingReview(true);
    try {
      await api.post(`/bookings/${selectedBookingForReview.booking_id}/review`, {
        rating_stars: ratingStars,
        comment_text: commentText.trim() || undefined,
      });
      showSuccess('Review submitted! Thank you for your feedback.');
      setSelectedBookingForReview(null);
      setCommentText('');
      setRatingStars(5);
      fetchBookings();
    } catch (err: any) {
      showError(err.message || 'Failed to submit review');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Bookings</Text>
      </View>

      {loading ? (
        <View style={{ padding: theme.spacing.md }}>
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </View>
      ) : bookings.length === 0 ? (
        <EmptyState
          icon="calendar-outline"
          title="No bookings yet"
          description="Browse categories and book trusted local professionals for your needs."
        />
      ) : (
        <FlatList
          data={bookings}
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
                style={styles.bookingCard}
              >
                <View style={styles.bookingHeader}>
                  <View style={styles.bookingTitleWrapper}>
                    <Text style={styles.serviceTitle} numberOfLines={1}>
                      {item.service_title || item.profile_title || 'Service Booking'}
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

                {/* Provider Name */}
                <View style={styles.infoRow}>
                  <Ionicons name="person-outline" size={14} color={theme.colors.textSecondary} style={styles.infoIcon} />
                  <Text style={styles.providerNameText}>
                    {item.provider_name || 'Service Provider'}
                  </Text>
                </View>

                {/* Scheduled Date & Time */}
                <View style={styles.infoRow}>
                  <Ionicons name="calendar-outline" size={14} color={theme.colors.textSecondary} style={styles.infoIcon} />
                  <Text style={styles.bookingDate}>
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

                {/* Task Notes / Description */}
                {(item.notes || item.description) ? (
                  <View style={styles.notesBox}>
                    <Text style={styles.notesLabel}>Task Notes:</Text>
                    <Text style={styles.descriptionText} numberOfLines={2}>
                      {item.notes || item.description}
                    </Text>
                  </View>
                ) : null}

                {/* Price and Actions footer */}
                <View style={styles.footerRow}>
                  <View>
                    <Text style={styles.priceLabel}>Agreed Price</Text>
                    <Text style={styles.bookingPrice}>₹{item.agreed_price}</Text>
                  </View>

                  <View style={styles.actionRow}>
                    {statusLower === 'pending' && (
                      <Button
                        title="Cancel Booking"
                        variant="outline"
                        size="sm"
                        loading={isActionLoading}
                        onPress={() => handleCancelBooking(item.booking_id)}
                        style={styles.actionBtn}
                      />
                    )}

                    {statusLower === 'completed' && (
                      <Button
                        title="Pay Now"
                        variant="primary"
                        size="sm"
                        loading={isActionLoading}
                        onPress={() => handleMarkPaid(item.booking_id)}
                        style={styles.actionBtn}
                      />
                    )}

                    {statusLower === 'paid' && (
                      <Button
                        title="Leave a Review"
                        variant="secondary"
                        size="sm"
                        icon={
                          <Ionicons
                            name="star"
                            size={14}
                            color={theme.colors.star}
                            style={{ marginRight: 6 }}
                          />
                        }
                        onPress={() => setSelectedBookingForReview(item)}
                        style={styles.actionBtn}
                      />
                    )}
                  </View>
                </View>
              </Card>
            );
          }}
        />
      )}

      {/* Review Modal */}
      <Modal
        visible={!!selectedBookingForReview}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedBookingForReview(null)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Rate Your Experience</Text>
              <TouchableOpacity onPress={() => setSelectedBookingForReview(null)}>
                <Ionicons name="close" size={24} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubtitle}>
              How was the service provided? Rate from 1 to 5 stars.
            </Text>

            <View style={styles.ratingPickerWrapper}>
              <StarRating
                rating={ratingStars}
                size={36}
                interactive
                onRatingChange={setRatingStars}
              />
              <Text style={styles.ratingLabel}>{ratingStars} of 5 Stars</Text>
            </View>

            <Text style={styles.inputLabel}>Comments & Feedback (Optional)</Text>
            <TextInput
              style={styles.reviewTextInput}
              placeholder="Share details about the quality of work, punctuality, etc."
              placeholderTextColor={theme.colors.textMuted}
              value={commentText}
              onChangeText={setCommentText}
              multiline
              numberOfLines={4}
            />

            <Button
              title="Submit Review"
              onPress={handleSubmitReview}
              loading={submittingReview}
              size="lg"
              style={{ marginTop: theme.spacing.md }}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Floating Help Button */}
      <TouchableOpacity
        style={styles.floatingHelpBtn}
        onPress={() => navigation.navigate('Help')}
        activeOpacity={0.85}
        accessibilityLabel="Help and Support"
      >
        <Ionicons name="help" size={24} color="#FFFCEF" />
      </TouchableOpacity>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  floatingHelpBtn: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...theme.shadows.lg,
    zIndex: 999,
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
  bookingCard: {
    marginBottom: theme.spacing.md,
  },
  bookingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.xs,
  },
  bookingTitleWrapper: {
    flex: 1,
    marginRight: 8,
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
  providerNameText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  bookingDate: {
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
  descriptionText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    lineHeight: 18,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: theme.spacing.sm,
    paddingTop: theme.spacing.xs,
    borderTopWidth: 1,
    borderTopColor: theme.colors.cardBorder,
  },
  priceLabel: {
    fontSize: 10,
    color: theme.colors.textMuted,
  },
  bookingPrice: {
    fontSize: theme.fontSize.md,
    fontWeight: '800',
    color: theme.colors.primary,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  actionBtn: {
    alignSelf: 'flex-end',
  },

  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: theme.colors.card,
    borderTopLeftRadius: theme.radius.xl,
    borderTopRightRadius: theme.radius.xl,
    padding: theme.spacing.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.xs,
  },
  modalTitle: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.lg,
    color: theme.colors.primary,
  },
  modalSubtitle: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing.md,
  },
  ratingPickerWrapper: {
    alignItems: 'center',
    marginVertical: theme.spacing.md,
  },
  ratingLabel: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.primary,
    marginTop: 8,
  },
  inputLabel: {
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.xs,
  },
  reviewTextInput: {
    backgroundColor: theme.colors.inputBg,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.sm,
    minHeight: 90,
    textAlignVertical: 'top',
    fontSize: theme.fontSize.sm,
    color: theme.colors.textPrimary,
  },
});
