import { Loader2 } from "lucide-react";

export default function RootLoading() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 shadow-xs">
        <Loader2 className="h-4 w-4 animate-spin text-slate-900" />
        <span>Loading...</span>
      </div>
    </div>
  );
}
