import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CustomerProfileScreenProps } from '../../navigation/types';
import { theme } from '../../theme';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { useAuth } from '../../auth/AuthContext';

export const CustomerProfileScreen: React.FC<CustomerProfileScreenProps> = ({ navigation }) => {
  const { user, logout } = useAuth();
  const displayName = user?.full_name?.trim() || 'Customer';
  const avatarLetter = (user?.full_name?.trim() || 'C').charAt(0).toUpperCase();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Profile</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Card style={styles.profileCard}>
          <View style={styles.avatarLarge}>
            <Text style={styles.avatarText}>{avatarLetter}</Text>
          </View>

          <Text style={styles.name}>{displayName}</Text>
          <Text style={styles.roleBadge}>Client / Customer</Text>

          <View style={styles.infoSection}>
            <View style={styles.infoRow}>
              <Ionicons name="call-outline" size={20} color={theme.colors.primary} style={styles.infoIcon} />
              <View>
                <Text style={styles.infoLabel}>Phone Number</Text>
                <Text style={styles.infoValue}>{user?.phone_number || 'Not provided'}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Ionicons name="shield-checkmark-outline" size={20} color={theme.colors.primary} style={styles.infoIcon} />
              <View>
                <Text style={styles.infoLabel}>Account ID</Text>
                <Text style={styles.infoValue} numberOfLines={1}>
                  {user?.user_id || '—'}
                </Text>
              </View>
            </View>
          </View>
        </Card>

        {/* Quick Menu Links */}
        <Card style={styles.menuCard}>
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
          <Text style={styles.appName}>Thozhilali</Text>
          <Text style={styles.appVersion}>Version 1.0.0</Text>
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
  profileCard: {
    alignItems: 'center',
    paddingVertical: theme.spacing.xl,
    marginBottom: theme.spacing.lg,
  },
  avatarLarge: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.md,
    ...theme.shadows.md,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  name: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.xl,
    color: theme.colors.textPrimary,
  },
  roleBadge: {
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    color: theme.colors.primary,
    backgroundColor: theme.colors.primaryMuted,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
    marginTop: 6,
    marginBottom: theme.spacing.lg,
  },
  infoSection: {
    width: '100%',
    paddingTop: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.cardBorder,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  infoIcon: {
    marginRight: 14,
    width: 24,
  },
  infoLabel: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
  },
  infoValue: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginTop: 2,
  },
  appInfoCard: {
    alignItems: 'center',
    padding: theme.spacing.md,
    marginBottom: theme.spacing.xl,
  },
  appName: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.md,
    color: theme.colors.primary,
    marginTop: 6,
  },
  appVersion: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  menuCard: {
    padding: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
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
