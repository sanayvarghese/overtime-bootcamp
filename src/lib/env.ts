export function getSupabaseUrl(): string {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URI ||
    "";
  if (!url) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URI");
  }
  return url.trim();
}

export function getSupabaseAnonKey(): string {
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLIC_KEY ||
    "";
  if (!key) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_ANON_KEY or SUPABASE_PUBLIC_KEY");
  }
  return key.trim();
}

export function getSupabaseServiceKey(): string {
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    "";
  if (!key) {
    throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY or SUPABASE_SECRET_KEY");
  }
  return key.trim();
}

export function getInternalEmailDomain(): string {
  return (process.env.INTERNAL_EMAIL_DOMAIN || "internal.overtime26.local").trim();
}

export function getActivationMaxAttempts(): number {
  const parsed = Number(process.env.ACTIVATION_MAX_ATTEMPTS || "5");
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 5;
}
