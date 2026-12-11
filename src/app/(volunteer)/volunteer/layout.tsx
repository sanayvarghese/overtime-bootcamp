import {
  Award,
  BookCheck,
  Building2,
  LayoutDashboard,
  QrCode,
  Radio,
  Sparkles,
  Trophy,
  UserPlus,
} from "lucide-react";
import { PortalShell, type NavItem } from "@/components/portal-shell";
import { requireRole } from "@/server/route-guard";
import type { VolunteerPermission } from "@/lib/types";

interface PermittedNavItem extends NavItem {
  requiredPerm?: VolunteerPermission;
}

const allNavItems: PermittedNavItem[] = [
  {
    href: "/volunteer/dashboard",
    label: "Home",
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    href: "/volunteer/registration",
    label: "Registration",
    icon: <UserPlus className="h-4 w-4" />,
    requiredPerm: "registration",
  },
  {
    href: "/volunteer/attendance",
    label: "Workshops",
    icon: <BookCheck className="h-4 w-4" />,
    requiredPerm: "workshop",
  },
  {
    href: "/volunteer/carnival",
    label: "Carnival",
    icon: <Award className="h-4 w-4" />,
    requiredPerm: "stall",
  },
  {
    href: "/volunteer/stall-management",
    label: "Stall Status",
    icon: <Radio className="h-4 w-4" />,
    requiredPerm: "stall",
  },
  {
    href: "/volunteer/company-operations",
    label: "Corporate",
    icon: <Building2 className="h-4 w-4" />,
    requiredPerm: "corporate",
  },
  {
    href: "/volunteer/activity-scoring",
    label: "Activities",
    icon: <Sparkles className="h-4 w-4" />,
    requiredPerm: "activity",
  },
  {
    href: "/volunteer/scan",
    label: "Verify QR",
    icon: <QrCode className="h-4 w-4" />,
  },
  {
    href: "/volunteer/liveboard",
    label: "Liveboard",
    icon: <Trophy className="h-4 w-4" />,
  },
];

export default async function VolunteerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireRole(["volunteer", "organiser"]);
  const isOrganiser =
    session.role === "organiser" ||
    session.volunteerPermissions.includes("organising");

  const navItems: NavItem[] = allNavItems
    .filter(
      (item) =>
        isOrganiser ||
        !item.requiredPerm ||
        session.volunteerPermissions.includes(item.requiredPerm)
    )
    .map(({ href, label, icon }) => ({ href, label, icon }));

  return (
    <PortalShell
      role={session.role}
      userName={session.fullName}
      subtitle={
        session.volunteerPermissions.length > 0
          ? session.volunteerPermissions.join(", ")
          : "Staff"
      }
      navItems={navItems}
    >
      {children}
    </PortalShell>
  );
}
