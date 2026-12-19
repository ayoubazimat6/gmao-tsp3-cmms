import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';

// Valeurs injectées au build (vite.config.ts) depuis VITE_SUPABASE_* ou les variables de l'intégration Vercel
const url = __SUPABASE_URL__ || undefined;
const key = __SUPABASE_KEY__ || undefined;

export const isConfigured = Boolean(url && key);

// Seule la clé publique est utilisée côté navigateur. La sécurité repose sur RLS.
export const supabase = createClient<Database>(url ?? 'http://localhost:54321', key ?? 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

export type Tables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row'];
export type Inserts<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Insert'];
export type Enums<T extends keyof Database['public']['Enums']> = Database['public']['Enums'][T];
