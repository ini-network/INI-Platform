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
    dot: "bg-indigo-400",
  },
  nyc: {
    title: "Metro-NYC Opportunities",
    short: "Metro-NYC",
    line: "City jobs, hackathons, volunteering and scholarships.",
    text: "text-emerald-300",
    dot: "bg-emerald-400",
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

// Dark band at the top of the Civic Feed. Same look as the INI home hero:
// slate-900 with an indigo light and an emerald light. Anything passed as children
// shows inside the band, under the tabs (used by the empty Board).
export default function CivicFeedHeader({ side, view, showViews, onSwitch, onView, children }: {
  side: Side;
  view: View;
  showViews: boolean;
  onSwitch: (side: Side) => void;
  onView: (view: View) => void;
  children?: React.ReactNode;
}) {
  const theme = THEME[side];
  const other: Side = side === "cuny" ? "nyc" : "cuny";

  return (
    <div className="relative mb-8 overflow-hidden bg-slate-900 text-white">
      <style>{`@keyframes cf-shine { from { left: -70%; } to { left: 140%; } }`}</style>

      {/* Background lights, like the home page hero */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-1/2 -right-1/4 h-[900px] w-[900px] rounded-full bg-gradient-to-br from-indigo-600/20 to-purple-600/10 blur-3xl" />
        <div className="absolute -bottom-1/2 -left-1/4 h-[700px] w-[700px] rounded-full bg-gradient-to-tr from-emerald-600/20 to-slate-800/10 blur-3xl" />
      </div>

      <div key={side} className="relative z-10 px-6 pt-12 text-center">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-sm font-bold text-indigo-200 backdrop-blur-md">
            <span className={`h-2 w-2 animate-pulse rounded-full ${theme.dot}`} />
            INI Civic Feed
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-white">Beta</span>
          </span>
        </div>
        <Shine>
          <h1 className={`mt-4 text-4xl md:text-6xl font-extrabold tracking-tight ${theme.text}`}>
            {theme.title}
          </h1>
        </Shine>
        <p className="mt-4 text-lg text-slate-300">{theme.line}</p>
        <button onClick={() => onSwitch(other)}
          className="mt-3 text-sm text-slate-400 underline underline-offset-4 transition-colors hover:text-white">
          Switch to {THEME[other].short} →
        </button>
      </div>

      {/* Feed / Board tabs, same pattern as the site's navbar */}
      {showViews && (
        <div className="relative z-10 mt-8 flex justify-center">
          <div className="inline-flex gap-1 rounded-2xl border border-white/10 bg-white/5 p-1">
            {(["feed", "board"] as const).map((v) => (
              <button key={v}
                onClick={() => onView(v)}
                className={`rounded-xl px-10 py-2 transition-colors ${view === v ? "bg-white text-slate-900" : "text-slate-200 hover:bg-white/10"}`}>
                <span className="block text-base font-bold">{VIEWS[v].name}</span>
                <span className={`block text-xs ${view === v ? "text-slate-500" : "text-slate-400"}`}>{VIEWS[v].hint}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {children
        ? <div className="relative z-10 mx-auto max-w-7xl px-8 pt-10 pb-12">{children}</div>
        : <div className="pb-12" />}
    </div>
  );
}