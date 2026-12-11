import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  AuroraBackground,
  ChromeOrb,
  IconTile,
} from "@/components/ui/iridescent";

export default function UnauthorisedPage() {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4">
      <AuroraBackground />
      <div className="relative w-full max-w-md space-y-6">
        <div className="flex items-center justify-center gap-3">
          <ChromeOrb size={38} />
          <div>
            <p className="font-display text-base font-semibold tracking-tight text-slate-900">
              OVERTIME <span className="text-iridescent">2026</span>
            </p>
            <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-slate-500">
              Articon · RSET Kochi
            </p>
          </div>
        </div>

        <Card className="reveal text-center">
          <CardHeader className="items-center">
            <IconTile tone="holo" size="lg" className="mb-2">
              <ShieldAlert className="h-5 w-5" />
            </IconTile>
            <CardTitle>Access denied</CardTitle>
            <CardDescription>
              You do not have permission to view this portal.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center gap-2">
            <Link href="/">
              <Button variant="default">Go to my portal</Button>
            </Link>
            <Link href="/login">
              <Button variant="outline">Switch account</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
