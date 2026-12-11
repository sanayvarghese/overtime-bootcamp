"use client";

import { useEffect, useState } from "react";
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
import { Label } from "@/components/ui/label";

interface SideQuest {
  id: string;
  code: string | null;
  title: string;
  description: string | null;
  difficulty: "easy" | "medium" | "hard";
  company_points: number;
  individual_points: number;
  is_active: boolean;
}

export default function AdminSideQuestsPage() {
  const supabase = createClient();
  const [quests, setQuests] = useState<SideQuest[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">(
    "easy"
  );
  const [points, setPoints] = useState("5");

  async function load() {
    const { data } = await supabase
      .from("side_quests")
      .select("*")
      .order("difficulty")
      .order("title");
    setQuests((data as SideQuest[]) || []);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleDifficultyChange(val: "easy" | "medium" | "hard") {
    setDifficulty(val);
    setPoints(val === "easy" ? "5" : val === "medium" ? "10" : "20");
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const pts = Number(points) || 5;
    await supabase.from("side_quests").insert({
      title: title.trim(),
      description: description.trim() || null,
      difficulty,
      company_points: pts,
      individual_points: pts,
    });
    setTitle("");
    setDescription("");
    load();
  }

  async function toggleActive(q: SideQuest) {
    await supabase
      .from("side_quests")
      .update({ is_active: !q.is_active })
      .eq("id", q.id);
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Side Quests Management
        </h1>
        <p className="text-sm text-slate-500">
          Each quest can be completed once per company. Company bonus is capped at 10 points total.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create Side Quest</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Title</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Difficulty &amp; Points</Label>
              <div className="flex gap-2">
                <select
                  value={difficulty}
                  onChange={(e) =>
                    handleDifficultyChange(
                      e.target.value as "easy" | "medium" | "hard"
                    )
                  }
                  className="h-10 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="easy">Easy (5 pts)</option>
                  <option value="medium">Medium (10 pts)</option>
                  <option value="hard">Hard (20 pts)</option>
                </select>
                <Input
                  type="number"
                  className="w-24"
                  value={points}
                  onChange={(e) => setPoints(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Description</Label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit">
                <Plus className="h-4 w-4" />
                <span>Add Side Quest</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-3 md:grid-cols-2">
        {quests.map((q) => (
          <Card key={q.id}>
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-base">{q.title}</CardTitle>
                  {q.description && (
                    <CardDescription>{q.description}</CardDescription>
                  )}
                </div>
                <Badge variant={q.is_active ? "success" : "secondary"}>
                  {q.difficulty} · {q.company_points} pts
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="flex justify-end">
              <Button
                size="sm"
                variant="outline"
                onClick={() => toggleActive(q)}
              >
                {q.is_active ? "Deactivate" : "Activate"}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
