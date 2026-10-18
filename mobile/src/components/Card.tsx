import React from 'react';
import { View, StyleSheet, TouchableOpacity, ViewStyle, TouchableOpacityProps } from 'react-native';
import { theme } from '../theme';

interface CardProps extends TouchableOpacityProps {
  children: React.ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
  variant?: 'elevated' | 'outlined' | 'flat';
}

export const Card: React.FC<CardProps> = ({
  children,
  style,
  onPress,
  variant = 'elevated',
  ...rest
}) => {
  const getCardStyle = (): ViewStyle => {
    let base: ViewStyle = {
      backgroundColor: theme.colors.card,
      borderRadius: theme.radius.lg,
      padding: theme.spacing.md,
      borderWidth: 1,
      borderColor: theme.colors.cardBorder,
    };

    if (variant === 'elevated') {
      return {
        ...base,
        ...theme.shadows.sm,
      };
    } else if (variant === 'flat') {
      return {
        ...base,
        backgroundColor: theme.colors.surface,
        borderColor: theme.colors.border,
      };
    }

    return base;
  };

  if (onPress) {
    return (
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={onPress}
        style={[getCardStyle(), style]}
        {...rest}
      >
        {children}
      </TouchableOpacity>
    );
  }

  return <View style={[getCardStyle(), style]}>{children}</View>;
};
