import { StallStatusManager } from "@/components/stalls/stall-status-manager";
import { requireRole } from "@/server/route-guard";

export default async function AdminStallStatusPage() {
  await requireRole(["organiser"]);
  return <StallStatusManager />;
}
