export type StallStatus = "open" | "in_session" | "closed";

export interface MapPinItem {
  id: string;
  label: string;
  location_type: string;
  x_percent: number;
  y_percent: number;
  stall_id: string | null;
}

export interface ParticipantStall {
  id: string;
  stall_number: number;
  role_title: string;
  description: string | null;
  challenge_overview: string | null;
  prerequisites: string | null;
  required_equipment: string | null;
  session_timing: string | null;
  batch_duration_minutes: number;
  sponsor_name: string | null;
  sponsor_logo_url: string | null;
  volunteers: string[];
  completed: boolean;
  completion: {
    points: number;
    tier: string | null;
    recordedAt: string;
    recordedAtLabel: string;
  } | null;
  stall_live_status: {
    status: StallStatus;
    next_batch_at: string | null;
  } | null;
}
