import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';

const url =
  process.env.EXPO_PUBLIC_SUPABASE_URL ??
  (Constants.expoConfig?.extra?.supabaseUrl as string | undefined) ??
  '';

const anonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
  (Constants.expoConfig?.extra?.supabaseAnonKey as string | undefined) ??
  '';

if (!url || !anonKey) {
  console.warn(
    '[ParqApp] Falta configurar EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY',
  );
}

export const supabase = createClient(url, anonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          phone: string | null;
        };
      };
      parking_lots: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          address: string;
          city: string | null;
          phone: string | null;
          schedule: Record<string, { open: string; close: string; closed: boolean }>;
          timezone: string;
          currency: string;
          capacity_cars: number;
          capacity_motorcycles: number;
          is_active: boolean;
        };
      };
      rates: {
        Row: {
          id: string;
          parking_lot_id: string;
          vehicle_type: 'car' | 'motorcycle';
          unit: 'hour' | 'day' | 'minute';
          amount: number;
          grace_minutes: number;
          minimum_units: number;
        };
      };
      vehicle_logs: {
        Row: {
          id: string;
          parking_lot_id: string;
          license_plate: string;
          customer_phone: string;
          vehicle_type: 'car' | 'motorcycle';
          entry_time: string;
          exit_time: string | null;
          amount_charged: number | null;
          status: 'inside' | 'completed';
          whatsapp_entry_sent: boolean;
          whatsapp_exit_sent: boolean;
        };
      };
    };
  };
};
