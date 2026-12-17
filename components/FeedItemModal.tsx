"use client";
import { useEffect } from "react";

// Fields the modal shows. The CUNY feed items have exactly these, and can be passed as they are.
export type FeedModalItem = {
    source: "Events" | "Research";
    title: string;
    campus: string;
    detail: string;
    date: string;
    url: string;
    description: string;
    location: string;
};

/**
 * Full view of a CUNY feed item (college event or research), opened from a card in the grid.
 * The AI summary is fetched by the page and passed in: "loading" while waiting, "" if it failed
 */
export default function FeedItemModal({ item, insight, onClose }: {
    item: FeedModalItem;
    insight: string | undefined;
    onClose: () => void;
}) {
    // Close with the Escape key
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    const isEvent = item.source === "Events";
    const when = new Date(item.date).toLocaleDateString("en-US", isEvent
        ? { weekday: "long", month: "long", day: "numeric" }
        : { month: "long", day: "numeric", year: "numeric" });

    return (
        <div onClick={onClose}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div onClick={(e) => e.stopPropagation()}
                className="bg-white w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-3xl shadow-2xl animate-in zoom-in-95 duration-200">

                {/* Top: source, college, close */}
                <div className="sticky top-0 bg-white/95 backdrop-blur flex items-center gap-2 px-6 py-4 border-b border-slate-100">
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${isEvent ? "bg-blue-50 text-blue-700" : "bg-violet-50 text-violet-700"}`}>
                        {isEvent ? "Event" : "Research"}
                    </span>
                    <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">{item.campus}</span>
                    <button onClick={onClose} aria-label="Close"
                        className="ml-auto w-8 h-8 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors">
                        ✕
                    </button>
                </div>

                <div className="px-6 py-5">
                    <h2 className="text-2xl font-bold text-slate-900 leading-tight">{item.title}</h2>
                    <p className="text-sm text-slate-500 mt-2">{when} · {item.detail}</p>
                    {item.location && <p className="text-sm font-medium text-slate-700 mt-1">📍 {item.location}</p>}

                    {/* AI summary when we have it, otherwise the original description */}
                    <div className="mt-5">
                        {insight === "loading" ? (
                            <p className="text-sm text-slate-400">Writing a quick summary…</p>
                        ) : insight ? (
                            <>
                                <p className="text-slate-700 leading-relaxed">{insight}</p>
                                <p className="text-[11px] text-slate-400 mt-1">AI summary</p>
                            </>
                        ) : item.description ? (
                            <p className="text-slate-600 leading-relaxed whitespace-pre-wrap">{item.description}</p>
                        ) : null}
                    </div>

                    <a href={item.url} target="_blank" rel="noopener noreferrer"
                        className="inline-block mt-6 bg-slate-900 hover:bg-slate-800 text-white font-bold px-6 py-2.5 rounded-xl text-sm transition-colors">
                        {isEvent ? "Open event" : "Read research"} ↗
                    </a>
                </div>
            </div>
        </div>
    );
}