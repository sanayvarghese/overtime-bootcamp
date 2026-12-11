import {
  Award,
  BookOpen,
  Building2,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  Scale,
  Settings,
  Trophy,
  Users,
} from "lucide-react";
import { PortalShell, type NavItem } from "@/components/portal-shell";
import { requireRole } from "@/server/route-guard";

const navItems: NavItem[] = [
  {
    href: "/admin/dashboard",
    label: "Overview",
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    href: "/admin/participants",
    label: "Participants",
    icon: <Users className="h-4 w-4" />,
  },
  {
    href: "/admin/volunteers",
    label: "Volunteers",
    icon: <Users className="h-4 w-4" />,
  },
  {
    href: "/admin/passports",
    label: "Passports",
    icon: <Building2 className="h-4 w-4" />,
  },
  {
    href: "/admin/companies",
    label: "Companies",
    icon: <Building2 className="h-4 w-4" />,
  },
  {
    href: "/admin/stalls",
    label: "Carnival",
    icon: <Building2 className="h-4 w-4" />,
  },
  {
    href: "/admin/workshops",
    label: "Workshops",
    icon: <BookOpen className="h-4 w-4" />,
  },
  {
    href: "/admin/judges",
    label: "Judges",
    icon: <Scale className="h-4 w-4" />,
  },
  {
    href: "/admin/scoring",
    label: "Scoring",
    icon: <ClipboardCheck className="h-4 w-4" />,
  },
  {
    href: "/admin/leaderboards",
    label: "Liveboard",
    icon: <Trophy className="h-4 w-4" />,
  },
  {
    href: "/admin/certificates",
    label: "Certificates",
    icon: <Award className="h-4 w-4" />,
  },
  {
    href: "/admin/audit-logs",
    label: "Audit",
    icon: <FileText className="h-4 w-4" />,
  },
  {
    href: "/admin/settings",
    label: "Settings",
    icon: <Settings className="h-4 w-4" />,
  },
];

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireRole(["organiser"]);

  return (
    <PortalShell
      role="organiser"
      userName={session.fullName}
      subtitle="Full Admin Access"
      navItems={navItems}
    >
      {children}
    </PortalShell>
  );
}
