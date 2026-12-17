"use client";
import { TypeTag, type PostType } from "@/lib/postTypes";

// Only the fields the card shows. Full Board posts have more, and can be passed as they are.
export type BoardCardPost = {
    post_type: PostType;
    title: string;
    description: string;
    focus_area: string;
    campus: string | null;
    expires_at: string;
    author: { name: string; campus: string | null };
    post_comments?: { count: number }[];
};

/**
 * Compact Board card for the grid: type, title, who and where, two lines of description,
 * and a footer with the focus area and when it expires. Clicking it opens the full post.
 */
export default function BoardCard({ post, onOpen }: { post: BoardCardPost; onOpen: () => void }) {
    const until = new Date(post.expires_at).toLocaleDateString("en-US", { month: "short", day: "numeric" });

    return (
        <button onClick={onOpen}
            className="text-left bg-white border border-slate-200 rounded-2xl p-4 flex flex-col gap-2 h-full hover:border-slate-300 hover:shadow-md transition-all">
            <TypeTag type={post.post_type} />
            <h3 className="font-bold text-slate-900 leading-snug line-clamp-2">{post.title}</h3>
            <p className="text-xs text-slate-500 truncate">
                {post.author.name} · {post.campus || post.author.campus || "NYC"}
            </p>
            <p className="text-sm text-slate-600 leading-relaxed line-clamp-2">{post.description}</p>
        <div className="mt-auto pt-2 border-t border-slate-100 flex justify-between gap-3 text-xs text-slate-400">
          <span className="truncate">{post.focus_area}</span>
          <span className="shrink-0">
            💬 {post.post_comments?.[0]?.count ?? 0} · Until {until}
          </span>
        </div>
        </button>
    );
}