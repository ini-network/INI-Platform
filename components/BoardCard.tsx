"use client";
import { POST_TYPES, type PostType } from "@/lib/postTypes";
import { useState } from "react";
import { campusLogo } from "@/lib/campuses";

// Only the fields the card shows. Full Board posts have more, and can be passed as they are.
export type BoardCardPost = {
    post_type: PostType;
    title: string;
    description: string;
    focus_area: string;
    campus: string | null;
    side?: "cuny" | "nyc";
    author?: { name: string; campus: string | null };
    post_comments?: { count: number }[];
};

/**
 * One card for every place a post shows: the Board grid, the Create Post preview and the example deck.
 * Top: campus and type. Middle: title, description and focus area. Footer: changes by place
 * (who posted and comments by default, or whatever is passed as `footer`).
 */
export default function BoardCard({ post, onOpen, footer }: {
    post: BoardCardPost;
    onOpen?: () => void;
    footer?: React.ReactNode;
}) {
    const campus = post.campus || post.author?.campus || "NYC";
    const logo = campusLogo(campus);
    const [logoFailed, setLogoFailed] = useState(false); // falls back to the building icon
    const focusColor = post.side === "nyc" ? "bg-emerald-50 text-emerald-800" : "bg-indigo-50 text-indigo-800";

    return (
        <div
            onClick={onOpen}
            role={onOpen ? "button" : undefined}
            tabIndex={onOpen ? 0 : undefined}
            onKeyDown={onOpen ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); } } : undefined}
            className={`flex h-full flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white text-left text-slate-900 ${
                onOpen ? "cursor-pointer transition-all hover:border-slate-300 hover:shadow-md" : ""
            }`}
        >
            {/* Who: campus (photo goes in the square later) and the type */}
            <div className="flex items-center gap-2.5 px-[18px] pt-4">
                {logo && !logoFailed ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logo} alt="" onError={() => setLogoFailed(true)}
                        className="h-9 w-9 shrink-0 rounded-xl border border-slate-100 bg-white object-contain p-1" />
                ) : (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                        {post.side === "nyc" ? (
                            // Metro-NYC posts show a place, not a campus
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]" aria-hidden="true">
                                <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" />
                            </svg>
                        ) : (
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]" aria-hidden="true">
                                <path d="M3 21h18" /><path d="M5 21V8l7-4 7 4v13" /><path d="M9 21v-6h6v6" />
                            </svg>
                        )}
                    </div>
                )}
                <div className="min-w-0">
                    <p className="truncate text-[13px] font-bold leading-tight">{campus}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                        <span className={`h-[7px] w-[7px] rounded-sm ${POST_TYPES[post.post_type].dot}`} />
                        {POST_TYPES[post.post_type].chip}
                    </p>
                </div>
            </div>

            {/* What: the post itself */}
            <div className="flex flex-1 flex-col gap-2 px-[18px] pt-3.5">
                <h3 className="line-clamp-3 text-lg font-extrabold leading-snug tracking-tight">{post.title}</h3>
                <p className="line-clamp-3 text-[13px] leading-relaxed text-slate-600">{post.description}</p>
                <span className={`self-start rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${focusColor}`}>{post.focus_area}</span>
            </div>

            {/* Footer: by default who posted and how many comments */}
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 px-[18px] py-3 text-xs text-slate-500">
                {footer ?? (
                    <>
                        <span className="truncate">Posted by <b className="font-bold text-slate-900">{post.author?.name}</b></span>
                        <span className="shrink-0">💬 {post.post_comments?.[0]?.count ?? 0}</span>
                    </>
                )}
            </div>
        </div>
    );
}