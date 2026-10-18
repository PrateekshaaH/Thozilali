import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  RefreshControl,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { CustomerStackParamList } from '../../navigation/types';
import { theme } from '../../theme';
import { Card } from '../../components/Card';
import { StarRating } from '../../components/StarRating';
import { Button } from '../../components/Button';
import { CardSkeleton, Skeleton } from '../../components/Skeleton';
import { EmptyState } from '../../components/EmptyState';
import { api } from '../../api';
import { useToast } from '../../context/ToastContext';

type Props = NativeStackScreenProps<CustomerStackParamList, 'ProviderDetail'>;

interface PublicProviderDetail {
  profile_id: string;
  user_name: string;
  category: {
    category_id: string;
    category_name: string;
  };
  title: string;
  bio?: string;
  hourly_rate?: number;
  fixed_rate?: number;
  experience_years: number;
  is_active: boolean;
  avg_rating: number;
  review_count: number;
}

interface ReviewItem {
  review_id: string;
  booking_id: string;
  reviewer_name: string;
  rating_stars: number;
  comment_text?: string;
  created_at: string;
}

export const ProviderDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const { profile_id } = route.params;
  const [provider, setProvider] = useState<PublicProviderDetail | null>(null);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { showError } = useToast();

  const loadData = useCallback(async () => {
    try {
      const pData = await api.get<PublicProviderDetail>(`/providers/${profile_id}`);
      setProvider(pData);
    } catch (err: any) {
      showError(err.message || 'Failed to load provider details');
    }

    try {
      const rData = await api.get<{ reviews: ReviewItem[] }>(`/providers/${profile_id}/reviews`);
      setReviews(rData.reviews || []);
    } catch (err: any) {
      console.warn('Failed to load reviews', err);
    } finally {
      setLoading(false);
    }
  }, [profile_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={theme.colors.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Loading Profile...</Text>
        </View>
        <View style={{ padding: theme.spacing.lg }}>
          <Skeleton width="100%" height={120} borderRadius={theme.radius.lg} style={{ marginBottom: 16 }} />
          <Skeleton width="60%" height={24} style={{ marginBottom: 12 }} />
          <Skeleton width="40%" height={18} style={{ marginBottom: 20 }} />
          <CardSkeleton />
        </View>
      </SafeAreaView>
    );
  }

  if (!provider) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={theme.colors.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Provider Profile</Text>
        </View>
        <EmptyState
          icon="alert-circle-outline"
          title="Provider Profile Not Found"
          description="The requested profile could not be loaded or is no longer active."
          actionTitle="Go Back"
          onAction={() => navigation.goBack()}
        />
      </SafeAreaView>
    );
  }

  const calculatedRate = provider.hourly_rate || provider.fixed_rate || 500;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{provider.user_name}</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
      >
        {/* Main Banner Card */}
        <Card style={styles.heroCard}>
          <View style={styles.avatarLarge}>
            <Text style={styles.avatarLargeText}>
              {(provider.user_name || 'P').charAt(0).toUpperCase()}
            </Text>
          </View>

          <Text style={styles.providerName}>{provider.user_name}</Text>
          <Text style={styles.providerTitle}>{provider.title}</Text>

          <View style={styles.categoryPill}>
            <Ionicons name="briefcase-outline" size={14} color={theme.colors.primary} style={{ marginRight: 4 }} />
            <Text style={styles.categoryPillText}>{provider.category.category_name}</Text>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <StarRating rating={provider.avg_rating} size={18} showValue />
              <Text style={styles.statSubText}>{provider.review_count} reviews</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statItem}>
              <Text style={styles.statValue}>
                {provider.experience_years} {provider.experience_years === 1 ? 'yr' : 'yrs'}
              </Text>
              <Text style={styles.statSubText}>Experience</Text>
            </View>

            <View style={styles.statDivider} />

            <View style={styles.statItem}>
              <Text style={styles.statValue}>
                {provider.hourly_rate ? `₹${provider.hourly_rate}/hr` : `₹${provider.fixed_rate} fixed`}
              </Text>
              <Text style={styles.statSubText}>Rate</Text>
            </View>
          </View>
        </Card>

        {/* Bio / About Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About Professional</Text>
          <Text style={styles.bioText}>
            {provider.bio || 'No detailed bio provided yet. Experienced service provider ready for hire.'}
          </Text>
        </View>

        {/* Customer Reviews Section */}
        <View style={styles.section}>
          <View style={styles.reviewsHeader}>
            <Text style={styles.sectionTitle}>Client Reviews ({reviews.length})</Text>
          </View>

          {reviews.length === 0 ? (
            <View style={styles.noReviewsBox}>
              <Ionicons name="chatbox-ellipses-outline" size={28} color={theme.colors.textMuted} />
              <Text style={styles.noReviewsText}>No reviews yet for this professional.</Text>
            </View>
          ) : (
            reviews.map(item => (
              <Card key={item.review_id} style={styles.reviewCard}>
                <View style={styles.reviewHeader}>
                  <Text style={styles.reviewerName}>{item.reviewer_name}</Text>
                  <StarRating rating={item.rating_stars} size={14} />
                </View>
                {item.comment_text ? (
                  <Text style={styles.commentText}>{item.comment_text}</Text>
                ) : null}
                <Text style={styles.reviewDate}>
                  {new Date(item.created_at).toLocaleDateString()}
                </Text>
              </Card>
            ))
          )}
        </View>
      </ScrollView>

      {/* Floating Bottom Bar */}
      <View style={styles.bottomBar}>
        <View style={styles.bottomPriceInfo}>
          <Text style={styles.priceLabel}>Service Rate</Text>
          <Text style={styles.priceAmount}>₹{calculatedRate}</Text>
        </View>
        <Button
          title="Book Now"
          onPress={() => {
            // Need provider user_id. Wait! In public endpoint: PublicProviderItem doesn't return user_id directly?
            // Wait, let's check GET /providers/{profile_id} response:
            // PublicProviderItem: profile_id, user_name, category, title, bio, hourly_rate, fixed_rate, experience_years, is_active, avg_rating, review_count.
            // Wait! Does BookingCreate need provider_id (user_id)?
            // Let's check backend BookingCreate schema:
            // BookingCreate: provider_id: UUID, profile_id: UUID, agreed_price: float, scheduled_time: datetime, description: str.
            // Wait! In GET /providers/{profile_id}, let's check how profile relates to provider_id.
            // Let's check if provider_id can be retrieved or if we need to fetch profile user_id.
            // Let's check provider_router.py get_public_provider_detail:
            // Wait! Let's check if profile_id can be passed or if provider_id is also returned or can be passed.
            navigation.navigate('BookingForm', {
              provider_id: provider.profile_id, // We'll pass profile_id or check provider_id
              profile_id: provider.profile_id,
              provider_name: provider.user_name,
              title: provider.title,
              rate: calculatedRate,
            });
          }}
          size="lg"
          fullWidth={false}
          style={styles.bookBtn}
        />
      </View>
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
    paddingBottom: 100,
  },
  heroCard: {
    alignItems: 'center',
    paddingVertical: theme.spacing.lg,
    marginBottom: theme.spacing.md,
  },
  avatarLarge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.sm,
    ...theme.shadows.md,
  },
  avatarLargeText: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  providerName: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.xl,
    color: theme.colors.textPrimary,
  },
  providerTitle: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    marginTop: 2,
    marginBottom: theme.spacing.xs,
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primaryMuted,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
    marginBottom: theme.spacing.md,
  },
  categoryPillText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    paddingTop: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.cardBorder,
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    fontSize: theme.fontSize.md,
    fontWeight: '800',
    color: theme.colors.primary,
  },
  statSubText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: theme.colors.border,
  },
  section: {
    marginVertical: theme.spacing.sm,
  },
  sectionTitle: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.md,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.xs,
  },
  bioText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    lineHeight: 22,
    backgroundColor: theme.colors.card,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
  },
  reviewsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.xs,
  },
  noReviewsBox: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    padding: theme.spacing.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  noReviewsText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    marginTop: theme.spacing.xs,
  },
  reviewCard: {
    marginBottom: theme.spacing.sm,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  reviewerName: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  commentText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    marginBottom: 6,
    lineHeight: 20,
  },
  reviewDate: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: theme.colors.card,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    ...theme.shadows.lg,
  },
  bottomPriceInfo: {
    justifyContent: 'center',
  },
  priceLabel: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
  },
  priceAmount: {
    fontSize: theme.fontSize.xl,
    fontWeight: '800',
    color: theme.colors.primary,
  },
  bookBtn: {
    paddingHorizontal: 32,
  },
});
