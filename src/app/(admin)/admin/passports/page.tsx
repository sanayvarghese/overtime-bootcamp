"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface PassportRow {
  id: string;
  passport_number: string;
  status: "available" | "assigned" | "replaced" | "revoked";
  batch_label: string | null;
}

export default function AdminPassportsPage() {
  const supabase = createClient();
  const [passports, setPassports] = useState<PassportRow[]>([]);
  const [startNum, setStartNum] = useState("21");
  const [count, setCount] = useState("10");
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const { data, error: err } = await supabase
      .from("passports")
      .select("id, passport_number, status, batch_label")
      .order("passport_number", { ascending: true });
    if (err) {
      setError(err.message);
      return;
    }
    setPassports((data as PassportRow[]) || []);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const start = Math.max(1, Number(startNum) || 1);
    const total = Math.min(200, Math.max(1, Number(count) || 10));
    const rows = Array.from({ length: total }, (_, i) => ({
      passport_number: `OVT26-${String(start + i).padStart(5, "0")}`,
      status: "available" as const,
      batch_label: `BATCH-${start}`,
    }));
    const { error: insErr } = await supabase
      .from("passports")
      .upsert(rows, { onConflict: "passport_number", ignoreDuplicates: true });
    if (insErr) {
      setError(insErr.message);
      return;
    }
    load();
  }

  const counts = {
    available: passports.filter((p) => p.status === "available").length,
    assigned: passports.filter((p) => p.status === "assigned").length,
    replaced: passports.filter((p) => p.status === "replaced").length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Passport Inventory
          </h1>
          <p className="text-sm text-slate-500">
            Pre-printed physical passport numbers ({passports.length} total).
          </p>
        </div>
        <Link href="/admin/passport-history">
          <Button variant="outline" size="sm">
            View Assignment History
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Available</CardDescription>
            <CardTitle>{counts.available}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Assigned (Active)</CardDescription>
            <CardTitle>{counts.assigned}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Replaced / Revoked</CardDescription>
            <CardTitle>{counts.replaced}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add Passport Batch</CardTitle>
          <CardDescription>
            Generate sequential OVT26-XXXXX passport numbers in inventory.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleGenerate} className="flex flex-wrap gap-2">
            <Input
              type="number"
              className="w-32"
              value={startNum}
              onChange={(e) => setStartNum(e.target.value)}
              placeholder="Start #"
            />
            <Input
              type="number"
              className="w-32"
              value={count}
              onChange={(e) => setCount(e.target.value)}
              placeholder="Count"
            />
            <Button type="submit">
              <Plus className="h-4 w-4" />
              <span>Add Batch</span>
            </Button>
          </form>
          {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-5">
          <div className="grid gap-2 sm:grid-cols-3 md:grid-cols-4">
            {passports.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
              >
                <span className="font-mono font-medium text-slate-900">
                  {p.passport_number}
                </span>
                <Badge
                  variant={
                    p.status === "available"
                      ? "success"
                      : p.status === "assigned"
                        ? "default"
                        : "danger"
                  }
                >
                  {p.status}
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
