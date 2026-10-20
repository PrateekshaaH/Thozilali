import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import {
  useFonts,
  PlayfairDisplay_700Bold,
  PlayfairDisplay_600SemiBold,
  PlayfairDisplay_400Regular,
} from '@expo-google-fonts/playfair-display';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { theme } from '../theme';
import { useAuth } from '../auth/AuthContext';

import {
  AuthStackParamList,
  CustomerTabParamList,
  CustomerStackParamList,
  ProviderTabParamList,
  ProviderStackParamList,
} from './types';

// Auth Screens
import { WelcomeScreen } from '../screens/auth/WelcomeScreen';
import { PhoneScreen } from '../screens/auth/PhoneScreen';
import { SignupScreen } from '../screens/auth/SignupScreen';
import { OTPScreen } from '../screens/auth/OTPScreen';

// Customer Screens
import { HomeScreen } from '../screens/customer/HomeScreen';
import { CategoryResultsScreen } from '../screens/customer/CategoryResultsScreen';
import { ProviderDetailScreen } from '../screens/customer/ProviderDetailScreen';
import { BookingFormScreen } from '../screens/customer/BookingFormScreen';
import { CustomerBookingsScreen } from '../screens/customer/CustomerBookingsScreen';
import { CustomerProfileScreen } from '../screens/customer/CustomerProfileScreen';

// Provider Screens
import { ProviderRequestsScreen } from '../screens/provider/ProviderRequestsScreen';
import { ProviderJobsScreen } from '../screens/provider/ProviderJobsScreen';
import { ProviderProfileScreen } from '../screens/provider/ProviderProfileScreen';
import { CreateEditProfileScreen } from '../screens/provider/CreateEditProfileScreen';
import { ProviderRatingsScreen } from '../screens/provider/ProviderRatingsScreen';

// Common Screens
import { BookingDetailScreen } from '../screens/common/BookingDetailScreen';
import { HelpScreen } from '../screens/common/HelpScreen';
import { LegalScreen } from '../screens/common/LegalScreen';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const CustomerTab = createBottomTabNavigator<CustomerTabParamList>();
const CustomerStack = createNativeStackNavigator<CustomerStackParamList>();
const ProviderTab = createBottomTabNavigator<ProviderTabParamList>();
const ProviderStack = createNativeStackNavigator<ProviderStackParamList>();

// Customer Tab Navigator
const CustomerTabNavigator = () => {
  const insets = useSafeAreaInsets();
  return (
    <CustomerTab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textMuted,
        tabBarStyle: {
          backgroundColor: theme.colors.card,
          borderTopColor: theme.colors.border,
          height: 84 + insets.bottom,
          paddingBottom: insets.bottom,
          paddingTop: 0,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
      }}
    >
      <CustomerTab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{
          tabBarLabel: 'Home',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={size} color={color} />
          ),
        }}
      />
      <CustomerTab.Screen
        name="BookingsTab"
        component={CustomerBookingsScreen}
        options={{
          tabBarLabel: 'Bookings',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'calendar' : 'calendar-outline'} size={size} color={color} />
          ),
        }}
      />
      <CustomerTab.Screen
        name="ProfileTab"
        component={CustomerProfileScreen}
        options={{
          tabBarLabel: 'Profile',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={size} color={color} />
          ),
        }}
      />
    </CustomerTab.Navigator>
  );
};

// Customer Main Navigator
const CustomerNavigator = () => (
  <CustomerStack.Navigator screenOptions={{ headerShown: false }}>
    <CustomerStack.Screen name="CustomerTabs" component={CustomerTabNavigator} />
    <CustomerStack.Screen name="CategoryResults" component={CategoryResultsScreen} />
    <CustomerStack.Screen name="ProviderDetail" component={ProviderDetailScreen} />
    <CustomerStack.Screen name="BookingForm" component={BookingFormScreen} />
    <CustomerStack.Screen name="BookingDetail" component={BookingDetailScreen} />
    <CustomerStack.Screen name="Help" component={HelpScreen} />
    <CustomerStack.Screen name="Legal" component={LegalScreen} />
  </CustomerStack.Navigator>
);

// Provider Tab Navigator
const ProviderTabNavigator = () => {
  const insets = useSafeAreaInsets();
  return (
    <ProviderTab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textMuted,
        tabBarStyle: {
          backgroundColor: theme.colors.card,
          borderTopColor: theme.colors.border,
          height: 84 + insets.bottom,
          paddingBottom: insets.bottom,
          paddingTop: 0,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '600',
        },
      }}
    >
      <ProviderTab.Screen
        name="RequestsTab"
        component={ProviderRequestsScreen}
        options={{
          tabBarLabel: 'Requests',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'notifications' : 'notifications-outline'} size={size} color={color} />
          ),
        }}
      />
      <ProviderTab.Screen
        name="JobsTab"
        component={ProviderJobsScreen}
        options={{
          tabBarLabel: 'Jobs',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'briefcase' : 'briefcase-outline'} size={size} color={color} />
          ),
        }}
      />
      <ProviderTab.Screen
        name="ProfileTab"
        component={ProviderProfileScreen}
        options={{
          tabBarLabel: 'Profile',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={size} color={color} />
          ),
        }}
      />
    </ProviderTab.Navigator>
  );
};

// Provider Main Navigator
const ProviderNavigator = () => (
  <ProviderStack.Navigator screenOptions={{ headerShown: false }}>
    <ProviderStack.Screen name="ProviderTabs" component={ProviderTabNavigator} />
    <ProviderStack.Screen name="CreateEditProfile" component={CreateEditProfileScreen} />
    <ProviderStack.Screen name="BookingDetail" component={BookingDetailScreen} />
    <ProviderStack.Screen name="RatingsReviews" component={ProviderRatingsScreen} />
    <ProviderStack.Screen name="Help" component={HelpScreen} />
    <ProviderStack.Screen name="Legal" component={LegalScreen} />
  </ProviderStack.Navigator>
);

// Auth Navigator
const AuthNavigator = () => (
  <AuthStack.Navigator screenOptions={{ headerShown: false }}>
    <AuthStack.Screen name="Welcome" component={WelcomeScreen} />
    <AuthStack.Screen name="Phone" component={PhoneScreen} />
    <AuthStack.Screen name="Signup" component={SignupScreen} />
    <AuthStack.Screen name="OTP" component={OTPScreen} />
    <AuthStack.Screen name="Legal" component={LegalScreen} />
  </AuthStack.Navigator>
);

export const AppNavigator = () => {
  const { user, token, isLoading: isAuthLoading } = useAuth();

  const [fontsLoaded] = useFonts({
    PlayfairDisplay_700Bold,
    PlayfairDisplay_600SemiBold,
    PlayfairDisplay_400Regular,
  });

  // Show nothing until fonts and auth state are loaded (as required by prompt)
  if (isAuthLoading || !fontsLoaded) {
    return null;
  }

  const isProvider = user?.user_type === 'provider';

  return (
    <NavigationContainer documentTitle={{ formatter: () => 'Thozilali' }}>
      {!token || !user ? (
        <AuthNavigator />
      ) : isProvider ? (
        <ProviderNavigator />
      ) : (
        <CustomerNavigator />
      )}
    </NavigationContainer>
  );
};
