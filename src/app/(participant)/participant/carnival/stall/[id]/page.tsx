import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { StallDetail } from "@/components/carnival/stall-detail";
import { Button } from "@/components/ui/button";
import { getSessionContext } from "@/server/auth-service";
import { getParticipantStalls } from "@/server/participant-stalls";

export default async function StallPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSessionContext();

  if (!session?.participant) notFound();

  const stalls = await getParticipantStalls(session.participant.id);
  const stall = stalls.find((item) => item.id === id);

  if (!stall) notFound();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/participant/carnival">
        <Button variant="ghost" size="sm">
          <ArrowLeft className="h-4 w-4" />
          Back to carnival
        </Button>
      </Link>
      <div className="glass-card rounded-3xl p-5 sm:p-6">
        <StallDetail stall={stall} variant="page" />
      </div>
    </div>
  );
}
