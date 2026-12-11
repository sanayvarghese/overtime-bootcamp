import "server-only";
import { createClient as createServerSupabase } from "@/lib/supabase/server";
import { createAdminClient } from "@/server/supabase-admin";
import {
  getActivationMaxAttempts,
  getInternalEmailDomain,
} from "@/lib/env";
import {
  type AppRole,
  type SessionContext,
  type VolunteerPermission,
  getDefaultRouteForRole,
} from "@/lib/types";
import { normalizePassportNumber, normalizePhone } from "@/lib/utils";

const GENERIC_AUTH_ERROR = "Invalid credentials or inactive passport.";
const GENERIC_ACTIVATION_ERROR =
  "Unable to verify details. Please check your Passport Number and Booking ID or phone, or visit the Registration Desk.";

export function buildInternalEmail(participantId: string): string {
  return `${participantId}@${getInternalEmailDomain()}`;
}

async function isRateLimited(
  identifier: string,
  attemptType: "login" | "activate"
): Promise<boolean> {
  const admin = createAdminClient();
  const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const maxAttempts = getActivationMaxAttempts();

  const { count, error } = await admin
    .from("auth_attempts")
    .select("*", { count: "exact", head: true })
    .eq("identifier", identifier)
    .eq("attempt_type", attemptType)
    .eq("succeeded", false)
    .gte("created_at", fifteenMinsAgo);

  if (error) {
    return false;
  }
  return (count ?? 0) >= maxAttempts;
}

async function recordAuthAttempt(
  identifier: string,
  ipAddress: string,
  attemptType: "login" | "activate",
  succeeded: boolean
) {
  const admin = createAdminClient();
  await admin.from("auth_attempts").insert({
    identifier,
    ip_address: ipAddress,
    attempt_type: attemptType,
    succeeded,
  });
}

