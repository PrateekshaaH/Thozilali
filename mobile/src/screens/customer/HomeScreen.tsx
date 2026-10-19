import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  FlatList,
  RefreshControl,
  SafeAreaView,
  Image,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { HomeScreenProps } from '../../navigation/types';
import { theme } from '../../theme';
import { Card } from '../../components/Card';
import { StarRating } from '../../components/StarRating';
import { Skeleton, CardSkeleton } from '../../components/Skeleton';
import { EmptyState } from '../../components/EmptyState';
import { api } from '../../api';
import { useAuth } from '../../auth/AuthContext';
import { getCategoryIcon } from '../../utils/categoryIcons';
import { useToast } from '../../context/ToastContext';

type Props = HomeScreenProps;

interface CategoryItem {
  category_id: string;
  category_name: string;
  category_type: string;
}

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

export const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const { user } = useAuth();
  const { showError } = useToast();
  const [searchQuery, setSearchQuery] = useState('');

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [topProviders, setTopProviders] = useState<ProviderItem[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingProviders, setLoadingProviders] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      // Fetch Categories
      const cats = await api.get<CategoryItem[]>('/categories');
      setCategories(cats || []);
    } catch (err: any) {
      showError('Failed to load categories');
    } finally {
      setLoadingCategories(false);
    }

    try {
      // Fetch Top Rated Providers
      const provsRes = await api.get<{ providers: ProviderItem[] }>('/providers', {
        page: 1,
        page_size: 6,
        sort_by: 'rating_desc',
      });
      setTopProviders(provsRes.providers || []);
    } catch (err: any) {
      showError('Failed to load top providers');
    } finally {
      setLoadingProviders(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const handleSearchSubmit = () => {
    const trimmed = searchQuery.trim();
    if (trimmed) {
      navigation.navigate('CategoryResults', { query: trimmed });
    }
  };

  return (
    <SafeAreaView style={styles.container}>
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
        {/* Header Bar */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greetingSub}>Welcome back,</Text>
            <Text style={styles.greetingName}>{user?.full_name || 'Valued Customer'}</Text>
          </View>
          <Image
            source={require('../../../assets/brand/png/thozilali-avatar-burgundy.png')}
            style={{ width: 42, height: 42 }}
            resizeMode="contain"
            accessibilityLabel="Thozilali"
          />
        </View>

        {/* Hero Banner / Search Box */}
        <View style={styles.heroBox}>
          <Text style={styles.heroTitle}>Find expert local help in seconds</Text>
          <View style={styles.searchBar}>
            <Ionicons name="search-outline" size={20} color={theme.colors.textSecondary} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search electrician, plumber, cleaner..."
              placeholderTextColor={theme.colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={handleSearchSubmit}
              returnKeyType="search"
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearSearchBtn}>
                <Ionicons name="close-circle" size={18} color={theme.colors.textMuted} />
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity onPress={handleSearchSubmit} style={styles.searchBtn}>
              <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Categories Grid */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Service Categories</Text>
        </View>

        {loadingCategories ? (
          <View style={styles.categoryGrid}>
            {[1, 2, 3, 4, 5, 6].map(key => (
              <Skeleton key={key} width="30%" height={80} borderRadius={theme.radius.md} style={{ margin: '1.5%' }} />
            ))}
          </View>
        ) : categories.length === 0 ? (
          <EmptyState title="No categories found" description="Service categories will appear here once added." />
        ) : (
          <View style={styles.categoryGrid}>
            {categories.map(cat => {
              const iconName = getCategoryIcon(cat.category_name);
              return (
                <TouchableOpacity
                  key={cat.category_id}
                  activeOpacity={0.7}
                  onPress={() =>
                    navigation.navigate('CategoryResults', {
                      category_id: cat.category_id,
                      category_name: cat.category_name,
                    })
                  }
                  style={styles.categoryCard}
                >
                  <View style={styles.categoryIconCircle}>
                    <Ionicons name={iconName} size={24} color={theme.colors.primary} />
                  </View>
                  <Text style={styles.categoryName} numberOfLines={2}>
                    {cat.category_name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Top Rated Providers */}
        <View style={[styles.sectionHeader, { marginTop: theme.spacing.lg }]}>
          <Text style={styles.sectionTitle}>Top Rated Professionals</Text>
          <TouchableOpacity onPress={() => navigation.navigate('CategoryResults', {})}>
            <Text style={styles.seeAllText}>See All</Text>
          </TouchableOpacity>
        </View>

        {loadingProviders ? (
          <View style={{ marginTop: theme.spacing.sm }}>
            <CardSkeleton />
            <CardSkeleton />
          </View>
        ) : topProviders.length === 0 ? (
          <EmptyState
            icon="construct-outline"
            title="No professionals available yet"
            description="Service providers will be listed here once active."
          />
        ) : (
          topProviders.map(provider => (
            <Card
              key={provider.profile_id}
              onPress={() => navigation.navigate('ProviderDetail', { profile_id: provider.profile_id })}
              style={styles.providerCard}
            >
              <View style={styles.providerHeader}>
                <View style={styles.avatarCircle}>
                  <Text style={styles.avatarInitial}>
                    {(provider.user_name || 'P').charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.providerMainInfo}>
                  <Text style={styles.providerName}>{provider.user_name}</Text>
                  <Text style={styles.providerTitle} numberOfLines={1}>
                    {provider.title}
                  </Text>
                  <View style={styles.categoryBadge}>
                    <Text style={styles.categoryBadgeText}>{provider.category.category_name}</Text>
                  </View>
                </View>
              </View>

              <View style={styles.providerFooter}>
                <StarRating
                  rating={provider.avg_rating}
                  showValue
                  reviewCount={provider.review_count}
                />

                <Text style={styles.rateText}>
                  {provider.hourly_rate
                    ? `₹${provider.hourly_rate}/hr`
                    : provider.fixed_rate
                    ? `₹${provider.fixed_rate} fixed`
                    : 'Flexible'}
                </Text>
              </View>
            </Card>
          ))
        )}
      </ScrollView>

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
  scrollContent: {
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.xl,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: theme.spacing.md,
  },
  greetingSub: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
  },
  greetingName: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.xl,
    color: theme.colors.primary,
  },
  heroBox: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
    ...theme.shadows.md,
  },
  heroTitle: {
    fontFamily: theme.fonts.heading,
    fontSize: theme.fontSize.lg,
    color: '#FFFFFF',
    marginBottom: theme.spacing.md,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.sm,
    height: 48,
  },
  searchIcon: {
    marginLeft: 4,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: theme.fontSize.sm,
    color: theme.colors.textPrimary,
  },
  clearSearchBtn: {
    padding: 4,
  },
  searchBtn: {
    backgroundColor: theme.colors.primaryDark,
    borderRadius: theme.radius.sm,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  sectionTitle: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.lg,
    color: theme.colors.textPrimary,
  },
  seeAllText: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -theme.spacing.xs,
  },
  categoryCard: {
    width: '31%',
    margin: '1.1%',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.md,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.xs,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    ...theme.shadows.sm,
  },
  categoryIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.colors.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.xs,
  },
  categoryName: {
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    textAlign: 'center',
  },
  providerCard: {
    marginBottom: theme.spacing.md,
  },
  providerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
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
    backgroundColor: theme.colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radius.sm,
    alignSelf: 'flex-start',
    marginTop: 4,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  categoryBadgeText: {
    fontSize: 10,
    fontWeight: '600',
    color: theme.colors.primary,
  },
  providerFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: theme.spacing.xs,
    borderTopWidth: 1,
    borderTopColor: theme.colors.cardBorder,
  },
  rateText: {
    fontSize: theme.fontSize.sm,
    fontWeight: '800',
    color: theme.colors.primary,
  },
});
