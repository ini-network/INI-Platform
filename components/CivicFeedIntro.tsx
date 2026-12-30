"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

type Side = "cuny" | "nyc";

// Words for the rotating headline. Each one takes the color of the side it belongs to.
const WORDS: { text: string; side: Side }[] = [
    { text: "campus events", side: "cuny" },
    { text: "research", side: "cuny" },
    { text: "city jobs", side: "nyc" },
    { text: "hackathons", side: "nyc" },
    { text: "teammates", side: "cuny" },
    { text: "internships", side: "nyc" },
];

const WORD_COLOR = { cuny: "text-indigo-300", nyc: "text-emerald-300" };

// The APIs return a list. Count it, or return null if the shape isn't what we expect.
function countOf(data: unknown): number | null {
    if (Array.isArray(data)) return data.length;
    if (data && typeof data === "object") {
        const list = Object.values(data).find(Array.isArray);
        if (list) return list.length;
    }
    return null;
}

/**
 * The numbers come from the same routes the feed already uses, so they match what the user will see.
 */
export default function CivicFeedIntro({ isLoggedIn, onPick }: {
    isLoggedIn: boolean;
    onPick: (side: Side) => void;
}) {
    const [wordIndex, setWordIndex] = useState(0);
    const [fading, setFading] = useState(false);
    const [cunyCount, setCunyCount] = useState<number | null | undefined>(undefined);
    const [nycCount, setNycCount] = useState<number | null | undefined>(undefined);

    // Rotate the headline word. Skipped for users who prefer reduced motion.
    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const timer = setInterval(() => {
            setFading(true);
            setTimeout(() => {
                setWordIndex((i) => (i + 1) % WORDS.length);
                setFading(false);
            }, 300);
        }, 2200);
        return () => clearInterval(timer);
    }, []);

    // Live counts for each card. A failed request just hides that number.
    useEffect(() => {
        fetch("/api/cuny-events").then((r) => r.json()).then((d) => setCunyCount(countOf(d))).catch(() => setCunyCount(null));
        fetch("/api/nyc-jobs").then((r) => r.json()).then((d) => setNycCount(countOf(d))).catch(() => setNycCount(null));
    }, []);

    const word = WORDS[wordIndex];

    return (
        <div className="relative overflow-hidden bg-slate-950 min-h-full flex flex-col justify-center px-6 py-12">
            <div className="absolute inset-0 pointer-events-none opacity-20">
                <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[320px] bg-indigo-600 rounded-full blur-[120px]" />
            </div>

            <div className="relative z-10 text-center max-w-3xl mx-auto">
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-bold text-indigo-300 uppercase tracking-widest">
                    INI Civic Feed
                    <span className="rounded-full border border-white/25 px-2 py-px text-[10px] text-slate-200 tracking-wide">Beta</span>
                </span>
                {/* The rotating word has its own line, so the words around it don't shift when its length changes */}
                <h1 className="mt-6 text-5xl md:text-6xl font-extrabold tracking-tight text-white leading-tight">
                    Find
                    <span className={`block transition-all duration-300 ${WORD_COLOR[word.side]} ${fading ? "opacity-0 translate-y-1.5" : "opacity-100"}`}>
                        {word.text}
                    </span>
                    across New York.
                </h1>
                <p className="text-lg text-slate-400 mt-4">Pick a side to start. You can switch anytime.</p>
            </div>

            <div className="relative z-10 grid sm:grid-cols-2 gap-6 w-full max-w-3xl mx-auto mt-12 -translate-x-[3px]">
                {/* CUNY side */}
                <div className="flex flex-col items-center text-center bg-white text-slate-900 border-[3px] border-slate-900 rounded-2xl p-7 shadow-[6px_6px_0_#6366f1] transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[8px_8px_0_#6366f1]">
                    <span className="rounded-full border-2 border-slate-900 bg-indigo-100 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider">CUNY members</span>
                    <h2 className="mt-4 min-h-[3.5rem] flex items-center text-2xl md:text-3xl font-bold leading-tight">CUNY Resources</h2>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                        Campus events, research and teammates.<br />Sign in with a cuny.edu email.
                    </p>
                    {cunyCount !== null && (
                        <div className="mt-5 w-full border-t-2 border-dashed border-slate-300 pt-4">
                            <p className="text-4xl font-bold tabular-nums text-indigo-700">{cunyCount ?? "…"}</p>
                            <p className="text-xs text-slate-500 mt-1">upcoming campus events</p>
                        </div>
                    )}
                    <div className="flex-1 min-h-4" />
                    {isLoggedIn ? (
                        <button onClick={() => onPick("cuny")}
                            className="rounded-xl border-2 border-slate-900 bg-indigo-200 px-5 py-2.5 text-sm font-bold hover:bg-indigo-300 transition-colors">
                            Browse CUNY →
                        </button>
                    ) : (
                        <Link href="/login"
                            className="rounded-xl border-2 border-slate-900 bg-indigo-200 px-5 py-2.5 text-sm font-bold hover:bg-indigo-300 transition-colors">
                            Sign in with CUNY email →
                        </Link>
                    )}
                </div>

                {/* Metro-NYC side */}
                <div className="flex flex-col items-center text-center bg-white text-slate-900 border-[3px] border-slate-900 rounded-2xl p-7 shadow-[6px_6px_0_#10b981] transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[8px_8px_0_#10b981]">
                    <span className="rounded-full border-2 border-slate-900 bg-emerald-100 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider">All New Yorkers</span>
                    <h2 className="mt-4 min-h-[3.5rem] flex items-center text-2xl md:text-3xl font-bold leading-tight">Metro-NYC Opportunities</h2>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                        City jobs, internships and civic projects.<br />No account needed to browse.
                    </p>
                    {nycCount !== null && (
                        <div className="mt-5 w-full border-t-2 border-dashed border-slate-300 pt-4">
                            <p className="text-4xl font-bold tabular-nums text-emerald-700">{nycCount ?? "…"}</p>
                            <p className="text-xs text-slate-500 mt-1">open city jobs and internships</p>
                        </div>
                    )}
                    <div className="flex-1 min-h-4" />
                    <button onClick={() => onPick("nyc")}
                        className="rounded-xl border-2 border-slate-900 bg-emerald-200 px-5 py-2.5 text-sm font-bold hover:bg-emerald-300 transition-colors">
                        Browse City-wide →
                    </button>
                </div>
            </div>
        </div>
    );
}