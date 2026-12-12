import {
  Award,
  BookOpen,
  Building2,
  CreditCard,
  LayoutDashboard,
  Map as MapIcon,
  Store,
} from "lucide-react";
import { PortalShell, type NavItem } from "@/components/portal-shell";
import { requireRole } from "@/server/route-guard";

const navItems: NavItem[] = [
  {
    href: "/participant/dashboard",
    label: "Dashboard",
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    href: "/participant/passport",
    label: "Passport",
    icon: <CreditCard className="h-4 w-4" />,
  },
  {
    href: "/participant/workshops",
    label: "Workshops",
    icon: <BookOpen className="h-4 w-4" />,
  },
  {
    href: "/participant/carnival",
    label: "Carnival",
    icon: <Store className="h-4 w-4" />,
  },
  {
    href: "/participant/map",
    label: "Campus Map",
    icon: <MapIcon className="h-4 w-4" />,
  },
  {
    href: "/participant/company",
    label: "Company",
    icon: <Building2 className="h-4 w-4" />,
  },
  {
    href: "/participant/results",
    label: "Results",
    icon: <Award className="h-4 w-4" />,
  },
];

export default async function ParticipantLayout({
  children,
  modal,
}: {
  children: React.ReactNode;
  modal: React.ReactNode;
}) {
  const session = await requireRole(["participant"]);

  return (
    <PortalShell
      role="participant"
      userName={session.fullName}
      subtitle={session.participant?.currentPassport || "Unassigned"}
      navItems={navItems}
      modal={modal}
    >
      {children}
    </PortalShell>
  );
}
