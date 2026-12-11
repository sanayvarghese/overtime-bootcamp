import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/server/supabase-admin";

const signupSchema = z.object({
  fullName: z.string().min(2, "Full name is required."),
  email: z.string().email("Valid email is required."),
  phone: z.string().optional(),
  station: z.string().optional(),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error:
            parsed.error.issues[0]?.message ||
            "Please fill in all required fields.",
        },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const fullName = parsed.data.fullName.trim();
    const phone = parsed.data.phone?.trim() || null;
    const station = parsed.data.station?.trim() || null;

    const admin = createAdminClient();

    const { data: created, error: createErr } =
      await admin.auth.admin.createUser({
        email,
        password: parsed.data.password,
        email_confirm: true,
        app_metadata: { role: "volunteer" },
      });

    if (createErr || !created.user) {
      return NextResponse.json(
        {
          ok: false,
          error:
            createErr?.message ||
            "Unable to create account. Email may already be registered.",
        },
        { status: 400 }
      );
    }

    const userId = created.user.id;

    await admin.from("profiles").upsert({
      id: userId,
      full_name: fullName,
      email,
      phone,
      is_active: false,
      must_change_password: false,
    });

    await admin.from("user_roles").upsert(
      {
        user_id: userId,
        role: "volunteer",
        is_active: false,
      },
      { onConflict: "user_id" }
    );

    await admin.from("volunteers").upsert(
      {
        user_id: userId,
        full_name: fullName,
        email,
        phone,
        assigned_station: station,
        is_active: false,
      },
      { onConflict: "user_id" }
    );

    await admin.from("audit_logs").insert({
      actor_user_id: userId,
      actor_role: "volunteer",
      action: "volunteer_signup_requested",
      entity_type: "volunteer",
      entity_id: userId,
      after_state: { full_name: fullName, email, station },
    });

    return NextResponse.json({
      ok: true,
      message:
        "Account created. Please wait for an organiser to approve your request and assign your role.",
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unexpected error during volunteer signup." },
      { status: 500 }
    );
  }
}
