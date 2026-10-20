import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  SafeAreaView,
  Image,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { ProviderProfileScreenProps } from '../../navigation/types';
import { theme } from '../../theme';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { CardSkeleton } from '../../components/Skeleton';
import { EmptyState } from '../../components/EmptyState';
import { api } from '../../api';
import { useAuth } from '../../auth/AuthContext';
import { useToast } from '../../context/ToastContext';

type Props = ProviderProfileScreenProps;

interface ProfileResponse {
  profile_id: string;
  user_id: string;
  category_id: string;
  title: string;
  description: string;
  hourly_rate?: number;
  fixed_rate?: number;
  experience_years: number;
  is_active: boolean;
}

interface MyReviewsSummary {
  total: number;
  average_rating: number;
}

export const ProviderProfileScreen: React.FC<Props> = ({ navigation }) => {
  const { user, logout } = useAuth();
  const [profiles, setProfiles] = useState<ProfileResponse[]>([]);
  const [ratings, setRatings] = useState<MyReviewsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { showError } = useToast();

  const displayName = user?.full_name?.trim() || 'Service Provider';
  const avatarLetter = (user?.full_name?.trim() || 'P').charAt(0).toUpperCase();

  const fetchMyProfiles = useCallback(async () => {
    try {
      const data = await api.get<ProfileResponse[]>('/providers/me/profiles');
      setProfiles(data || []);
    } catch (err: any) {
      showError(err.message || 'Failed to fetch provider profiles');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchRatingsSummary = useCallback(async () => {
    try {
      const data = await api.get<MyReviewsSummary>('/reviews/mine');
      setRatings({ total: data.total, average_rating: data.average_rating });
    } catch {
      // Non-blocking — profile still usable without ratings
      setRatings(null);
    }
  }, []);

  useEffect(() => {
    fetchMyProfiles();
    fetchRatingsSummary();
  }, [fetchMyProfiles, fetchRatingsSummary]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchMyProfiles(), fetchRatingsSummary()]);
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Provider Profile</Text>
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
        {/* Account Info Card */}
        <Card style={styles.accountCard}>
          <View style={styles.avatarLarge}>
            <Text style={styles.avatarText}>{avatarLetter}</Text>
          </View>
          <Text style={styles.userName}>{displayName}</Text>
          <Text style={styles.roleBadge}>Registered Service Provider</Text>
          <TouchableOpacity
            style={styles.ratingSummary}
            onPress={() => navigation.navigate('RatingsReviews')}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="View ratings and reviews"
          >
            {ratings && ratings.total > 0 ? (
              <View style={styles.ratingSummaryRow}>
                <Ionicons name="star" size={16} color={theme.colors.star} />
                <Text style={styles.ratingSummaryText}>
                  {ratings.average_rating.toFixed(1)} ({ratings.total}{' '}
                  {ratings.total === 1 ? 'review' : 'reviews'})
                </Text>
              </View>
            ) : (
              <Text style={styles.ratingSummaryMuted}>No reviews yet</Text>
            )}
          </TouchableOpacity>
          <Text style={styles.userPhone}>Phone: {user?.phone_number || '—'}</Text>
        </Card>

        {/* Profiles Section Header */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>My Service Profiles ({profiles.length})</Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('CreateEditProfile', {})}
            style={styles.addBtn}
          >
            <Ionicons name="add-circle-outline" size={20} color={theme.colors.primary} />
            <Text style={styles.addBtnText}>Add New Profile</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <CardSkeleton />
        ) : profiles.length === 0 ? (
          <View style={styles.noProfileBox}>
            <EmptyState
              icon="construct-outline"
              title="No service profile created"
              description="To receive booking requests from clients, you must create at least one service profile."
              actionTitle="Create Your Service Profile"
              onAction={() => navigation.navigate('CreateEditProfile', {})}
            />
          </View>
        ) : (
          profiles.map(profile => (
            <Card key={profile.profile_id} style={styles.profileCard}>
              <View style={styles.profileCardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.profileTitle}>{profile.title}</Text>
                  <Text style={styles.experienceText}>
                    {profile.experience_years} years experience
                  </Text>
                </View>

                <View
                  style={[
                    styles.activeBadge,
                    { backgroundColor: profile.is_active ? theme.colors.successBg : theme.colors.errorBg },
                  ]}
                >
                  <Text
                    style={[
                      styles.activeBadgeText,
                      { color: profile.is_active ? theme.colors.success : theme.colors.error },
                    ]}
                  >
                    {profile.is_active ? 'Active' : 'Inactive'}
                  </Text>
                </View>
              </View>

              {profile.description ? (
                <Text style={styles.bioText} numberOfLines={2}>
                  {profile.description}
                </Text>
              ) : null}

              <View style={styles.profileCardFooter}>
                <Text style={styles.rateText}>
                  {profile.hourly_rate
                    ? `₹${profile.hourly_rate}/hr`
                    : profile.fixed_rate
                    ? `₹${profile.fixed_rate} fixed`
                    : 'Flexible'}
                </Text>

                <TouchableOpacity
                  onPress={() => navigation.navigate('CreateEditProfile', { profile })}
                  style={styles.editBtn}
                >
                  <Ionicons name="create-outline" size={16} color={theme.colors.primary} />
                  <Text style={styles.editBtnText}>Edit</Text>
                </TouchableOpacity>
              </View>
            </Card>
          ))
        )}

        {/* Quick Menu Links */}
        <Card style={styles.menuCard}>
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => navigation.navigate('RatingsReviews')}
            activeOpacity={0.7}
          >
            <View style={styles.menuRowLeft}>
              <View style={styles.menuIconContainer}>
                <Ionicons name="star-outline" size={22} color={theme.colors.primary} />
              </View>
              <View>
                <Text style={styles.menuRowTitle}>Ratings & Reviews</Text>
                <Text style={styles.menuRowSubtitle}>See what clients say about your work</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>

          <View style={styles.menuDivider} />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => navigation.navigate('Help')}
            activeOpacity={0.7}
          >
            <View style={styles.menuRowLeft}>
              <View style={styles.menuIconContainer}>
                <Ionicons name="help-circle-outline" size={22} color={theme.colors.primary} />
              </View>
              <View>
                <Text style={styles.menuRowTitle}>Help & Support</Text>
                <Text style={styles.menuRowSubtitle}>FAQ, AI assistant & support tickets</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>

          <View style={styles.menuDivider} />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => navigation.navigate('Legal', { type: 'terms' })}
            activeOpacity={0.7}
          >
            <View style={styles.menuRowLeft}>
              <View style={styles.menuIconContainer}>
                <Ionicons name="document-text-outline" size={22} color={theme.colors.primary} />
              </View>
              <View>
                <Text style={styles.menuRowTitle}>Terms of Service</Text>
                <Text style={styles.menuRowSubtitle}>Platform terms & policies</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>

          <View style={styles.menuDivider} />

          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => navigation.navigate('Legal', { type: 'privacy' })}
            activeOpacity={0.7}
          >
            <View style={styles.menuRowLeft}>
              <View style={styles.menuIconContainer}>
                <Ionicons name="shield-checkmark-outline" size={22} color={theme.colors.primary} />
              </View>
              <View>
                <Text style={styles.menuRowTitle}>Privacy Policy</Text>
                <Text style={styles.menuRowSubtitle}>Data protection & privacy rights</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={theme.colors.textMuted} />
          </TouchableOpacity>
        </Card>

        <View style={styles.appInfoCard}>
          <Image
            source={require('../../../assets/brand/png/thozilali-avatar-burgundy.png')}
            style={{ width: 40, height: 40 }}
            resizeMode="contain"
            accessibilityLabel="Thozilali"
          />
          <Text style={styles.appName}>Thozhilali Provider Portal</Text>
        </View>

        <Button
          title="Log Out"
          variant="danger"
          size="lg"
          icon={<Ionicons name="log-out-outline" size={20} color="#FFFFFF" style={{ marginRight: 8 }} />}
          onPress={logout}
          style={styles.logoutBtn}
        />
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
  scrollContent: {
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
  },
  accountCard: {
    alignItems: 'center',
    paddingVertical: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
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
  avatarText: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  userName: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.lg,
    color: theme.colors.textPrimary,
  },
  roleBadge: {
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    color: theme.colors.primary,
    backgroundColor: theme.colors.primaryMuted,
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: theme.radius.pill,
    marginTop: 4,
  },
  ratingSummary: {
    marginTop: 10,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  ratingSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingSummaryText: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginLeft: 6,
  },
  ratingSummaryMuted: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textMuted,
    fontWeight: '600',
  },
  userPhone: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    marginTop: 6,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  sectionTitle: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.md,
    color: theme.colors.textPrimary,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  addBtnText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    color: theme.colors.primary,
    marginLeft: 4,
  },
  noProfileBox: {
    marginBottom: theme.spacing.lg,
  },
  profileCard: {
    marginBottom: theme.spacing.md,
  },
  profileCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  profileTitle: {
    fontSize: theme.fontSize.md,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  experienceText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  activeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.radius.pill,
  },
  activeBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  bioText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    marginVertical: 6,
    lineHeight: 18,
  },
  profileCardFooter: {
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
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.primaryMuted,
  },
  editBtnText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    color: theme.colors.primary,
    marginLeft: 4,
  },
  appInfoCard: {
    alignItems: 'center',
    padding: theme.spacing.md,
    marginVertical: theme.spacing.md,
  },
  appName: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    marginTop: 4,
  },
  menuCard: {
    padding: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.xs,
  },
  menuRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  menuIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  menuRowTitle: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  menuRowSubtitle: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  menuDivider: {
    height: 1,
    backgroundColor: theme.colors.cardBorder,
    marginVertical: 4,
  },
  logoutBtn: {
    marginTop: theme.spacing.xs,
  },
});
