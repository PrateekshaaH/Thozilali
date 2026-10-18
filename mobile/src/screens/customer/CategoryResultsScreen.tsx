import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  RefreshControl,
  SafeAreaView,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { CustomerStackParamList } from '../../navigation/types';
import { theme } from '../../theme';
import { Card } from '../../components/Card';
import { StarRating } from '../../components/StarRating';
import { CardSkeleton } from '../../components/Skeleton';
import { EmptyState } from '../../components/EmptyState';
import { api } from '../../api';
import { useToast } from '../../context/ToastContext';

type Props = NativeStackScreenProps<CustomerStackParamList, 'CategoryResults'>;

interface ProviderItem {
  profile_id: string;
  provider_id?: string;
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
  avg_rating: number;
  review_count: number;
}

export const CategoryResultsScreen: React.FC<Props> = ({ navigation, route }) => {
  const { category_id, category_name, query: initialQuery } = route.params || {};
  const [searchTerm, setSearchTerm] = useState(initialQuery || '');
  const [sortBy, setSortBy] = useState<'rating_desc' | 'rating_asc' | 'newest'>('rating_desc');
  const [providers, setProviders] = useState<ProviderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { showError } = useToast();

  const fetchProviders = useCallback(async () => {
    try {
      const res = await api.get<{ providers: ProviderItem[]; total: number }>('/providers', {
        category_id,
        q: searchTerm.trim() || undefined,
        sort_by: sortBy,
        page: 1,
        page_size: 50,
      });
      setProviders(res.providers || []);
    } catch (err: any) {
      showError(err.message || 'Failed to search providers');
    } finally {
      setLoading(false);
    }
  }, [category_id, searchTerm, sortBy]);

  useEffect(() => {
    fetchProviders();
  }, [fetchProviders]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchProviders();
    setRefreshing(false);
  };

  const getHeaderTitle = () => {
    if (category_name) return category_name;
    if (initialQuery) return `Results for "${initialQuery}"`;
    return 'All Service Professionals';
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {getHeaderTitle()}
        </Text>
      </View>

      {/* Search Bar & Sort options */}
      <View style={styles.filterSection}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={18} color={theme.colors.textSecondary} style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Filter by name or keyword..."
            placeholderTextColor={theme.colors.textMuted}
            value={searchTerm}
            onChangeText={setSearchTerm}
            onSubmitEditing={fetchProviders}
            returnKeyType="search"
          />
          {searchTerm ? (
            <TouchableOpacity onPress={() => setSearchTerm('')}>
              <Ionicons name="close-circle" size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Sort Pill Switches */}
        <View style={styles.sortRow}>
          <Text style={styles.sortLabel}>Sort by:</Text>
          <TouchableOpacity
            onPress={() => setSortBy('rating_desc')}
            style={[styles.sortPill, sortBy === 'rating_desc' && styles.sortPillActive]}
          >
            <Text style={[styles.sortPillText, sortBy === 'rating_desc' && styles.sortPillTextActive]}>
              Top Rated
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setSortBy('newest')}
            style={[styles.sortPill, sortBy === 'newest' && styles.sortPillActive]}
          >
            <Text style={[styles.sortPillText, sortBy === 'newest' && styles.sortPillTextActive]}>
              Newest
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* List */}
      {loading ? (
        <View style={{ padding: theme.spacing.md }}>
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </View>
      ) : providers.length === 0 ? (
        <EmptyState
          icon="search-outline"
          title="No providers found"
          description="Try clearing your search filters or exploring a different category."
          actionTitle="Reset Filters"
          onAction={() => {
            setSearchTerm('');
            setSortBy('rating_desc');
          }}
        />
      ) : (
        <FlatList
          data={providers}
          keyExtractor={item => item.profile_id}
          contentContainerStyle={{ padding: theme.spacing.md }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.colors.primary}
              colors={[theme.colors.primary]}
            />
          }
          renderItem={({ item }) => (
            <Card
              onPress={() => navigation.navigate('ProviderDetail', { profile_id: item.profile_id })}
              style={styles.providerCard}
            >
              <View style={styles.providerHeader}>
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarInitial}>
                    {(item.user_name || 'P').charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.providerMainInfo}>
                  <Text style={styles.providerName}>{item.user_name}</Text>
                  <Text style={styles.providerTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <View style={styles.categoryBadge}>
                    <Text style={styles.categoryBadgeText}>{item.category.category_name}</Text>
                  </View>
                </View>
              </View>

              {item.bio ? (
                <Text style={styles.bioText} numberOfLines={2}>
                  {item.bio}
                </Text>
              ) : null}

              <View style={styles.providerFooter}>
                <StarRating rating={item.avg_rating} showValue reviewCount={item.review_count} />

                <Text style={styles.rateText}>
                  {item.hourly_rate
                    ? `₹${item.hourly_rate}/hr`
                    : item.fixed_rate
                    ? `₹${item.fixed_rate} fixed`
                    : 'Contact'}
                </Text>
              </View>
            </Card>
          )}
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
  filterSection: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.cardBorder,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.sm,
    height: 42,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  searchInput: {
    flex: 1,
    fontSize: theme.fontSize.sm,
    color: theme.colors.textPrimary,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: theme.spacing.sm,
  },
  sortLabel: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    marginRight: 8,
    fontWeight: '600',
  },
  sortPill: {
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.inputBg,
    marginRight: 8,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  sortPillActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  sortPillText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    fontWeight: '600',
  },
  sortPillTextActive: {
    color: '#FFFFFF',
  },
  providerCard: {
    marginBottom: theme.spacing.md,
  },
  providerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.xs,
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
  avatarInitial: {
    fontSize: theme.fontSize.lg,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  providerMainInfo: {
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
  categoryBadge: {
    backgroundColor: theme.colors.primaryMuted,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radius.sm,
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  categoryBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  bioText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    marginVertical: theme.spacing.xs,
    lineHeight: 18,
  },
  providerFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: theme.spacing.xs,
    marginTop: theme.spacing.xs,
    borderTopWidth: 1,
    borderTopColor: theme.colors.cardBorder,
  },
  rateText: {
    fontSize: theme.fontSize.sm,
    fontWeight: '800',
    color: theme.colors.primary,
  },
});
