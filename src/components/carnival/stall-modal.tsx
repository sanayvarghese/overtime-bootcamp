"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { StallDetail } from "@/components/carnival/stall-detail";
import type { ParticipantStall } from "@/lib/carnival-types";

export function StallModal({ stall }: { stall: ParticipantStall }) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") router.back();
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [router]);

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-md sm:items-center sm:p-4"
      onClick={() => router.back()}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="stall-dialog-title"
        className="reveal relative max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-violet-200/60 bg-white p-5 shadow-[0_30px_80px_-20px_rgba(30,10,60,.45)] sm:rounded-3xl sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => router.back()}
          className="absolute right-4 top-4 z-10 rounded-full p-1.5 text-slate-500 transition-colors hover:bg-violet-50 hover:text-slate-900"
          aria-label="Close stall details"
        >
          <X className="h-4 w-4" />
        </button>
        <StallDetail stall={stall} variant="dialog" />
      </div>
    </div>,
    document.body
  );
}
