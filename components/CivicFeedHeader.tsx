"use client";

type Side = "cuny" | "nyc";
type View = "feed" | "board";

// Each side has its own color so users always know which one they're on
const THEME = {
  cuny: {
    title: "CUNY Resources",
    short: "CUNY",
    line: "Events, research and teammates across CUNY campuses.",
    text: "text-indigo-300",
    glow: "bg-indigo-600",
    activeTab: "shadow-[inset_0_-3px_0_#818cf8]",
  },
  nyc: {
    title: "Metro-NYC Opportunities",
    short: "Metro-NYC",
    line: "City jobs, hackathons, volunteering and scholarships.",
    text: "text-emerald-300",
    glow: "bg-emerald-600",
    activeTab: "shadow-[inset_0_-3px_0_#34d399]",
  },
};

// A short line under each tab so Feed and Board are easy to tell apart
const VIEWS = {
  feed: { name: "Feed", hint: "What's happening" },
  board: { name: "Board", hint: "Post and team up" },
};

function Shine({ children }: { children: React.ReactNode }) {
  return (
    <span className="relative inline-block overflow-hidden">
      {children}
      <span aria-hidden
        className="pointer-events-none absolute inset-y-0 w-[35%] -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent"
        style={{ left: "-70%", animation: "cf-shine 1.4s ease-out 0.4s 1 forwards" }} />
    </span>
  );
}

export default function CivicFeedHeader({ side, view, showViews, onSwitch, onView }: {
  side: Side;
  view: View;
  showViews: boolean;
  onSwitch: (side: Side) => void;
  onView: (view: View) => void;
}) {
  const theme = THEME[side];
  const other: Side = side === "cuny" ? "nyc" : "cuny";

  return (
    <div className="mb-8">
      <style>{`@keyframes cf-shine { from { left: -70%; } to { left: 140%; } }`}</style>
      <div className="relative overflow-hidden bg-slate-950 px-6 pt-12 pb-16 text-center">
        <div className="absolute inset-0 pointer-events-none opacity-25">
          <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[220px] rounded-full blur-[120px] ${theme.glow}`} />
        </div>
        <div key={side} className="relative z-10">
          <div className="flex items-center justify-center gap-2">
            <span className={`text-sm font-bold uppercase tracking-widest ${theme.text}`}>INI Civic Feed</span>
            <span className="rounded-full border border-white/25 px-2 py-0.5 text-[11px] font-semibold text-slate-200">Beta</span>
          </div>
          <Shine>
            <h1 className={`mt-2 text-4xl md:text-6xl font-extrabold tracking-tight ${theme.text}`}>
              {theme.title}
            </h1>
          </Shine>
          <p className="text-lg text-slate-400 mt-4">{theme.line}</p>
          <button onClick={() => onSwitch(other)}
            className="mt-3 text-sm text-slate-400 underline underline-offset-4 hover:text-white transition-colors">
            Switch to {THEME[other].short} →
          </button>
        </div>
      </div>

      {showViews && (
        <div className="relative flex justify-center -mt-8">
          <div className="inline-flex bg-white border border-slate-300 rounded-xl overflow-hidden shadow-[0_8px_24px_rgba(15,23,42,0.18)]">
            {(["feed", "board"] as const).map((v) => (
              <button key={v}
                onClick={() => onView(v)}
                className={`px-10 py-2.5 transition-colors ${view === v ? `bg-slate-900 text-white ${theme.activeTab}` : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"}`}>
                <span className="block text-base font-bold">{VIEWS[v].name}</span>
                <span className={`block text-xs ${view === v ? "text-slate-300" : "text-slate-400"}`}>{VIEWS[v].hint}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}