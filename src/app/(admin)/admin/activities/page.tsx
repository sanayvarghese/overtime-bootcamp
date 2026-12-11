"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface ActivityRow {
  id: string;
  title: string;
  category: string;
  scope: string;
  default_points: number;
  is_active: boolean;
}

export default function AdminActivitiesPage() {
  const supabase = createClient();
  const [activities, setActivities] = useState<ActivityRow[]>([]);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("campfire");
  const [scope, setScope] = useState("individual");
  const [points, setPoints] = useState("10");

  async function load() {
    const { data } = await supabase
      .from("event_activities")
      .select("id, title, category, scope, default_points, is_active")
      .order("created_at", { ascending: false });
    setActivities((data as ActivityRow[]) || []);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    await supabase.from("event_activities").insert({
      title: title.trim(),
      category,
      scope,
      default_points: Number(points) || 10,
    });
    setTitle("");
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Event Activities
        </h1>
        <p className="text-sm text-slate-500">
          Configure AI Treasure Hunt, Talent Show, Campfire, and custom activities.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="grid gap-2 sm:grid-cols-4">
            <Input
              placeholder="Activity title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="treasure_hunt">Treasure Hunt</option>
              <option value="talent_show">Talent Show</option>
              <option value="campfire">Campfire</option>
              <option value="other">Other</option>
            </select>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="individual">Individual</option>
              <option value="team">Team / House</option>
            </select>
            <div className="flex gap-2">
              <Input
                type="number"
                value={points}
                onChange={(e) => setPoints(e.target.value)}
                className="w-24"
              />
              <Button type="submit">
                <Plus className="h-4 w-4" />
                <span>Add</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-5 divide-y divide-slate-100">
          {activities.map((a) => (
            <div
              key={a.id}
              className="flex items-center justify-between py-2.5 text-sm"
            >
              <div>
                <p className="font-medium text-slate-900">{a.title}</p>
                <p className="text-xs text-slate-500 capitalize">
                  {a.category.replace("_", " ")} · {a.scope}
                </p>
              </div>
              <Badge variant="success">+{a.default_points} pts</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
