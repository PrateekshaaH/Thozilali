import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../theme';

interface StarRatingProps {
  rating: number; // 0 to 5
  maxStars?: number;
  size?: number;
  interactive?: boolean;
  onRatingChange?: (rating: number) => void;
  showValue?: boolean;
  reviewCount?: number;
}

export const StarRating: React.FC<StarRatingProps> = ({
  rating,
  maxStars = 5,
  size = 16,
  interactive = false,
  onRatingChange,
  showValue = false,
  reviewCount,
}) => {
  const stars = [];

  for (let i = 1; i <= maxStars; i++) {
    let iconName: keyof typeof Ionicons.glyphMap = 'star-outline';
    if (rating >= i) {
      iconName = 'star';
    } else if (rating >= i - 0.5) {
      iconName = 'star-half';
    }

    const starElement = (
      <Ionicons
        key={i}
        name={iconName}
        size={size}
        color={theme.colors.star}
        style={{ marginRight: 2 }}
      />
    );

    if (interactive) {
      stars.push(
        <TouchableOpacity
          key={i}
          activeOpacity={0.7}
          onPress={() => onRatingChange && onRatingChange(i)}
          style={{ padding: 4 }}
        >
          {starElement}
        </TouchableOpacity>
      );
    } else {
      stars.push(starElement);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.starsRow}>{stars}</View>
      {showValue && (
        <Text style={[styles.ratingText, { fontSize: size * 0.85 }]}>
          {rating > 0 ? rating.toFixed(1) : 'New'}
        </Text>
      )}
      {reviewCount !== undefined && (
        <Text style={[styles.reviewCountText, { fontSize: size * 0.85 }]}>
          ({reviewCount})
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingText: {
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginLeft: 6,
  },
  reviewCountText: {
    color: theme.colors.textMuted,
    marginLeft: 4,
  },
});
