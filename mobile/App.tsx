import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './src/auth/AuthContext';
import { ToastProvider } from './src/context/ToastContext';
import { AppNavigator } from './src/navigation/AppNavigator';
import { theme } from './src/theme';

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ToastProvider>
          <StatusBar style="dark" />
          <View style={styles.webPageWrapper}>
            <View style={styles.webContainer}>
              <AppNavigator />
            </View>
          </View>
        </ToastProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  webPageWrapper: {
    flex: 1,
    backgroundColor: theme.colors.background,
    ...(Platform.OS === 'web'
      ? ({
          height:
            typeof window !== 'undefined' && window.CSS?.supports?.('height', '100dvh')
              ? '100dvh'
              : '100vh',
          overflow: 'hidden',
        } as any)
      : {}),
  },
  webContainer: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 480 : undefined,
    alignSelf: 'center',
    backgroundColor: theme.colors.background,
    ...(Platform.OS === 'web'
      ? ({
          height:
            typeof window !== 'undefined' && window.CSS?.supports?.('height', '100dvh')
              ? '100dvh'
              : '100vh',
          overflow: 'hidden',
        } as any)
      : {}),
  },
});