export async function loginWithPassport(
  rawPassportNumber: string,
  password: string,
  ipAddress: string
) {
  const passportNumber = normalizePassportNumber(rawPassportNumber);
  if (!passportNumber || !password) {
    return { ok: false as const, error: GENERIC_AUTH_ERROR };
  }

  if (await isRateLimited(passportNumber, "login")) {
    return {
      ok: false as const,
      error: "Too many failed attempts. Please wait 15 minutes or visit the Registration Desk.",
    };
  }

  const admin = createAdminClient();

  // Resolve ONLY active passport assignment
  const { data: assignment } = await admin
    .from("passport_assignments")
    .select("participant_id, status")
    .eq("passport_number", passportNumber)
    .eq("status", "active")
    .maybeSingle();

  if (!assignment) {
    await recordAuthAttempt(passportNumber, ipAddress, "login", false);
    return { ok: false as const, error: GENERIC_AUTH_ERROR };
  }

  const { data: participant } = await admin
    .from("participants")
    .select(
      "id, auth_user_id, full_name, phone, phone_norm, must_change_password, activated_at"
    )
    .eq("id", assignment.participant_id)
    .single();

  if (!participant) {
    await recordAuthAttempt(passportNumber, ipAddress, "login", false);
    return { ok: false as const, error: GENERIC_AUTH_ERROR };
  }

  const internalEmail = buildInternalEmail(participant.id);
  const supabase = await createServerSupabase();

  // First-time login: auto-provision Auth account if password matches registered phone
  if (!participant.auth_user_id) {
    const inputPhoneNorm = normalizePhone(password);
    const matchesPhone =
      (participant.phone_norm &&
        inputPhoneNorm.length >= 10 &&
        participant.phone_norm === inputPhoneNorm) ||
      (participant.phone && participant.phone.trim() === password.trim());

    if (!matchesPhone) {
      await recordAuthAttempt(passportNumber, ipAddress, "login", false);
      return { ok: false as const, error: GENERIC_AUTH_ERROR };
    }

    const { data: created, error: createErr } =
      await admin.auth.admin.createUser({
        email: internalEmail,
        password,
        email_confirm: true,
        app_metadata: { role: "participant", participant_id: participant.id },
      });

    if (createErr || !created.user) {
      return { ok: false as const, error: "Unable to sign in. Please contact support." };
    }

    await admin.from("profiles").upsert({
      id: created.user.id,
      full_name: participant.full_name,
      must_change_password: true,
    });

    await admin.from("user_roles").upsert(
      { user_id: created.user.id, role: "participant", is_active: true },
      { onConflict: "user_id" }
    );

    await admin
      .from("participants")
      .update({
        auth_user_id: created.user.id,
        activated_at: new Date().toISOString(),
        must_change_password: true,
      })
      .eq("id", participant.id);
  }

  const { data: signInData, error: signInError } =
    await supabase.auth.signInWithPassword({
      email: internalEmail,
      password,
    });

  if (signInError || !signInData.user) {
    await recordAuthAttempt(passportNumber, ipAddress, "login", false);
    return { ok: false as const, error: GENERIC_AUTH_ERROR };
  }

  // Verify active participant role
  const { data: roleRow } = await admin
    .from("user_roles")
    .select("role, is_active")
    .eq("user_id", signInData.user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (!roleRow || roleRow.role !== "participant") {
    await supabase.auth.signOut();
    return { ok: false as const, error: GENERIC_AUTH_ERROR };
  }

  await recordAuthAttempt(passportNumber, ipAddress, "login", true);

  return {
    ok: true as const,
    role: "participant" as AppRole,
    mustChangePassword: false,
    redirectTo: getDefaultRouteForRole("participant"),
  };
}

export async function activateParticipantAccount(
  rawPassportNumber: string,
  verificationInput: string,
  newPassword: string,
  ipAddress: string
) {
  const passportNumber = normalizePassportNumber(rawPassportNumber);
  const trimmedVerify = verificationInput.trim();

  if (!passportNumber || !trimmedVerify || newPassword.length < 8) {
    return { ok: false as const, error: GENERIC_ACTIVATION_ERROR };
  }

  if (await isRateLimited(passportNumber, "activate")) {
    return {
      ok: false as const,
      error: "Too many activation attempts. Please visit the Registration Desk.",
    };
  }

  const admin = createAdminClient();

  const { data: assignment } = await admin
    .from("passport_assignments")
    .select("participant_id, status")
    .eq("passport_number", passportNumber)
    .eq("status", "active")
    .maybeSingle();

  if (!assignment) {
    await recordAuthAttempt(passportNumber, ipAddress, "activate", false);
    return { ok: false as const, error: GENERIC_ACTIVATION_ERROR };
  }

  const { data: participant } = await admin
    .from("participants")
    .select("id, auth_user_id, full_name, booking_id, phone_norm, activated_at")
    .eq("id", assignment.participant_id)
    .single();

  if (!participant || participant.activated_at) {
    await recordAuthAttempt(passportNumber, ipAddress, "activate", false);
    return { ok: false as const, error: GENERIC_ACTIVATION_ERROR };
  }

  const matchesBooking =
    participant.booking_id &&
    participant.booking_id.trim().toLowerCase() === trimmedVerify.toLowerCase();
  const normalizedInputPhone = normalizePhone(trimmedVerify);
  const matchesPhone =
    participant.phone_norm &&
    normalizedInputPhone.length >= 10 &&
    participant.phone_norm === normalizedInputPhone;

  if (!matchesBooking && !matchesPhone) {
    await recordAuthAttempt(passportNumber, ipAddress, "activate", false);
    return { ok: false as const, error: GENERIC_ACTIVATION_ERROR };
  }

  const internalEmail = buildInternalEmail(participant.id);
  let authUserId = participant.auth_user_id;

  if (!authUserId) {
    const { data: created, error: createErr } =
      await admin.auth.admin.createUser({
        email: internalEmail,
        password: newPassword,
        email_confirm: true,
        app_metadata: { role: "participant", participant_id: participant.id },
      });

    if (createErr || !created.user) {
      return { ok: false as const, error: "Activation failed. Please contact support." };
    }
    authUserId = created.user.id;
  } else {
    const { error: updateErr } = await admin.auth.admin.updateUserById(authUserId, {
      password: newPassword,
    });
    if (updateErr) {
      return { ok: false as const, error: "Activation failed. Please contact support." };
    }
  }

  const nowIso = new Date().toISOString();

  await admin.from("profiles").upsert({
    id: authUserId,
    full_name: participant.full_name,
    must_change_password: false,
  });

  await admin.from("user_roles").upsert(
    {
      user_id: authUserId,
      role: "participant",
      is_active: true,
    },
    { onConflict: "user_id" }
  );

  await admin
    .from("participants")
    .update({
      auth_user_id: authUserId,
      activated_at: nowIso,
      must_change_password: false,
    })
    .eq("id", participant.id);

  await admin.from("audit_logs").insert({
    actor_user_id: authUserId,
    actor_role: "participant",
    action: "participant_activated",
    entity_type: "participant",
    entity_id: participant.id,
    after_state: { passport_number: passportNumber, activated_at: nowIso },
  });

  await recordAuthAttempt(passportNumber, ipAddress, "activate", true);

  // Sign the participant in immediately
  const supabase = await createServerSupabase();
  await supabase.auth.signInWithPassword({
    email: internalEmail,
    password: newPassword,
  });

  return {
    ok: true as const,
    redirectTo: getDefaultRouteForRole("participant"),
  };
}

export async function loginStaff(
  rawEmail: string,
  password: string,
  ipAddress: string
) {
  const email = rawEmail.trim().toLowerCase();
  if (!email || !password) {
    return { ok: false as const, error: "Email and password are required." };
  }

  if (await isRateLimited(email, "login")) {
    return {
      ok: false as const,
      error: "Too many failed login attempts. Please wait 15 minutes.",
    };
  }

  const supabase = await createServerSupabase();
  const { data: signInData, error: signInError } =
    await supabase.auth.signInWithPassword({
      email,
      password,
    });

  if (signInError || !signInData.user) {
    await recordAuthAttempt(email, ipAddress, "login", false);
    return { ok: false as const, error: "Invalid email or password." };
  }

  const admin = createAdminClient();
  const { data: roleRow } = await admin
    .from("user_roles")
    .select("role, is_active, revoked_at")
    .eq("user_id", signInData.user.id)
    .maybeSingle();

  if (!roleRow || roleRow.role === "participant") {
    await supabase.auth.signOut();
    return {
      ok: false as const,
      error: "No staff role assigned to this account.",
    };
  }

  if (!roleRow.is_active) {
    await supabase.auth.signOut();
    return {
      ok: false as const,
      error: roleRow.revoked_at
        ? "Your staff access has been revoked by an organiser."
        : "Your volunteer account is pending organiser approval.",
    };
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("must_change_password")
    .eq("id", signInData.user.id)
    .maybeSingle();

  await recordAuthAttempt(email, ipAddress, "login", true);

  const role = roleRow.role as AppRole;
  const mustChangePassword = profile?.must_change_password ?? false;

  return {
    ok: true as const,
    role,
    mustChangePassword,
    redirectTo: mustChangePassword
      ? "/password-recovery?firstLogin=1"
      : getDefaultRouteForRole(role),
  };
}

export async function changeCurrentPassword(newPassword: string) {
  if (newPassword.length < 8) {
    return { ok: false as const, error: "Password must be at least 8 characters." };
  }

  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false as const, error: "Not authenticated." };
  }

  const { error: updateAuthErr } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (updateAuthErr) {
    return { ok: false as const, error: updateAuthErr.message };
  }

  const admin = createAdminClient();
  await admin
    .from("profiles")
    .update({ must_change_password: false })
    .eq("id", user.id);

  await admin
    .from("participants")
    .update({ must_change_password: false, activated_at: new Date().toISOString() })
    .eq("auth_user_id", user.id);

  return { ok: true as const };
}

