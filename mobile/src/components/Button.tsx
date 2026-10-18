import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
  StyleProp,
  TouchableOpacityProps,
} from 'react-native';
import { theme } from '../theme';

interface ButtonProps extends TouchableOpacityProps {
  title: string;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: TextStyle;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = true,
  icon,
  style,
  textStyle,
  onPress,
  ...rest
}) => {
  const isInteractive = !disabled && !loading;

  const getContainerStyle = (): ViewStyle => {
    let base: ViewStyle = {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radius.md,
    };

    if (fullWidth) {
      base.width = '100%';
    }

    // Size
    switch (size) {
      case 'sm':
        base.paddingVertical = 8;
        base.paddingHorizontal = 12;
        break;
      case 'lg':
        base.paddingVertical = 16;
        base.paddingHorizontal = 24;
        break;
      case 'md':
      default:
        base.paddingVertical = 12;
        base.paddingHorizontal = 18;
        break;
    }

    // Variant
    switch (variant) {
      case 'secondary':
        base.backgroundColor = theme.colors.surface;
        base.borderWidth = 1;
        base.borderColor = theme.colors.border;
        break;
      case 'outline':
        base.backgroundColor = 'transparent';
        base.borderWidth = 1.5;
        base.borderColor = theme.colors.primary;
        break;
      case 'ghost':
        base.backgroundColor = 'transparent';
        break;
      case 'danger':
        base.backgroundColor = theme.colors.error;
        break;
      case 'primary':
      default:
        base.backgroundColor = theme.colors.primary;
        break;
    }

    if (disabled) {
      base.opacity = 0.5;
    }

    return base;
  };

  const getTextStyle = (): TextStyle => {
    let base: TextStyle = {
      fontSize: size === 'sm' ? theme.fontSize.sm : size === 'lg' ? theme.fontSize.lg : theme.fontSize.md,
      fontWeight: '600',
      textAlign: 'center',
    };

    switch (variant) {
      case 'secondary':
        base.color = theme.colors.textPrimary;
        break;
      case 'outline':
        base.color = theme.colors.primary;
        break;
      case 'ghost':
        base.color = theme.colors.primary;
        break;
      case 'danger':
      case 'primary':
      default:
        base.color = '#FFFFFF';
        break;
    }

    return base;
  };

  const spinnerColor = variant === 'outline' || variant === 'ghost' || variant === 'secondary'
    ? theme.colors.primary
    : '#FFFFFF';

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      disabled={!isInteractive}
      onPress={onPress}
      style={[getContainerStyle(), style]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator size="small" color={spinnerColor} style={{ marginRight: title ? 8 : 0 }} />
      ) : icon ? (
        <>{icon}</>
      ) : null}
      <Text style={[getTextStyle(), textStyle]}>{title}</Text>
    </TouchableOpacity>
  );
};
