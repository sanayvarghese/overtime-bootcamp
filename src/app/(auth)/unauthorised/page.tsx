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
            <p className="font-editorial text-lg font-bold tracking-[-0.03em] text-[#16141f]">
              OVERTIME <em className="text-[#7431c5]">26</em>
            </p>
            <p className="font-mono text-[9.5px] font-medium uppercase tracking-[0.2em] text-[#5a566b]">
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
