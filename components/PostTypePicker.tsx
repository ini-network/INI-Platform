"use client";

import { INTENTS, POST_TYPES, type PostType } from "@/lib/postTypes";

// Create Post picker: pick an intent first, then one of its types.
// The intent comes from the selected type, so the page only stores `value`.

// Full class names so Tailwind picks them up
const TONE = {
    rose:    { card: "border-rose-400 bg-rose-50",       icon: "text-rose-600",    title: "text-rose-900" },
    emerald: { card: "border-emerald-400 bg-emerald-50", icon: "text-emerald-600", title: "text-emerald-900" },
    violet:  { card: "border-violet-400 bg-violet-50",   icon: "text-violet-600",  title: "text-violet-900" },
    sky:     { card: "border-sky-400 bg-sky-50",         icon: "text-sky-600",     title: "text-sky-900" },
    orange:  { card: "border-orange-400 bg-orange-50",   icon: "text-orange-600",  title: "text-orange-900" },
} as const;

// Small line icons, one per intent
const ICONS: Record<string, React.ReactNode> = {
    need:    <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
    offer:   <><path d="M9 18h6" /><path d="M10 22h4" /><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z" /></>,
    share:   <><path d="M2 3h20" /><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3" /><path d="m7 21 5-5 5 5" /></>,
    work:    <><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></>,
    involve: <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />,
    fund:    <><path d="M22 10 12 5 2 10l10 5 10-5z" /><path d="M6 12v5c3 3 9 3 12 0v-5" /></>,
};

type Props = {
    side: "cuny" | "nyc";
    value: PostType;
    onChange: (type: PostType) => void;
};

export default function PostTypePicker({ side, value, onChange }: Props) {
    const intents = INTENTS[side];
    const current = intents.find((i) => (i.types as readonly PostType[]).includes(value)) ?? intents[0];

    return (
        <div className="space-y-5">
            {/* Step 1: intent cards */}
            <div>
                <p className="text-sm font-semibold text-slate-800 mb-2">
                    <span className="text-slate-400 mr-1">1</span> What are you posting?
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {intents.map((intent) => {
                        const active = intent.key === current.key;
                        const tone = TONE[intent.tone];
                        return (
                            <button
                                key={intent.key}
                                type="button"
                                aria-pressed={active}
                                onClick={() => onChange(intent.types[0])}
                                className={`text-left rounded-xl px-4 py-3 transition ${
                                    active ? `border-2 ${tone.card}` : "border border-slate-200 bg-white hover:border-slate-300"
                                }`}
                            >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                                    className={`w-5 h-5 ${active ? tone.icon : "text-slate-400"}`} aria-hidden="true">
                                    {ICONS[intent.key]}
                                </svg>
                                <p className={`mt-1.5 text-sm font-semibold ${active ? tone.title : "text-slate-800"}`}>{intent.name}</p>
                                <p className="text-xs text-slate-500">{intent.hint}</p>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Step 2: only the types that fit the intent */}
            <div>
                <p className="text-sm font-semibold text-slate-800 mb-2">
                    <span className="text-slate-400 mr-1">2</span> {current.question}
                </p>
                <div className="flex flex-wrap gap-2">
                    {current.types.map((t) => {
                        const active = t === value;
                        return (
                            <button
                                key={t}
                                type="button"
                                aria-pressed={active}
                                onClick={() => onChange(t)}
                                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition ${
                                    active ? "border-2 border-slate-800 bg-slate-50 font-medium text-slate-900" : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                                }`}
                            >
                                <span className={`w-1.5 h-1.5 rounded-full ${POST_TYPES[t].dot}`} />
                                {POST_TYPES[t].label}
                            </button>
                        );
                    })}
                </div>
                <p className="mt-2 text-xs text-slate-500">{POST_TYPES[value].hint}</p>
            </div>
        </div>
    );
}