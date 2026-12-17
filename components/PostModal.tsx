"use client";
import { useEffect } from "react";
import PostComments from "@/components/PostComments";
import { TypeTag, type PostType } from "@/lib/postTypes";

// Fields the modal shows. Full Board posts have more, and can be passed as they are.
export type ModalPost = {
    id: string;
    author_id: string;
    post_type: PostType;
    title: string;
    description: string;
    focus_area: string;
    campus: string | null;
    expires_at: string;
    author: { name: string; campus: string | null; role_title: string | null };
};

/**
 * Full view of a Board post, opened from a card in the grid.
 * Actions (author profile, express interest, delete) stay in the page and come in as callbacks,
 * so this component only handles the layout. Closes with the ✕, the Escape key, or a click outside.
 */
export default function PostModal({ post, canDelete, myContactId, onClose, onOpenAuthor, onExpressInterest, onDelete }: {
    post: ModalPost;
    canDelete: boolean;
    myContactId: string | null;
    onClose: () => void;
    onOpenAuthor: () => void;
    onExpressInterest: () => void;
    onDelete: () => void;
}) {
    // Close with the Escape key
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    const until = new Date(post.expires_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

    return (
        <div onClick={onClose}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
            <div onClick={(e) => e.stopPropagation()}
                className="bg-white w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-3xl shadow-2xl animate-in zoom-in-95 duration-200">

                {/* Top: type, focus area, expiry, close */}
                <div className="sticky top-0 bg-white/95 backdrop-blur flex items-center gap-2 px-6 py-4 border-b border-slate-100">
                    <TypeTag type={post.post_type} />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2 py-1 rounded">{post.focus_area}</span>
                    <span className="ml-auto text-xs text-slate-400">Until {until}</span>
                    <button onClick={onClose} aria-label="Close"
                        className="ml-2 w-8 h-8 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors">
                        ✕
                    </button>
                </div>

                <div className="px-6 py-5">
                    <h2 className="text-2xl font-bold text-slate-900 leading-tight">{post.title}</h2>

                    {/* Author: tap the name to see their profile */}
                    <p className="text-sm text-slate-500 mt-2">
                        <button type="button" onClick={onOpenAuthor} className="font-bold text-slate-800 hover:text-blue-600 hover:underline">
                            {post.author.name}
                        </button>
                        {post.author.role_title && <> · {post.author.role_title}</>}
                        {" · "}{post.campus || post.author.campus || "NYC"}
                    </p>

                    <p className="text-slate-600 leading-relaxed whitespace-pre-wrap mt-5">{post.description}</p>

                    <div className="flex items-center gap-3 mt-6">
                        <button onClick={onExpressInterest}
                            className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-6 py-2.5 rounded-xl text-sm transition-colors shadow-sm">
                            ✉️ Express Interest
                        </button>
                        {canDelete && (
                            <button onClick={onDelete}
                                className="text-sm font-bold text-rose-600 hover:bg-rose-50 px-4 py-2.5 rounded-xl transition-colors">
                                Delete post
                            </button>
                        )}
                    </div>

                    <PostComments postId={post.id} postAuthorId={post.author_id} myContactId={myContactId} />
                </div>
            </div>
        </div>
    );
}