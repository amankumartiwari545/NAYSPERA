import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();

let client = null;
let warning = null;

const missingConfig = [
  !supabaseUrl && 'EXPO_PUBLIC_SUPABASE_URL',
  !supabaseAnonKey && 'EXPO_PUBLIC_SUPABASE_ANON_KEY',
].filter(Boolean);

if (missingConfig.length > 0) {
  warning = `Account services are not configured yet. Missing ${missingConfig.join(
    ' and ',
  )} in this app bundle.`;
} else {
  try {
    client = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    });
  } catch (error) {
    console.warn('Supabase configuration is invalid.', error);
    warning = 'Account services are temporarily unavailable because the Supabase configuration is invalid.';
  }
}

export const supabase = client;
export const supabaseConfigWarning = warning;
