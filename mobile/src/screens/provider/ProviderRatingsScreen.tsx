import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  SafeAreaView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { ProviderStackParamList } from '../../navigation/types';
import { theme } from '../../theme';
import { Card } from '../../components/Card';
import { StarRating } from '../../components/StarRating';
import { EmptyState } from '../../components/EmptyState';
import { api } from '../../api';

type Props = NativeStackScreenProps<ProviderStackParamList, 'RatingsReviews'>;

interface MyReviewItem {
  review_id: string;
  rating_stars: number;
  comment_text?: string | null;
  created_at: string;
  reviewer_first_name: string;
  service_title?: string | null;
}

interface MyReviewsResponse {
  total: number;
  average_rating: number;
  reviews: MyReviewItem[];
}

export const ProviderRatingsScreen: React.FC<Props> = ({ navigation }) => {
  const [data, setData] = useState<MyReviewsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchReviews = useCallback(async () => {
    try {
      setError(null);
      const res = await api.get<MyReviewsResponse>('/reviews/mine');
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load ratings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchReviews();
    setRefreshing(false);
  };

  const renderHeader = () => {
    if (!data) return null;
    return (
      <Card style={styles.summaryCard}>
        {data.total === 0 ? (
          <Text style={styles.summaryEmpty}>No reviews yet</Text>
        ) : (
          <>
            <View style={styles.summaryRow}>
              <Ionicons name="star" size={28} color={theme.colors.star} />
              <Text style={styles.avgRating}>{data.average_rating.toFixed(1)}</Text>
            </View>
            <Text style={styles.summaryCount}>
              {data.total} {data.total === 1 ? 'review' : 'reviews'}
            </Text>
          </>
        )}
      </Card>
    );
  };

  const renderItem = ({ item }: { item: MyReviewItem }) => (
    <Card style={styles.reviewCard}>
      <View style={styles.reviewHeader}>
        <StarRating rating={item.rating_stars} size={16} />
        <Text style={styles.reviewDate}>
          {new Date(item.created_at).toLocaleDateString()}
        </Text>
      </View>
      {item.comment_text ? (
        <Text style={styles.commentText}>{item.comment_text}</Text>
      ) : null}
      <View style={styles.reviewMeta}>
        <Text style={styles.reviewerName}>{item.reviewer_first_name}</Text>
        {item.service_title ? (
          <Text style={styles.serviceTitle}>{item.service_title}</Text>
        ) : null}
      </View>
    </Card>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={22} color={theme.colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Ratings & Reviews</Text>
        <View style={styles.backBtn} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <EmptyState
            icon="alert-circle-outline"
            title="Couldn't load reviews"
            description={error}
            actionTitle="Try again"
            onAction={() => {
              setLoading(true);
              fetchReviews();
            }}
          />
        </View>
      ) : (
        <FlatList
          data={data?.reviews || []}
          keyExtractor={item => item.review_id}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={renderHeader}
          renderItem={renderItem}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.colors.primary}
              colors={[theme.colors.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <EmptyState
                icon="star-outline"
                title="No reviews yet"
                description="When clients rate your completed jobs, their feedback will show up here."
              />
            </View>
          }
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    backgroundColor: theme.colors.card,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.xl,
    color: theme.colors.primary,
  },
  listContent: {
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
    flexGrow: 1,
  },
  summaryCard: {
    alignItems: 'center',
    paddingVertical: theme.spacing.lg,
    marginBottom: theme.spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avgRating: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: 36,
    color: theme.colors.textPrimary,
    marginLeft: 8,
  },
  summaryCount: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    marginTop: 6,
  },
  summaryEmpty: {
    fontSize: theme.fontSize.md,
    fontWeight: '600',
    color: theme.colors.textMuted,
  },
  reviewCard: {
    marginBottom: theme.spacing.md,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  reviewDate: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
  },
  commentText: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textPrimary,
    lineHeight: 20,
    marginBottom: 10,
  },
  reviewMeta: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.cardBorder,
    paddingTop: 8,
  },
  reviewerName: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  serviceTitle: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    padding: theme.spacing.md,
  },
  emptyWrap: {
    marginTop: theme.spacing.lg,
  },
});
