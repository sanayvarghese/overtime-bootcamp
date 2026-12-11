import {
  Building2,
  ClipboardCheck,
  FileCheck2,
  LayoutDashboard,
} from "lucide-react";
import { PortalShell, type NavItem } from "@/components/portal-shell";
import { requireRole } from "@/server/route-guard";

const navItems: NavItem[] = [
  {
    href: "/judge/dashboard",
    label: "Dashboard",
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    href: "/judge/companies",
    label: "Companies",
    icon: <Building2 className="h-4 w-4" />,
  },
  {
    href: "/judge/evaluation",
    label: "Evaluate",
    icon: <ClipboardCheck className="h-4 w-4" />,
  },
  {
    href: "/judge/submissions",
    label: "Submissions",
    icon: <FileCheck2 className="h-4 w-4" />,
  },
];

export default async function JudgeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireRole(["judge"]);

  return (
    <PortalShell
      role="judge"
      userName={session.fullName}
      subtitle="Evaluation Panel"
      navItems={navItems}
    >
      {children}
    </PortalShell>
  );
}
