import { Loader2 } from "lucide-react";

export default function RootLoading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="glass-card flex items-center gap-2.5 rounded-full px-5 py-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#23134e]">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7431c5]" />
        <span>Loading</span>
      </div>
    </div>
  );
}
