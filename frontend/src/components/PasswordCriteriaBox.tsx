import React from "react";
import { CheckCircle2, Circle } from "lucide-react";
import { getPasswordChecks } from "../utils/validation";

export const PasswordCriteriaBox: React.FC<{ password: string; compact?: boolean }> = ({
  password,
  compact = false,
}) => {
  const checks = getPasswordChecks(password);
  const rules = [
    { label: "Minimum 8 characters", ok: checks.minLength },
    { label: "At least 1 alphabet (A–Z / a–z)", ok: checks.hasLetter },
    { label: "At least 1 digit (0–9)", ok: checks.hasDigit },
    { label: "At least 1 special character (@, #, $, %, &...)", ok: checks.hasSpecial },
  ];

  return (
    <div
      className={`rounded-2xl bg-white/75 border border-slate-200/80 ${
        compact ? "p-2.5" : "p-3"
      } grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] font-semibold`}
    >
      {rules.map((r) => (
        <div
          key={r.label}
          className={`flex items-center gap-1.5 ${r.ok ? "text-emerald-700" : "text-slate-500"}`}
        >
          {r.ok ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
          ) : (
            <Circle className="h-3.5 w-3.5 text-slate-300 shrink-0" />
          )}
          <span>{r.label}</span>
        </div>
      ))}
    </div>
  );
};