export async function getSessionContext(): Promise<SessionContext | null> {
  const supabase = await createServerSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const admin = createAdminClient();

  const { data: roleRow } = await admin
    .from("user_roles")
    .select("role, is_active")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (!roleRow) return null;

  const role = roleRow.role as AppRole;

  const [{ data: profile }, { data: perms }] = await Promise.all([
    admin
      .from("profiles")
      .select("full_name, must_change_password")
      .eq("id", user.id)
      .maybeSingle(),
    role === "volunteer"
      ? admin
          .from("volunteer_permissions")
          .select("permission")
          .eq("user_id", user.id)
      : Promise.resolve({ data: [] as { permission: string }[] }),
  ]);

  let participantData: SessionContext["participant"] | undefined;
  let mustChangePassword = profile?.must_change_password ?? false;
  let fullName = profile?.full_name || user.email || "User";

  if (role === "participant") {
    const { data: p } = await admin
      .from("participants")
      .select(
        "id, registration_id, booking_id, current_passport, college, phone, full_name, activated_at, must_change_password"
      )
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (p) {
      fullName = p.full_name;
      mustChangePassword = p.must_change_password;
      participantData = {
        id: p.id,
        registrationId: p.registration_id,
        bookingId: p.booking_id,
        currentPassport: p.current_passport,
        college: p.college,
        phone: p.phone,
        activatedAt: p.activated_at,
      };
    }
  }

  return {
    userId: user.id,
    role,
    volunteerPermissions: (perms ?? []).map(
      (r) => r.permission as VolunteerPermission
    ),
    fullName,
    mustChangePassword,
    participant: participantData,
  };
}
