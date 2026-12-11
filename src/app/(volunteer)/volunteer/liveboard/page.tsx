import { MasterLiveboard } from "@/components/tables/master-liveboard";
import { requireRole } from "@/server/route-guard";

export default async function VolunteerLiveboardPage() {
  const session = await requireRole(["volunteer", "organiser"]);
  return <MasterLiveboard isOrganiser={session.role === "organiser"} />;
}
