import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { theme } from '../theme';

interface StatusBadgeProps {
  status: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const normalized = (status || '').toLowerCase();

  const getConfig = () => {
    switch (normalized) {
      case 'pending':
        return {
          label: 'Pending',
          bg: '#FFF8E1',
          text: '#B78103',
          border: '#FFE082',
        };
      case 'accepted':
        return {
          label: 'Accepted',
          bg: '#E3F2FD',
          text: '#1565C0',
          border: '#90CAF9',
        };
      case 'in_progress':
        return {
          label: 'In Progress',
          bg: 'rgba(122, 31, 61, 0.1)',
          text: '#7A1F3D',
          border: 'rgba(122, 31, 61, 0.3)',
        };
      case 'completed':
        return {
          label: 'Completed',
          bg: '#E8F5E9',
          text: '#2E7D32',
          border: '#A5D6A7',
        };
      case 'paid':
        return {
          label: 'Paid',
          bg: '#E8F5E9',
          text: '#1B5E20',
          border: '#81C784',
        };
      case 'cancelled':
        return {
          label: 'Cancelled',
          bg: '#F5F5F5',
          text: '#616161',
          border: '#E0E0E0',
        };
      case 'rejected':
        return {
          label: 'Rejected',
          bg: '#FFEBEE',
          text: '#C62828',
          border: '#EF9A9A',
        };
      default:
        return {
          label: status,
          bg: '#F5F5F5',
          text: '#424242',
          border: '#E0E0E0',
        };
    }
  };

  const config = getConfig();

  return (
    <View style={[styles.badge, { backgroundColor: config.bg, borderColor: config.border }]}>
      <Text style={[styles.badgeText, { color: config.text }]}>{config.label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
});
