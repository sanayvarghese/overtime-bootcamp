import "dotenv/config";
import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });

import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URI;
const SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
const INTERNAL_DOMAIN =
  process.env.INTERNAL_EMAIL_DOMAIN || "internal.overtime26.local";

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("Missing Supabase URL or Service Role Key in .env / .env.local");
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function ensureAuthUser(
  email: string,
  password: string,
  fullName: string,
  role: "organiser" | "volunteer" | "judge" | "participant",
  mustChangePassword = false
): Promise<string> {
  const { data: listData } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });

  const existing = listData?.users?.find(
    (u) => u.email?.toLowerCase() === email.toLowerCase()
  );

  let userId: string;
  if (existing) {
    userId = existing.id;
  } else {
    const { data: created, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      app_metadata: { role },
    });
    if (error || !created.user) {
      throw new Error(`Failed to create user ${email}: ${error?.message}`);
    }
    userId = created.user.id;
  }

  await admin.from("profiles").upsert({
    id: userId,
    full_name: fullName,
    email: role === "participant" ? null : email,
    must_change_password: mustChangePassword,
  });

  await admin
    .from("user_roles")
    .upsert({ user_id: userId, role, is_active: true }, { onConflict: "user_id" });

  return userId;
}

async function main() {
  console.log("Seeding OVERTIME 2026 development data...");

  // 1. Organiser
  await ensureAuthUser(
    "admin@overtime26.dev",
    "OvertimeAdmin#2026",
    "Arjun Menon (Organiser)",
    "organiser",
    false
  );
  console.log("  Organiser: admin@overtime26.dev / OvertimeAdmin#2026");

  // 2. Volunteers
  const v1Id = await ensureAuthUser(
    "reg.volunteer@overtime26.dev",
    "Volunteer#2026",
    "Sneha Nair (Registration Volunteer)",
    "volunteer",
    false
  );
  await admin.from("volunteers").upsert(
    {
      user_id: v1Id,
      full_name: "Sneha Nair (Registration Volunteer)",
      email: "reg.volunteer@overtime26.dev",
      assigned_station: "Registration Desk",
    },
    { onConflict: "user_id" }
  );
  await admin
    .from("volunteer_permissions")
    .upsert(
      { user_id: v1Id, permission: "registration" },
      { onConflict: "user_id,permission" }
    );

  const v2Id = await ensureAuthUser(
    "stall.volunteer@overtime26.dev",
    "Volunteer#2026",
    "Rahul Krishnan (Carnival & Workshop Volunteer)",
    "volunteer",
    false
  );
  await admin.from("volunteers").upsert(
    {
      user_id: v2Id,
      full_name: "Rahul Krishnan (Carnival & Workshop Volunteer)",
      email: "stall.volunteer@overtime26.dev",
      assigned_station: "Stall 1 & Workshop 1",
    },
    { onConflict: "user_id" }
  );
  await admin.from("volunteer_permissions").upsert(
    [
      { user_id: v2Id, permission: "stall" },
      { user_id: v2Id, permission: "workshop" },
    ],
    { onConflict: "user_id,permission" }
  );
  console.log(
    "  Volunteers: reg.volunteer@overtime26.dev, stall.volunteer@overtime26.dev / Volunteer#2026"
  );

  // 3. Judges
  const j1Id = await ensureAuthUser(
    "judge1@overtime26.dev",
    "Judge#2026",
    "Dr. Meera Thomas (Judge)",
    "judge",
    false
  );
  await admin.from("judges").upsert(
    {
      user_id: j1Id,
      full_name: "Dr. Meera Thomas (Judge)",
      email: "judge1@overtime26.dev",
      organisation: "RSET AI Lab",
    },
    { onConflict: "user_id" }
  );
  console.log("  Judge: judge1@overtime26.dev / Judge#2026");

  // 4. Passport Inventory (OVT26-00001 .. OVT26-00020)
  const passports = Array.from({ length: 20 }, (_, i) => ({
    passport_number: `OVT26-${String(i + 1).padStart(5, "0")}`,
    status: "available" as const,
    batch_label: "DEV-BATCH-1",
  }));
  await admin
    .from("passports")
    .upsert(passports, { onConflict: "passport_number", ignoreDuplicates: true });

  // 5. Sample Participants (3 with pre-assigned passports, 2 awaiting passport)
  const sampleParticipants = [
    {
      registration_id: "REG-0001",
      booking_id: "BK-1001",
      full_name: "Aarav Sharma",
      email: "aarav@example.edu",
      phone: "9876543210",
      phone_norm: "9876543210",
      college: "RSET Kochi",
      assignPassport: "OVT26-00001",
      preActivate: true,
    },
    {
      registration_id: "REG-0002",
      booking_id: "BK-1002",
      full_name: "Diya Pillai",
      email: "diya@example.edu",
      phone: "9876543211",
      phone_norm: "9876543211",
      college: "CET Trivandrum",
      assignPassport: "OVT26-00002",
      preActivate: false, // Ready to test /activate flow!
    },
    {
      registration_id: "REG-0003",
      booking_id: "BK-1003",
      full_name: "Karthik Varma",
      email: "karthik@example.edu",
      phone: "9876543212",
      phone_norm: "9876543212",
      college: "MEC Kochi",
      assignPassport: "OVT26-00003",
      preActivate: true, // Activated with phone as initial password -> forces password change on 1st login
    },
    {
      registration_id: "REG-0004",
      booking_id: "BK-1004",
      full_name: "Neha Mathew",
      email: "neha@example.edu",
      phone: "9876543213",
      phone_norm: "9876543213",
      college: "CUSAT",
      assignPassport: null,
      preActivate: false,
    },
    {
      registration_id: "REG-0005",
      booking_id: "BK-1005",
      full_name: "Rohan Das",
      email: "rohan@example.edu",
      phone: "9876543214",
      phone_norm: "9876543214",
      college: "NIT Calicut",
      assignPassport: null,
      preActivate: false,
    },
  ];

  for (const sp of sampleParticipants) {
    const { data: existingP } = await admin
      .from("participants")
      .select("id")
      .eq("registration_id", sp.registration_id)
      .maybeSingle();

    let participantId = existingP?.id;
    if (!participantId) {
      const { data: inserted, error: insErr } = await admin
        .from("participants")
        .insert({
          registration_id: sp.registration_id,
          booking_id: sp.booking_id,
          full_name: sp.full_name,
          email: sp.email,
          phone: sp.phone,
          phone_norm: sp.phone_norm,
          college: sp.college,
          current_passport: sp.assignPassport,
          must_change_password: sp.preActivate && sp.registration_id === "REG-0003",
        })
        .select("id")
        .single();
      if (insErr) throw insErr;
      participantId = inserted.id;
    }

    if (sp.assignPassport) {
      const { data: existingAssign } = await admin
        .from("passport_assignments")
        .select("id")
        .eq("passport_number", sp.assignPassport)
        .maybeSingle();

      if (!existingAssign) {
        await admin.from("passport_assignments").insert({
          participant_id: participantId,
          passport_number: sp.assignPassport,
          status: "active",
        });
        await admin
          .from("passports")
          .update({ status: "assigned" })
          .eq("passport_number", sp.assignPassport);
      }
    }

    if (sp.preActivate) {
      const internalEmail = `${participantId}@${INTERNAL_DOMAIN}`;
      const initialPwd =
        sp.registration_id === "REG-0001" ? "Participant#2026" : sp.phone_norm;
      const mustChange = sp.registration_id === "REG-0003";
      const authId = await ensureAuthUser(
        internalEmail,
        initialPwd,
        sp.full_name,
        "participant",
        mustChange
      );
      await admin
        .from("participants")
        .update({
          auth_user_id: authId,
          activated_at: new Date().toISOString(),
          must_change_password: mustChange,
        })
        .eq("id", participantId);
    }
  }

  console.log("  Participants seeded:");
  console.log("    - OVT26-00001 / Participant#2026 (Active)");
  console.log("    - OVT26-00002 + phone 9876543211 or BK-1002 (Ready for /activate)");
  console.log("    - OVT26-00003 / 9876543212 (1st-login forced password change)");
  console.log("    - REG-0004, REG-0005 (Unassigned, ready for Stage 2 registration)");
  console.log("Done!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
