import React from "react";
import { Sparkles } from "lucide-react";

interface PageHeroStat {
  label: string;
  value: string | number;
  tone?: "cyan" | "emerald" | "amber" | "rose";
}

interface PageHeroBannerProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
  stats?: PageHeroStat[];
}

const TONE_VALUE_CLASS: Record<NonNullable<PageHeroStat["tone"]>, string> = {
  cyan: "text-sky-300",
  emerald: "text-emerald-300",
  amber: "text-amber-300",
  rose: "text-rose-300",
};

export const PageHeroBanner: React.FC<PageHeroBannerProps> = ({
  eyebrow,
  title,
  subtitle,
  actions,
  stats,
}) => {
  return (
    <div className="no-print aurora-hero rounded-[2rem] p-5 sm:p-6 text-white space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-widest text-sky-300 flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            {eyebrow}
          </p>
          <h2 className="text-2xl font-extrabold tracking-tight text-white">{title}</h2>
          <p className="text-xs sm:text-sm text-slate-200/90 max-w-2xl">{subtitle}</p>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>

      {stats && stats.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          {stats.map((st) => (
            <div
              key={st.label}
              className="rounded-2xl bg-white/10 border border-white/15 px-3.5 py-2.5 backdrop-blur-md"
            >
              <p className="text-[11px] font-semibold text-slate-200/80">{st.label}</p>
              <p
                className={`text-lg font-extrabold tracking-tight mt-0.5 ${
                  st.tone ? TONE_VALUE_CLASS[st.tone] : "text-white"
                }`}
              >
                {st.value}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
