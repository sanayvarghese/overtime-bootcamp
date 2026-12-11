"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Lock, Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { computeWeightedBase } from "@/lib/scoring";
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
import { Label } from "@/components/ui/label";

interface AssignedOption {
  company_id: string;
  companies: { id: string; name: string } | null;
}

interface EvalRecord {
  company_id: string;
  departmental_challenges_score: number | null;
  collaboration_score: number | null;
  integrated_solution_score: number | null;
  presentation_score: number | null;
  remarks: string | null;
  status: "draft" | "submitted" | "reopened";
}

function JudgeEvaluationContent() {
  const supabase = createClient();
  const searchParams = useSearchParams();
  const initialCompanyId = searchParams.get("companyId") || "";

  const [companies, setCompanies] = useState<AssignedOption[]>([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState(initialCompanyId);
  const [dept, setDept] = useState("0");
  const [collab, setCollab] = useState("0");
  const [integrated, setIntegrated] = useState("0");
  const [pres, setPres] = useState("0");
  const [remarks, setRemarks] = useState("");
  const [status, setStatus] = useState<"draft" | "submitted" | "reopened">(
    "draft"
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase
      .from("judge_assignments")
      .select("company_id, companies(id, name)")
      .then(({ data }) => {
        const list = (data as unknown as AssignedOption[]) || [];
        setCompanies(list);
        if (!selectedCompanyId && list.length > 0) {
          setSelectedCompanyId(list[0].company_id);
        }
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedCompanyId) return;
    supabase
      .from("company_evaluations")
      .select(
        "company_id, departmental_challenges_score, collaboration_score, integrated_solution_score, presentation_score, remarks, status"
      )
      .eq("company_id", selectedCompanyId)
      .maybeSingle()
      .then(({ data }) => {
        const ev = data as EvalRecord | null;
        if (ev) {
          setDept(String(ev.departmental_challenges_score ?? 0));
          setCollab(String(ev.collaboration_score ?? 0));
          setIntegrated(String(ev.integrated_solution_score ?? 0));
          setPres(String(ev.presentation_score ?? 0));
          setRemarks(ev.remarks || "");
          setStatus(ev.status);
        } else {
          setDept("0");
          setCollab("0");
          setIntegrated("0");
          setPres("0");
          setRemarks("");
          setStatus("draft");
        }
      });
  }, [selectedCompanyId, supabase]);

  const previewBase = computeWeightedBase({
    departmental: Math.min(100, Math.max(0, Number(dept) || 0)),
    collaboration: Math.min(100, Math.max(0, Number(collab) || 0)),
    integrated: Math.min(100, Math.max(0, Number(integrated) || 0)),
    presentation: Math.min(100, Math.max(0, Number(pres) || 0)),
  });

  const isLocked = status === "submitted";

  async function handleSaveDraft() {
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const { error: rpcErr } = await supabase.rpc("save_evaluation", {
        p_company_id: selectedCompanyId,
        p_departmental: Number(dept),
        p_collaboration: Number(collab),
        p_integrated: Number(integrated),
        p_presentation: Number(pres),
        p_remarks: remarks,
      });
      if (rpcErr) {
        setError(rpcErr.message);
        return false;
      }
      setNotice("Draft saved.");
      return true;
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit() {
    const saved = await handleSaveDraft();
    if (!saved) return;
    setSaving(true);
    try {
      const { error: rpcErr } = await supabase.rpc("submit_evaluation", {
        p_company_id: selectedCompanyId,
      });
      if (rpcErr) {
        setError(rpcErr.message);
        return;
      }
      setStatus("submitted");
      setNotice("Evaluation submitted and locked.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Company Evaluation
        </h1>
        <p className="text-sm text-slate-500">
          Enter raw scores from 0–100. Weighted base total is 90 points; side-quest bonus (+10 max) is added separately.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Select Company</CardTitle>
            <Badge variant={isLocked ? "success" : "warning"}>{status}</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <select
            value={selectedCompanyId}
            onChange={(e) => setSelectedCompanyId(e.target.value)}
            className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium"
          >
            {companies.map((c) => (
              <option key={c.company_id} value={c.company_id}>
                {c.companies?.name}
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {selectedCompanyId && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Evaluation Rubric (0–100)</CardTitle>
                <CardDescription>
                  Weighted Base Preview: <strong>{previewBase} / 90</strong>
                </CardDescription>
              </div>
              {isLocked && (
                <Badge variant="secondary">
                  <Lock className="h-3 w-3 mr-1" />
                  Locked
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Departmental Challenges (35%)</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={dept}
                  onChange={(e) => setDept(e.target.value)}
                  disabled={isLocked}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Interdepartmental Collaboration (20%)</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={collab}
                  onChange={(e) => setCollab(e.target.value)}
                  disabled={isLocked}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Final Integrated Solution (25%)</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={integrated}
                  onChange={(e) => setIntegrated(e.target.value)}
                  disabled={isLocked}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Final Presentation (10%)</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={pres}
                  onChange={(e) => setPres(e.target.value)}
                  disabled={isLocked}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Remarks &amp; Feedback</Label>
              <textarea
                rows={3}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                disabled={isLocked}
                placeholder="Strengths, technical reasoning, response to surprise update..."
                className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm disabled:opacity-60"
              />
            </div>

            {!isLocked && (
              <div className="flex gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleSaveDraft}
                  disabled={saving}
                  className="flex-1"
                >
                  <Save className="h-4 w-4" />
                  <span>Save Draft</span>
                </Button>
                <Button
                  type="button"
                  onClick={handleSubmit}
                  disabled={saving}
                  className="flex-1"
                >
                  <Lock className="h-4 w-4" />
                  <span>Submit &amp; Lock</span>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function JudgeEvaluationPage() {
  return (
    <Suspense>
      <JudgeEvaluationContent />
    </Suspense>
  );
}
