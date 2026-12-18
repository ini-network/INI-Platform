"use client";
import { useState } from "react";
import { createClient } from "@/utils/supabase/client";
import Link from "next/link";

// One comment as it comes back from Supabase, with the author's name joined from contacts
interface Comment {
  id: string;
  author_id: string;
  parent_id: string | null;
  body: string;
  created_at: string;
  author: { name: string } | null;
}

interface Props {
  postId: string;
  postAuthorId: string;
  myContactId: string | null; // null when the user has no linked profile yet
}

// Comments under one Board post. They load only when someone opens them.
// One level of replies: you can reply to a comment, not to a reply.
export default function PostComments({ postId, postAuthorId, myContactId }: Props) {
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<Comment[] | null>(null); // null = not loaded yet
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [sending, setSending] = useState(false);

  const columns = "id, author_id, parent_id, body, created_at, author:contacts(name)";

  const load = async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("post_comments")
      .select(columns)
      .eq("post_id", postId)
      .order("created_at", { ascending: true });
    if (error) console.error("Failed to load comments:", error);
    setComments((data as unknown as Comment[]) ?? []);
  };

  const toggle = () => {
    setOpen(!open);
    if (!open && comments === null) load(); // first open: fetch them
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myContactId || text.trim() === "") return;
    setSending(true);
    const supabase = createClient();
    const { data, error } = await supabase
      .from("post_comments")
      .insert({ post_id: postId, author_id: myContactId, parent_id: replyTo?.id ?? null, body: text.trim() })
      .select(columns)
      .single();
    setSending(false);
    if (error) {
      // The database blocks more than 20 comments per hour (migration 005)
      if (error.message.includes("rate_limit")) {
        alert("You've commented a lot in the last hour. Try again in a little while.");
      } else {
        console.error("Failed to comment:", error);
        alert("Couldn't post your comment. Try again.");
      }
      return;
    }
    setComments((prev) => [...(prev ?? []), data as unknown as Comment]);
    setText("");
    setReplyTo(null);
  };

  const remove = async (id: string) => {
    if (!window.confirm("Delete this comment?")) return;
    const supabase = createClient();
    const { error } = await supabase.from("post_comments").delete().eq("id", id);
    if (error) {
      console.error("Failed to delete comment:", error);
      return;
    }
    // The database also removes replies to a deleted comment (on delete cascade)
    setComments((prev) => (prev ?? []).filter((c) => c.id !== id && c.parent_id !== id));
  };

  const topLevel = (comments ?? []).filter((c) => c.parent_id === null);
  const repliesTo = (id: string) => (comments ?? []).filter((c) => c.parent_id === id);
  // Same as the database rules: your own comment, or any comment on your post
  const canDelete = (c: Comment) =>
    myContactId !== null && (c.author_id === myContactId || postAuthorId === myContactId);

  // "timestamp. Using as a reference Reddit and Hacker News.
  const timeAgo = (iso: string) => {
    const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(iso).toLocaleDateString();
  };

  // Two initials for the small circle next to each name, like the research cards in the feed
  const initials = (name: string | undefined) =>
    (name ?? "?").split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  const renderComment = (c: Comment, isReply: boolean) => (
    <div key={c.id} className="flex gap-3">
      <div className={`${isReply ? "w-6 h-6 text-[10px]" : "w-8 h-8 text-xs"} shrink-0 rounded-full bg-slate-100 text-slate-600 font-bold flex items-center justify-center`}>
        {initials(c.author?.name)}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-bold text-slate-800">{c.author?.name ?? "Someone"}</span>
          <span className="text-xs text-slate-400">{timeAgo(c.created_at)}</span>
        </div>
        <p className="text-sm text-slate-700 mt-0.5 whitespace-pre-wrap break-words">{c.body}</p>
        <div className="flex gap-3 mt-1">
          {!isReply && myContactId && (
            <button type="button" onClick={() => setReplyTo(c)}
              className="text-xs font-bold text-slate-400 hover:text-blue-600">Reply</button>
          )}
          {canDelete(c) && (
            <button type="button" onClick={() => remove(c.id)}
              className="text-xs font-bold text-slate-400 hover:text-rose-600">Delete</button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="mt-4 pt-4 border-t border-slate-100">
      <button type="button" onClick={toggle} className="text-sm font-bold text-slate-500 hover:text-slate-800">
        💬 {open ? "Hide comments" : comments ? `Comments (${comments.length})` : "Comments"}
      </button>

      {open && (
        <div className="mt-3 space-y-4">
          {comments === null && <p className="text-sm text-slate-400">Loading…</p>}
          {comments !== null && comments.length === 0 && (
            <p className="text-sm text-slate-400">No comments yet. Start the conversation.</p>
          )}

          {/* One block per conversation */}
          <div className="space-y-5">
            {topLevel.map((c) => (
              <div key={c.id}>
                {renderComment(c, false)}
                {/* Replies hang under the comment's circle, like a Reddit thread */}
                {repliesTo(c.id).length > 0 && (
                  <div className="ml-4 mt-3 pl-5 border-l-2 border-slate-100 space-y-3">
                    {repliesTo(c.id).map((r) => renderComment(r, true))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {myContactId ? (
            <form onSubmit={send} className="space-y-2">
              {replyTo && (
                <p className="text-xs text-slate-500">
                  Replying to <span className="font-bold">{replyTo.author?.name ?? "comment"}</span>{" "}
                  <button type="button" onClick={() => setReplyTo(null)}
                    className="text-blue-600 hover:underline">Cancel</button>
                </p>
              )}
              <div className="flex gap-2">
                <input value={text} onChange={(e) => setText(e.target.value)} maxLength={2000}
                  placeholder={replyTo ? "Write a reply" : "Add a comment"}
                  className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500" />
                <button type="submit" disabled={sending || text.trim() === ""}
                  className="px-4 py-2 text-sm font-bold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:bg-slate-300">
                  {sending ? "…" : "Post"}
                </button>
              </div>
            </form>
          ) : (
              <div className="flex items-center justify-between gap-3 rounded-lg px-3 py-2 bg-blue-50/50 border border-blue-100/70">
                <p className="text-sm text-slate-600">Set up your profile to join the conversation.</p>
                <Link href="/profile" className="shrink-0 text-sm font-bold text-blue-600 hover:underline">
                  Create profile →
                </Link>
              </div>
          )}
        </div>
      )}
    </div>
  );
}