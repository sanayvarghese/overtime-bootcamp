import "server-only";
import { redirect } from "next/navigation";
import { getSessionContext } from "@/server/auth-service";
import type { AppRole, SessionContext } from "@/lib/types";

export async function requireRole(allowedRoles: AppRole[]): Promise<SessionContext> {
  const session = await getSessionContext();

  if (!session) {
    redirect("/login");
  }

  if (session.mustChangePassword) {
    redirect("/password-recovery?firstLogin=1");
  }

  if (!allowedRoles.includes(session.role)) {
    redirect("/unauthorised");
  }

  return session;
}
