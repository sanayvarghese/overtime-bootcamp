"use client";

import { useState } from "react";
import { ArrowLeftRight, GripVertical } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface BoardMember {
  participant_id: string;
  company_id: string;
  department_id: string;
  full_name: string;
  registration_id?: string | null;
}

export interface BoardDepartment {
  id: string;
  name: string;
}

export interface BoardExec {
  company_id: string;
  participant_id: string;
  role: string;
}

interface CompanyDepartmentBoardProps {
  companyId: string;
  departments: BoardDepartment[];
  members: BoardMember[];
  executives: BoardExec[];
  onMoveMember: (
    participantId: string,
    companyId: string,
    departmentId: string
  ) => Promise<void>;
  onSwapMembers: (participantA: string, participantB: string) => Promise<void>;
}

const DEPT_PALETTES = [
  "border-sky-200 bg-sky-50/50",
  "border-violet-200 bg-violet-50/50",
  "border-emerald-200 bg-emerald-50/50",
  "border-amber-200 bg-amber-50/50",
  "border-rose-200 bg-rose-50/50",
  "border-indigo-200 bg-indigo-50/50",
];

const DEPT_DOTS = [
  "bg-sky-500",
  "bg-violet-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-indigo-500",
];

export function CompanyDepartmentBoard({
  companyId,
  departments,
  members,
  executives,
  onMoveMember,
  onSwapMembers,
}: CompanyDepartmentBoardProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverDeptId, setDragOverDeptId] = useState<string | null>(null);
  const [selectedSwapId, setSelectedSwapId] = useState<string | null>(null);

  const execByParticipant = new Map(
    executives.map((e) => [e.participant_id, e.role])
  );

  async function handleMemberTap(participantId: string) {
    if (!selectedSwapId) {
      setSelectedSwapId(participantId);
      return;
    }
    if (selectedSwapId === participantId) {
      setSelectedSwapId(null);
      return;
    }
    const first = selectedSwapId;
    setSelectedSwapId(null);
    await onSwapMembers(first, participantId);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          Drag a member onto another member to <strong>swap (keeps 5/5)</strong>, or onto a department box to <strong>move</strong>.
        </span>
        {selectedSwapId && (
          <button
            type="button"
            onClick={() => setSelectedSwapId(null)}
            className="text-slate-900 font-medium underline"
          >
            Tap another member to swap (or click to cancel)
          </button>
        )}
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {departments.map((dept, idx) => {
          const deptMembers = members.filter(
            (m) => m.department_id === dept.id
          );
          const count = deptMembers.length;
          const badgeVariant =
            count === 5 ? "success" : count < 5 ? "warning" : "danger";

          return (
            <div
              key={dept.id}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverDeptId(dept.id);
              }}
              onDragLeave={() => setDragOverDeptId(null)}
              onDrop={async (e) => {
                e.preventDefault();
                setDragOverDeptId(null);
                const dragged = e.dataTransfer.getData("text/plain");
                setDraggingId(null);
                if (dragged) {
                  await onMoveMember(dragged, companyId, dept.id);
                }
              }}
              className={cn(
                "rounded-xl border p-3 space-y-2 transition-colors",
                DEPT_PALETTES[idx % DEPT_PALETTES.length],
                dragOverDeptId === dept.id && "ring-2 ring-slate-900"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={cn(
                      "h-2.5 w-2.5 rounded-full shrink-0",
                      DEPT_DOTS[idx % DEPT_DOTS.length]
                    )}
                  />
                  <span className="text-xs font-semibold text-slate-900 truncate">
                    {dept.name}
                  </span>
                </div>
                <Badge variant={badgeVariant}>{count}/5</Badge>
              </div>

              <div className="space-y-1.5 min-h-[48px]">
                {deptMembers.length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic py-2 text-center">
                    Drop member here
                  </p>
                ) : (
                  deptMembers.map((m) => {
                    const execRole = execByParticipant.get(m.participant_id);
                    const isSelectedForSwap =
                      selectedSwapId === m.participant_id;
                    return (
                      <div
                        key={m.participant_id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/plain", m.participant_id);
                          setDraggingId(m.participant_id);
                        }}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setDragOverDeptId(null);
                        }}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={async (e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setDragOverDeptId(null);
                          const dragged = e.dataTransfer.getData("text/plain");
                          setDraggingId(null);
                          if (dragged && dragged !== m.participant_id) {
                            await onSwapMembers(dragged, m.participant_id);
                          }
                        }}
                        className={cn(
                          "flex items-center justify-between gap-1.5 rounded-lg border bg-white px-2.5 py-1.5 text-xs cursor-grab active:cursor-grabbing",
                          draggingId === m.participant_id && "opacity-50",
                          isSelectedForSwap
                            ? "border-slate-900 ring-1 ring-slate-900"
                            : "border-slate-200"
                        )}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <GripVertical className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span className="font-medium text-slate-900 truncate">
                            {m.full_name}
                          </span>
                          {execRole && (
                            <Badge variant="warning" className="text-[10px] px-1.5 py-0">
                              {execRole}
                            </Badge>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleMemberTap(m.participant_id)}
                          title="Tap to swap with another member"
                          className={cn(
                            "rounded p-1 hover:bg-slate-100 shrink-0",
                            isSelectedForSwap
                              ? "text-slate-900 bg-slate-100"
                              : "text-slate-400"
                          )}
                        >
                          <ArrowLeftRight className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
