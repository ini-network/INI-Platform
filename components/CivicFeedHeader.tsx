"use client";

type Side = "cuny" | "nyc";
type View = "feed" | "board";

const SIDES = {
  cuny: { title: "CUNY", line: "College events, research and teammates across campuses." },
  nyc: { title: "NYC Civic", line: "City jobs, hackathons, volunteering and scholarships." },
};

const CHIP = {
  nyc: "bg-emerald-400/20 border-emerald-300/60 text-emerald-50 shadow-[0_0_12px_rgba(52,211,153,0.3)] hover:bg-emerald-400/30",
  cuny: "bg-indigo-400/20 border-indigo-300/60 text-indigo-50 shadow-[0_0_12px_rgba(129,140,248,0.3)] hover:bg-indigo-400/30",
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
  const other: Side = side === "cuny" ? "nyc" : "cuny";

  return (
    <div className="mb-8">
      <style>{`@keyframes cf-shine { from { left: -70%; } to { left: 140%; } }`}</style>
      <div className="relative overflow-hidden bg-slate-950 px-6 pt-12 pb-16 text-center">
        <div className="absolute inset-0 pointer-events-none opacity-20">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[220px] bg-indigo-600 rounded-full blur-[120px]" />
        </div>
        <div key={side} className="relative z-10">
          <Shine>
            <span className="text-sm font-bold text-indigo-300 uppercase tracking-widest">Civic Feed</span>
          </Shine>
          <div className="flex items-center justify-center gap-4 mt-2">
            <Shine>
              <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-emerald-400">
                {SIDES[side].title}
              </h1>
            </Shine>
            <button onClick={() => onSwitch(other)}
              title={`Switch to ${SIDES[other].title}`}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-base font-bold transition-colors ${CHIP[other]}`}>
              <span aria-hidden>⇄</span>
              {other === "nyc" ? "NYC" : "CUNY"}
            </button>
          </div>
          <p className="text-lg text-slate-400 mt-4">{SIDES[side].line}</p>
        </div>
      </div>

      {showViews && (
        <div className="relative flex justify-center -mt-7">
          <div className="inline-flex bg-white border border-slate-300 rounded-xl overflow-hidden shadow-[0_8px_24px_rgba(15,23,42,0.18)]">
            {(["feed", "board"] as const).map((v) => (
              <button key={v}
                onClick={() => onView(v)}
                className={`px-10 py-3 text-base font-bold transition-colors ${view === v ? "bg-slate-900 text-white shadow-[inset_0_-3px_0_#818cf8]" : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"}`}>
                {v === "feed" ? "Feed" : "Board"}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}