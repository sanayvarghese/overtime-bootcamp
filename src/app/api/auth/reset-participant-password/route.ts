import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/server/auth-service";
import { createAdminClient } from "@/server/supabase-admin";

const schema = z.object({
  participantId: z.string().uuid(),
});

export async function POST(req: NextRequest) {
  const session = await getSessionContext();
  if (
    !session ||
    (session.role !== "organiser" &&
      !(
        session.role === "volunteer" &&
        session.volunteerPermissions.includes("registration")
      ))
  ) {
    return NextResponse.json(
      { ok: false, error: "Unauthorised" },
      { status: 403 }
    );
  }

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid participant ID." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: part } = await admin
    .from("participants")
    .select("id, auth_user_id, phone, phone_norm, full_name")
    .eq("id", parsed.data.participantId)
    .single();

  if (!part) {
    return NextResponse.json(
      { ok: false, error: "Participant not found." },
      { status: 404 }
    );
  }

  const resetPwd = part.phone_norm || part.phone?.trim();
  if (!resetPwd) {
    return NextResponse.json(
      { ok: false, error: "Participant has no phone number on record." },
      { status: 400 }
    );
  }

  if (part.auth_user_id) {
    const { error } = await admin.auth.admin.updateUserById(part.auth_user_id, {
      password: resetPwd,
    });
    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 400 }
      );
    }
  }

  await admin.from("audit_logs").insert({
    actor_user_id: session.userId,
    actor_role: session.role,
    action: "participant_password_reset_to_phone",
    entity_type: "participant",
    entity_id: part.id,
  });

  return NextResponse.json({
    ok: true,
    message: `Password for ${part.full_name} reset to their registered phone number.`,
  });
}
