import { notFound } from "next/navigation";
import { StallModal } from "@/components/carnival/stall-modal";
import { getSessionContext } from "@/server/auth-service";
import { getParticipantStalls } from "@/server/participant-stalls";

export default async function InterceptedStallPage({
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

  return <StallModal stall={stall} />;
}
