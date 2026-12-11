import { redirect } from "next/navigation";
import { getSessionContext } from "@/server/auth-service";
import { getDefaultRouteForRole } from "@/lib/types";

export default async function HomePage() {
  const session = await getSessionContext();
  if (!session) {
    redirect("/login");
  }
  if (session.mustChangePassword) {
    redirect("/password-recovery?firstLogin=1");
  }
  redirect(getDefaultRouteForRole(session.role));
}
