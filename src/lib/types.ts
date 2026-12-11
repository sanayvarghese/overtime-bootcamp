export type AppRole = "participant" | "volunteer" | "organiser" | "judge";

export type VolunteerPermission =
  | "registration"
  | "stall"
  | "workshop"
  | "corporate"
  | "activity"
  | "organising";

export interface SessionContext {
  userId: string;
  role: AppRole;
  volunteerPermissions: VolunteerPermission[];
  fullName: string;
  mustChangePassword: boolean;
  participant?: {
    id: string;
    registrationId: string;
    bookingId: string | null;
    currentPassport: string | null;
    college: string | null;
    phone: string | null;
    activatedAt: string | null;
  };
}

export function getDefaultRouteForRole(role: AppRole): string {
  switch (role) {
    case "participant":
      return "/participant/dashboard";
    case "volunteer":
      return "/volunteer/dashboard";
    case "organiser":
      return "/admin/dashboard";
    case "judge":
      return "/judge/dashboard";
  }
}
