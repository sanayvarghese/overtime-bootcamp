import { NextResponse } from "next/server";
import { getSessionContext } from "@/server/auth-service";
import { createAdminClient } from "@/server/supabase-admin";
import { getParticipantStalls } from "@/server/participant-stalls";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSessionContext();

  if (!session || session.role !== "participant" || !session.participant) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const admin = createAdminClient();
    const [stalls, pinsRes] = await Promise.all([
      getParticipantStalls(session.participant.id),
      admin
        .from("map_locations")
        .select("id, label, location_type, x_percent, y_percent, stall_id")
        .eq("is_active", true),
    ]);

    return NextResponse.json({
      ok: true,
      stalls,
      pins: pinsRes.data ?? [],
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error ? error.message : "Failed to load stalls.",
      },
      { status: 500 }
    );
  }
}
