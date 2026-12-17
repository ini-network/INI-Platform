"use client";
import Link from "next/link";

type Side = "cuny" | "nyc";

// Glass-style button shared by both cards. On hover it lifts 1px and a faint light passes over it.
const glassButton =
    "relative overflow-hidden inline-block px-8 py-2.5 rounded-full text-base font-bold border border-white/20 border-t-white/35 backdrop-blur-md transition-all duration-200 hover:-translate-y-px " +
    "after:absolute after:inset-y-0 after:-left-[60%] after:w-[30%] after:-skew-x-12 after:bg-gradient-to-r after:from-transparent after:via-white/20 after:to-transparent after:transition-all after:duration-700 hover:after:left-[130%]";

/**
 * First-visit intro for the Civic Feed: what it is, and a choice between the CUNY and NYC sides.
 * Full-width dark section, same look as the INI home page (slate-950, indigo glow, indigo-purple-emerald gradient title).
 * Visitors who aren't signed in get a sign-in link on the CUNY card, since that side needs a cuny.edu email.
 */
export default function CivicFeedIntro({ isLoggedIn, onPick }: {
    isLoggedIn: boolean;
    onPick: (side: Side) => void;
}) {
    return (
        <div className="relative overflow-hidden bg-slate-950 min-h-full flex flex-col justify-center px-6 py-10">
            <div className="absolute inset-0 pointer-events-none opacity-20">
                <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[320px] bg-indigo-600 rounded-full blur-[120px]" />
            </div>

            <div className="relative z-10 text-center max-w-2xl mx-auto">
                <span className="inline-block px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-bold text-indigo-300 uppercase tracking-widest mb-6">
                    New on INI
                </span>
                <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight">
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-emerald-400">Civic Feed</span>
                </h1>
                <p className="text-lg text-slate-400 mt-5 leading-relaxed">
                    Events, research and opportunities in one place. Find what's happening, post what you're working on, and meet people who can help.
                </p>
            </div>

            <div className="relative z-10 grid sm:grid-cols-2 gap-5 w-full max-w-3xl mx-auto mt-12">
                {/* CUNY side */}
                <div className="text-center rounded-3xl p-8 bg-white/5 border border-indigo-400/30">
                    <h2 className="text-3xl font-bold text-white">CUNY</h2>
                    <p className="text-sm text-indigo-300 mt-1 mb-5">With your cuny.edu email</p>
                    <ul className="text-base text-slate-300 space-y-2 mb-8">
                        <li>College events and research</li>
                        <li>Teammates across campuses</li>
                        <li>Showcase your projects</li>
                    </ul>
                    {isLoggedIn ? (
                        <button onClick={() => onPick("cuny")}
                            className={`${glassButton} bg-indigo-300/15 text-indigo-100 shadow-[0_0_10px_rgba(129,140,248,0.22)]`}>
                            Go to CUNY
                        </button>
                    ) : (
                        <Link href="/login"
                            className={`${glassButton} bg-indigo-300/15 text-indigo-100 shadow-[0_0_10px_rgba(129,140,248,0.22)]`}>
                            Sign in with CUNY email
                        </Link>
                    )}
                </div>

                {/* NYC side */}
                <div className="text-center rounded-3xl p-8 bg-white/5 border border-emerald-400/30">
                    <h2 className="text-3xl font-bold text-white">NYC Civic</h2>
                    <p className="text-sm text-emerald-300 mt-1 mb-5">Open to every New Yorker</p>
                    <ul className="text-base text-slate-300 space-y-2 mb-8">
                        <li>City jobs and internships</li>
                        <li>Hackathons and volunteering</li>
                        <li>Scholarships and research</li>
                    </ul>
                    <button onClick={() => onPick("nyc")}
                        className={`${glassButton} bg-emerald-300/10 text-emerald-100 shadow-[0_0_10px_rgba(52,211,153,0.2)]`}>
                        Go to NYC
                    </button>
                </div>
            </div>

            <p className="relative z-10 text-center text-sm text-slate-500 mt-8">You can switch sides anytime.</p>
        </div>
    );
}