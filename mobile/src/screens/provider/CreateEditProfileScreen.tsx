import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Switch,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { ProviderStackParamList } from '../../navigation/types';
import { theme } from '../../theme';
import { Button } from '../../components/Button';
import { api } from '../../api';
import { useToast } from '../../context/ToastContext';

type Props = NativeStackScreenProps<ProviderStackParamList, 'CreateEditProfile'>;

interface CategoryItem {
  category_id: string;
  category_name: string;
  category_type: string;
}

export const CreateEditProfileScreen: React.FC<Props> = ({ navigation, route }) => {
  const existingProfile = route.params?.profile;
  const isEditing = !!existingProfile;

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    existingProfile?.category_id || ''
  );
  const [title, setTitle] = useState(existingProfile?.title || '');
  const [bio, setBio] = useState(existingProfile?.description || existingProfile?.bio || '');
  const [hourlyRate, setHourlyRate] = useState(
    existingProfile?.hourly_rate ? String(existingProfile.hourly_rate) : ''
  );
  const [fixedRate, setFixedRate] = useState(
    existingProfile?.fixed_rate ? String(existingProfile.fixed_rate) : ''
  );
  const [experienceYears, setExperienceYears] = useState(
    existingProfile?.experience_years ? String(existingProfile.experience_years) : '1'
  );
  const [isActive, setIsActive] = useState(
    existingProfile?.is_active !== undefined ? existingProfile.is_active : true
  );

  const [loading, setLoading] = useState(false);
  const [loadingCategories, setLoadingCategories] = useState(true);

  const { showSuccess, showError } = useToast();

  useEffect(() => {
    const loadCategories = async () => {
      try {
        const cats = await api.get<CategoryItem[]>('/categories');
        setCategories(cats || []);
        if (!selectedCategoryId && cats && cats.length > 0) {
          setSelectedCategoryId(cats[0].category_id);
        }
      } catch (err: any) {
        showError('Failed to load categories');
      } finally {
        setLoadingCategories(false);
      }
    };

    loadCategories();
  }, []);

  const handleSubmit = async () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      showError('Please enter a profile title');
      return;
    }
    if (!selectedCategoryId) {
      showError('Please select a category');
      return;
    }

    const hourly = hourlyRate ? parseFloat(hourlyRate) : undefined;
    const fixed = fixedRate ? parseFloat(fixedRate) : undefined;
    const exp = experienceYears ? parseInt(experienceYears, 10) : 0;

    const payload = {
      category_id: selectedCategoryId,
      title: trimmedTitle,
      bio: bio.trim(),
      description: bio.trim(),
      hourly_rate: hourly,
      fixed_rate: fixed,
      experience_years: exp,
      is_active: isActive,
    };

    setLoading(true);
    try {
      if (isEditing) {
        await api.put(`/providers/me/profiles/${existingProfile.profile_id}`, payload);
        showSuccess('Profile updated successfully!');
      } else {
        await api.post('/providers/me/profiles', payload);
        showSuccess('Service profile created successfully!');
      }
      navigation.goBack();
    } catch (err: any) {
      showError(err.message || 'Failed to save profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={theme.colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {isEditing ? 'Edit Service Profile' : 'Create Service Profile'}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Category Picker */}
        <Text style={styles.label}>Service Category *</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catPickerScroll}>
          {categories.map(cat => {
            const isSelected = cat.category_id === selectedCategoryId;
            return (
              <TouchableOpacity
                key={cat.category_id}
                activeOpacity={0.8}
                onPress={() => setSelectedCategoryId(cat.category_id)}
                style={[styles.catPill, isSelected && styles.catPillSelected]}
              >
                <Text style={[styles.catPillText, isSelected && styles.catPillTextSelected]}>
                  {cat.category_name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Profile Title */}
        <Text style={styles.label}>Professional Title / Tagline *</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Licensed Electrician & Wiring Specialist"
          placeholderTextColor={theme.colors.textMuted}
          value={title}
          onChangeText={setTitle}
        />

        {/* Bio / Description */}
        <Text style={styles.label}>Description / Bio</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Describe your skills, tools, and service offerings..."
          placeholderTextColor={theme.colors.textMuted}
          value={bio}
          onChangeText={setBio}
          multiline
          numberOfLines={4}
        />

        {/* Rates */}
        <View style={styles.row}>
          <View style={[styles.field, { flex: 1, marginRight: 8 }]}>
            <Text style={styles.label}>Hourly Rate (₹)</Text>
            <TextInput
              style={styles.input}
              placeholder="350"
              placeholderTextColor={theme.colors.textMuted}
              keyboardType="numeric"
              value={hourlyRate}
              onChangeText={setHourlyRate}
            />
          </View>

          <View style={[styles.field, { flex: 1, marginLeft: 8 }]}>
            <Text style={styles.label}>Fixed Rate (₹)</Text>
            <TextInput
              style={styles.input}
              placeholder="500"
              placeholderTextColor={theme.colors.textMuted}
              keyboardType="numeric"
              value={fixedRate}
              onChangeText={setFixedRate}
            />
          </View>
        </View>

        {/* Experience */}
        <Text style={styles.label}>Years of Experience</Text>
        <TextInput
          style={styles.input}
          placeholder="5"
          placeholderTextColor={theme.colors.textMuted}
          keyboardType="number-pad"
          value={experienceYears}
          onChangeText={setExperienceYears}
        />

        {/* Is Active Toggle */}
        <View style={styles.switchRow}>
          <View>
            <Text style={styles.switchLabel}>Profile Visible & Active</Text>
            <Text style={styles.switchSubText}>Clients can view and book this profile</Text>
          </View>
          <Switch
            value={isActive}
            onValueChange={setIsActive}
            trackColor={{ false: theme.colors.border, true: theme.colors.primaryLight }}
            thumbColor={isActive ? theme.colors.primary : '#F4F3F4'}
          />
        </View>

        <Button
          title={isEditing ? 'Save Changes' : 'Create Profile'}
          onPress={handleSubmit}
          loading={loading}
          size="lg"
          style={styles.submitBtn}
        />
      </ScrollView>
    </KeyboardAvoidingView>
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
    paddingBottom: theme.spacing.xxl,
  },
  label: {
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
    color: theme.colors.textPrimary,
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.xs,
  },
  catPickerScroll: {
    flexDirection: 'row',
    marginBottom: theme.spacing.sm,
  },
  catPill: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.card,
    marginRight: 8,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  catPillSelected: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  catPillText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  catPillTextSelected: {
    color: '#FFFFFF',
  },
  input: {
    backgroundColor: theme.colors.inputBg,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md,
    height: 48,
    fontSize: theme.fontSize.sm,
    color: theme.colors.textPrimary,
  },
  textArea: {
    minHeight: 90,
    paddingVertical: theme.spacing.sm,
    textAlignVertical: 'top',
  },
  row: {
    flexDirection: 'row',
  },
  field: {
    flex: 1,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: theme.colors.card,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.xl,
  },
  switchLabel: {
    fontSize: theme.fontSize.sm,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  switchSubText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  submitBtn: {
    marginTop: theme.spacing.md,
  },
});
