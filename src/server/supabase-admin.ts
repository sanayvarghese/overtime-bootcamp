import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseServiceKey, getSupabaseUrl } from "@/lib/env";

/**
 * Strictly server-only Supabase admin client using the secret/service-role key.
 * Never import this file in client components or browser bundles.
 */
export function createAdminClient() {
  return createClient(getSupabaseUrl(), getSupabaseServiceKey(), {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
