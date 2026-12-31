"use client";

import { useEffect, useState } from "react";
import { INTENTS, POST_TYPES, type PostType } from "@/lib/postTypes";

// Create Post picker: intent, type and focus area, one step at a time.
// Answered steps collapse into a summary line that can be reopened.

const ACCENT = {
    cuny: { fill: "bg-indigo-600",  ring: "border-indigo-600 text-indigo-600",   answer: "text-indigo-700",  hover: "hover:border-indigo-300" },
    nyc:  { fill: "bg-emerald-600", ring: "border-emerald-600 text-emerald-600", answer: "text-emerald-700", hover: "hover:border-emerald-300" },
} as const;
type Accent = (typeof ACCENT)[keyof typeof ACCENT];

type Intent = { key: string; name: string; hint: string; question: string; types: readonly PostType[] };

// Small line icons, one per intent
const ICONS: Record<string, React.ReactNode> = {
    need:    <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
    offer:   <><path d="M9 18h6" /><path d="M10 22h4" /><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z" /></>,
    share:   <><path d="M2 3h20" /><path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3" /><path d="m7 21 5-5 5 5" /></>,
    work:    <><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></>,
    involve: <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />,
    fund:    <><path d="M22 10 12 5 2 10l10 5 10-5z" /><path d="M6 12v5c3 3 9 3 12 0v-5" /></>,
};

// One step: open shows its options, closed shows the answer and "Edit"
function Step({ number, question, answer, isOpen, accent, onOpen, children }: {
    number: number; question: string; answer?: string; isOpen: boolean;
    accent: Accent; onOpen: () => void; children: React.ReactNode;
}) {
    return (
        <div className="border-b border-slate-100 py-3 last:border-0 animate-in fade-in slide-in-from-bottom-1 duration-300">
            <button type="button" onClick={onOpen} aria-expanded={isOpen} className="flex w-full items-center gap-3 text-left">
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs transition ${isOpen ? `border-2 ${accent.ring}` : `${accent.fill} text-white`}`}>
                    {isOpen ? number : "✓"}
                </span>
                <span className={`flex-1 text-sm ${isOpen ? "font-semibold text-slate-800" : "text-slate-500"}`}>{question}</span>
                {!isOpen && answer && (
                    <>
                        <span className={`text-sm font-semibold ${accent.answer}`}>{answer}</span>
                        <span className="text-xs text-slate-400">Edit</span>
                    </>
                )}
            </button>
            {isOpen && <div className="pl-9 pt-3">{children}</div>}
        </div>
    );
}

type Props = {
    side: "cuny" | "nyc";
    type: PostType;
    focus: string;
    focusAreas: string[];
    initialType?: PostType; // set when the post starts from an example
    onTypeChange: (type: PostType) => void;
    onFocusChange: (focus: string) => void;
    onReady: (ready: boolean) => void; // true once every step is answered 
};

export default function PostTypePicker({ side, type, focus, focusAreas, initialType, onTypeChange, onFocusChange, onReady }: Props) {
    const intents: readonly Intent[] = INTENTS[side];
    const accent = ACCENT[side];

    // From an example, steps 1 and 2 are already answered and the picker opens on focus area.
    // Otherwise nothing is picked and only step 1 shows.
    const startIntent = initialType ? intents.find((i) => i.types.includes(initialType)) : undefined;
    const [intentKey, setIntentKey] = useState<string | null>(startIntent?.key ?? null);
    const [typePicked, setTypePicked] = useState(!!startIntent);
    const [focusPicked, setFocusPicked] = useState(false);
    const [open, setOpen] = useState(startIntent ? 2 : 0); // 0 intent, 1 type, 2 focus, 3 all closed

    useEffect(() => { onReady(false); }, [onReady]);

    const intent = intents.find((i) => i.key === intentKey);
    const oneType = intent?.types.length === 1; // e.g. "I can help" skips step 2
    const total = oneType ? 2 : 3;
    const done = [!!intent, !oneType && typePicked, focusPicked].filter(Boolean).length;
    const finished = !!intent && typePicked && focusPicked;

    const pickIntent = (next: Intent) => {
        const single = next.types.length === 1;
        setIntentKey(next.key);
        onTypeChange(next.types[0]);
        setTypePicked(single);
        setOpen(single ? (focusPicked ? 3 : 2) : 1);
        onReady(single && focusPicked);
    };
    const pickType = (t: PostType) => {
        onTypeChange(t);
        setTypePicked(true);
        setOpen(focusPicked ? 3 : 2);
        onReady(focusPicked);
    };
    const pickFocus = (f: string) => {
        onFocusChange(f);
        setFocusPicked(true);
        setOpen(3);
        onReady(true);
    };

    return (
        <div>
            {/* Progress bar */}
            <div className="flex items-center gap-3 mb-1">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${accent.fill} transition-all duration-500`}
                        style={{ width: `${finished ? 100 : (done / total) * 100}%` }} />
                </div>
                <span className="w-20 text-right text-xs text-slate-500">
                    {finished ? "All set" : `Step ${Math.min(done + 1, total)} of ${total}`}
                </span>
            </div>

            {/* Step 1: intent */}
            <Step number={1} question="What are you posting?" answer={intent?.name} isOpen={open === 0} accent={accent} onOpen={() => setOpen(0)}>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {intents.map((i) => (
                        <button key={i.key} type="button" onClick={() => pickIntent(i)}
                            className={`rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:-translate-y-0.5 ${accent.hover}`}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                                className={`h-5 w-5 ${accent.answer}`} aria-hidden="true">
                                {ICONS[i.key]}
                            </svg>
                            <p className="mt-1.5 text-sm font-semibold text-slate-800">{i.name}</p>
                            <p className="text-xs text-slate-500">{i.hint}</p>
                        </button>
                    ))}
                </div>
            </Step>

            {/* Step 2: type, only when the intent has more than one */}
            {intent && !oneType && (
                <Step number={2} question={intent.question} answer={typePicked ? POST_TYPES[type].label : undefined}
                    isOpen={open === 1} accent={accent} onOpen={() => setOpen(1)}>
                    <div className="-mx-2">
                        {intent.types.map((t) => (
                            <button key={t} type="button" onClick={() => pickType(t)}
                                className="block w-full rounded-lg px-2 py-2 text-left transition hover:bg-slate-50">
                                <p className="text-sm font-semibold text-slate-800">{POST_TYPES[t].label}</p>
                                <p className="text-xs text-slate-500">{POST_TYPES[t].hint}</p>
                            </button>
                        ))}
                    </div>
                </Step>
            )}

            {/* Step 3: focus area, after the type is picked */}
            {intent && typePicked && (
                <Step number={oneType ? 2 : 3} question="Focus area" answer={focusPicked ? focus : undefined}
                    isOpen={open === 2} accent={accent} onOpen={() => setOpen(2)}>
                    <div className="flex flex-wrap gap-2">
                        {focusAreas.map((f) => (
                            <button key={f} type="button" onClick={() => pickFocus(f)}
                                className={`rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-600 transition ${accent.hover}`}>
                                {f}
                            </button>
                        ))}
                    </div>
                </Step>
            )}
        </div>
    );
}