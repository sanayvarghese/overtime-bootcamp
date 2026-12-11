"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, ExternalLink } from "lucide-react";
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

interface AssignedCompanyDetail {
  company_id: string;
  is_public_stage: boolean;
  companies: {
    id: string;
    name: string;
    description: string | null;
    workspace_url: string | null;
  } | null;
}

export default function JudgeCompaniesPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<AssignedCompanyDetail[]>([]);

  useEffect(() => {
    supabase
      .from("judge_assignments")
      .select(
        "company_id, is_public_stage, companies(id, name, description, workspace_url)"
      )
      .then(({ data }) => {
        setRows((data as unknown as AssignedCompanyDetail[]) || []);
      });
  }, [supabase]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Assigned Companies
        </h1>
        <p className="text-sm text-slate-500">
          Companies assigned to your evaluation panel.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {rows.map((r) => (
          <Card key={r.company_id}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-slate-500" />
                  <span>{r.companies?.name}</span>
                </CardTitle>
                {r.is_public_stage && (
                  <Badge variant="warning">Public Stage</Badge>
                )}
              </div>
              {r.companies?.description && (
                <CardDescription>{r.companies.description}</CardDescription>
              )}
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {r.companies?.workspace_url && (
                <a
                  href={r.companies.workspace_url}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Button variant="outline" size="sm">
                    <span>Shared Drive</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                </a>
              )}
              <Link href={`/judge/evaluation?companyId=${r.company_id}`}>
                <Button size="sm">Evaluate Company</Button>
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
