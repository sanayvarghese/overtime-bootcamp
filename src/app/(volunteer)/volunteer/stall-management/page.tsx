import { StallStatusManager } from "@/components/stalls/stall-status-manager";
import { requireRole } from "@/server/route-guard";

export default async function VolunteerStallManagementPage() {
  await requireRole(["volunteer", "organiser"]);
  return <StallStatusManager />;
}
