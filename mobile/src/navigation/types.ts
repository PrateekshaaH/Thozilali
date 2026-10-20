import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { CompositeScreenProps } from '@react-navigation/native';

export type AuthStackParamList = {
  Welcome: undefined;
  Phone: { phone_number?: string } | undefined;
  Signup: { phone_number?: string } | undefined;
  OTP: {
    phone_number: string;
    dev_otp?: string;
    full_name?: string;
    user_type?: string;
    email?: string;
    delivery?: string;
    masked_email?: string;
  };
  Legal: { type: 'terms' | 'privacy' };
};

export type CustomerTabParamList = {
  HomeTab: undefined;
  BookingsTab: undefined;
  ProfileTab: undefined;
};

export type CustomerStackParamList = {
  CustomerTabs: undefined;
  CategoryResults: { category_id?: string; category_name?: string; query?: string };
  ProviderDetail: { profile_id: string };
  BookingForm: {
    provider_id: string;
    profile_id: string;
    provider_name: string;
    title: string;
    rate: number;
  };
  BookingDetail: { booking_id: string };
  Help: undefined;
  Legal: { type: 'terms' | 'privacy' };
};

export type ProviderTabParamList = {
  RequestsTab: undefined;
  JobsTab: undefined;
  ProfileTab: undefined;
};

export type ProviderStackParamList = {
  ProviderTabs: undefined;
  CreateEditProfile: { profile?: any };
  BookingDetail: { booking_id: string };
  RatingsReviews: undefined;
  Help: undefined;
  Legal: { type: 'terms' | 'privacy' };
};

export type LegalScreenProps = NativeStackScreenProps<
  AuthStackParamList & CustomerStackParamList & ProviderStackParamList,
  'Legal'
>;

export type HelpScreenProps = NativeStackScreenProps<
  CustomerStackParamList & ProviderStackParamList,
  'Help'
>;

// Screen Props Types
export type HomeScreenProps = CompositeScreenProps<
  BottomTabScreenProps<CustomerTabParamList, 'HomeTab'>,
  NativeStackScreenProps<CustomerStackParamList>
>;

export type CustomerBookingsScreenProps = CompositeScreenProps<
  BottomTabScreenProps<CustomerTabParamList, 'BookingsTab'>,
  NativeStackScreenProps<CustomerStackParamList>
>;

export type CustomerProfileScreenProps = CompositeScreenProps<
  BottomTabScreenProps<CustomerTabParamList, 'ProfileTab'>,
  NativeStackScreenProps<CustomerStackParamList>
>;

export type ProviderRequestsScreenProps = CompositeScreenProps<
  BottomTabScreenProps<ProviderTabParamList, 'RequestsTab'>,
  NativeStackScreenProps<ProviderStackParamList>
>;

export type ProviderJobsScreenProps = CompositeScreenProps<
  BottomTabScreenProps<ProviderTabParamList, 'JobsTab'>,
  NativeStackScreenProps<ProviderStackParamList>
>;

export type ProviderProfileScreenProps = CompositeScreenProps<
  BottomTabScreenProps<ProviderTabParamList, 'ProfileTab'>,
  NativeStackScreenProps<ProviderStackParamList>
>;
