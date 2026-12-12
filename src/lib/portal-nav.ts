import type { AppRole } from "./types";

export function getSettingsHref(role: AppRole): string | null {
  switch (role) {
    case "organiser":
      return "/admin/settings";
    case "participant":
      return "/participant/dashboard#settings";
    case "volunteer":
    case "judge":
      return null;
  }
}
