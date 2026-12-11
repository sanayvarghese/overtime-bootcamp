import { MasterLiveboard } from "@/components/tables/master-liveboard";
import { requireRole } from "@/server/route-guard";

export default async function AdminLeaderboardsPage() {
  await requireRole(["organiser"]);
  return <MasterLiveboard isOrganiser={true} />;
}
