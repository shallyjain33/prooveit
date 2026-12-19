import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export function MonoTag({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "font-mono-data inline-flex items-center border border-border bg-card px-1.5 py-0.5 text-[11px] leading-4 text-foreground/80",
        className
      )}
    >
      {children}
    </span>
  );
}

const LEVEL_STYLES: Record<string, string> = {
  good: "bg-ok text-primary-foreground",
  warn: "bg-[hsl(32_95%_33%)] text-primary-foreground",
  info: "bg-primary text-primary-foreground",
  ghost: "bg-signal text-primary-foreground",
  yes: "bg-ok text-primary-foreground",
  no: "bg-foreground text-primary-foreground",
  fresh: "bg-primary text-primary-foreground",
};

export function SignalBadge({ level, children }: { level: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "font-mono-data inline-flex items-center px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wide",
        LEVEL_STYLES[level] ?? LEVEL_STYLES.info
      )}
    >
      {children}
    </span>
  );
}

export function ScoreDial({ score, label, size = 84 }: { score: number; label: string; size?: number }) {
  const r = (size - 10) / 2;
  const c = 2 * Math.PI * r;
  const frac = Math.max(0, Math.min(100, score)) / 100;
  const color = score >= 70 ? "hsl(152 65% 26%)" : score >= 45 ? "hsl(32 95% 33%)" : "hsl(0 81% 46%)";
  return (
    <div className="flex flex-col items-center gap-1.5" role="img" aria-label={`${label}: ${score} out of 100`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="hsl(var(--border))" strokeWidth="6" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          strokeLinecap="butt"
        />
        <text
          x="50%"
          y="50%"
          dy="0.35em"
          textAnchor="middle"
          className="font-mono-data"
          fontSize={size / 3.4}
          fontWeight="600"
          fill="hsl(var(--foreground))"
        >
          {score}
        </text>
      </svg>
      <span className="font-mono-data text-[11px] uppercase tracking-wider text-muted-foreground">{label}</span>
    </div>
  );
}

export function SectionTitle({ index, title }: { index?: string; title: string }) {
  return (
    <h2 className="flex items-baseline gap-2 font-display text-sm font-semibold uppercase tracking-wide">
      {index && <span className="font-mono-data text-muted-foreground">{index}</span>}
      {title}
    </h2>
  );
}

export function Bar({ value, max, className }: { value: number; max: number; className?: string }) {
  return (
    <div className={cn("h-1.5 w-full bg-secondary", className)}>
      <div className="h-full bg-foreground/80" style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%` }} />
    </div>
  );
}

export function LoadingBlock({ text = "talking to hirist MCP…" }: { text?: string }) {
  return (
    <div className="flex items-center gap-3 py-10 text-muted-foreground">
      <span className="h-3 w-3 animate-pulse bg-primary" aria-hidden />
      <span className="font-mono-data text-xs uppercase tracking-wider">{text}</span>
    </div>
  );
}

export function ErrorBlock({ error }: { error: unknown }) {
  return (
    <div className="border border-destructive/40 bg-card p-4">
      <p className="font-mono-data text-xs uppercase tracking-wider text-signal">something broke</p>
      <p className="mt-2 text-sm text-muted-foreground">{error instanceof Error ? error.message : String(error)}</p>
    </div>
  );
}
