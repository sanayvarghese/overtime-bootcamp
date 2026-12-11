import "server-only";
import { createAdminClient } from "@/server/supabase-admin";
import type { ParticipantStall } from "@/lib/carnival-types";

interface CompletionRow {
  stall_id: string;
  points_awarded: number;
  recorded_at: string;
  performance_tiers: { label: string } | null;
}

export async function getParticipantStalls(
  participantId: string
): Promise<ParticipantStall[]> {
  const admin = createAdminClient();

  const [stallsRes, assignmentsRes, completionsRes] = await Promise.all([
    admin
      .from("stalls")
      .select(
        "id, stall_number, role_title, description, challenge_overview, prerequisites, required_equipment, session_timing, batch_duration_minutes, sponsor_name, sponsor_logo_url, stall_live_status(status, next_batch_at)"
      )
      .eq("is_active", true)
      .order("stall_number"),
    admin.from("stall_assignments").select("stall_id, volunteer_user_id"),
    admin
      .from("carnival_completions")
      .select("stall_id, points_awarded, recorded_at, performance_tiers(label)")
      .eq("participant_id", participantId)
      .eq("status", "active"),
  ]);

  if (stallsRes.error) {
    throw new Error(stallsRes.error.message);
  }

  const volunteerIds = [
    ...new Set(
      (assignmentsRes.data ?? []).map((a) => a.volunteer_user_id as string)
    ),
  ];

  const volunteerNames = new Map<string, string>();
  if (volunteerIds.length > 0) {
    const { data: volunteers } = await admin
      .from("volunteers")
      .select("user_id, full_name")
      .in("user_id", volunteerIds)
      .eq("is_active", true);
    for (const volunteer of volunteers ?? []) {
      volunteerNames.set(volunteer.user_id, volunteer.full_name);
    }
  }

  const volunteersByStall = new Map<string, string[]>();
  for (const assignment of assignmentsRes.data ?? []) {
    const name = volunteerNames.get(assignment.volunteer_user_id);
    if (!name) continue;
    const list = volunteersByStall.get(assignment.stall_id) ?? [];
    list.push(name);
    volunteersByStall.set(assignment.stall_id, list);
  }

  const completions = new Map<string, CompletionRow>();
  for (const completion of (completionsRes.data ??
    []) as unknown as CompletionRow[]) {
    completions.set(completion.stall_id, completion);
  }

  return (stallsRes.data ?? []).map((stall) => {
    const completion = completions.get(stall.id);
    const liveStatus = Array.isArray(stall.stall_live_status)
      ? (stall.stall_live_status[0] ?? null)
      : stall.stall_live_status;

    return {
      ...stall,
      stall_live_status: liveStatus,
      volunteers: volunteersByStall.get(stall.id) ?? [],
      completed: Boolean(completion),
      completion: completion
        ? {
            points: completion.points_awarded,
            tier: completion.performance_tiers?.label ?? null,
            recordedAt: completion.recorded_at,
            recordedAtLabel: new Date(completion.recorded_at).toLocaleString(
              "en-IN",
              { timeZone: "Asia/Kolkata" }
            ),
          }
        : null,
    } as unknown as ParticipantStall;
  });
}
