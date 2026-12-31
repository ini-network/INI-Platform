"use client";

import { useEffect, useRef, useState } from "react";
import { POST_TYPES, type PostType } from "@/lib/postTypes";
import { BOARD_EXAMPLES } from "@/lib/boardExamples";
import BoardCard from "@/components/BoardCard";

const AUTOPLAY_MS = 3000;
const AUTOPLAY_LIMIT_MS = 5 * 60 * 1000;

// Where a card sits by its distance from the center: front, then tucked behind on each side
const SLOTS = [
  { x: 0, scale: 1, opacity: 1, z: 10 },
  { x: 150, scale: 0.86, opacity: 0.75, z: 6 },
  { x: 250, scale: 0.74, opacity: 0.4, z: 3 },
];

function cardStyle(d: number, dragX: number): React.CSSProperties {
  const a = Math.abs(d);
  if (a > 2) return { transform: `translateX(${d > 0 ? 320 : -320}px) scale(0.65)`, opacity: 0, zIndex: 0 };
  const slot = SLOTS[a];
  return { transform: `translateX(${Math.sign(d) * slot.x + dragX}px) scale(${slot.scale})`, opacity: slot.opacity, zIndex: slot.z };
}

type Props = {
  side: "cuny" | "nyc";
  onUse: (type: PostType) => void; // opens Create Post with this type already picked
};

export default function ExampleDeck({ side, onUse }: Props) {
  const examples = BOARD_EXAMPLES[side];
  const n = examples.length;
  const accent = side === "nyc" ? { text: "text-emerald-600", bar: "bg-emerald-400" } : { text: "text-indigo-600", bar: "bg-indigo-300" };

  const [index, setIndex] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [autoplay, setAutoplay] = useState(true);
  const startX = useRef<number | null>(null);
  const deckRef = useRef<HTMLDivElement>(null);

  const go = (step: number) => setIndex((i) => (i + step + n) % n);

  // Distance from the current card, wrapped so the deck loops
  const offset = (k: number) => {
    let d = (k - index + n) % n;
    if (d > n / 2) d -= n;
    return d;
  };

  // Autoplay is off for people who ask for less motion, and stops for good after 5 minutes
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setAutoplay(false); return; }
    const stop = setTimeout(() => setAutoplay(false), AUTOPLAY_LIMIT_MS);
    return () => clearTimeout(stop);
  }, []);

  // Trackpad: a two-finger swipe sends sideways wheel events. A short lock keeps one swipe to one card.
  useEffect(() => {
    const deck = deckRef.current;
    if (!deck) return;
    let total = 0;
    let locked = false;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; // vertical scroll stays normal
      e.preventDefault(); // stops Chrome's swipe-to-go-back
      if (locked) return;
      total += e.deltaX;
      if (Math.abs(total) > 40) {
        const step = total > 0 ? 1 : -1;
        setIndex((i) => (i + step + n) % n);
        total = 0;
        locked = true;
        setTimeout(() => { locked = false; total = 0; }, 400);
      }
    };
    deck.addEventListener("wheel", onWheel, { passive: false });
    return () => deck.removeEventListener("wheel", onWheel);
  }, [n]);

  // Drag: the front card follows the pointer, and a long enough drag changes card
  const endDrag = () => {
    if (startX.current === null) return;
    if (dragX < -60) go(1);
    if (dragX > 60) go(-1);
    startX.current = null;
    setDragging(false);
    setDragX(0);
  };

  return (
    <div onMouseEnter={() => setHovering(true)} onMouseLeave={() => setHovering(false)}>
      {/* Fills the active dot while autoplay waits for the next card */}
      <style>{`@keyframes deck-fill { from { width: 0 } to { width: 100% } }`}</style>

      <div
        ref={deckRef}
        tabIndex={0}
        aria-label="Example posts. Use the left and right arrow keys to move."
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
          if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
        }}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button")) return; // let the card's button click
          startX.current = e.clientX;
          setDragging(true);
        }}
        onPointerMove={(e) => { if (startX.current !== null) setDragX(e.clientX - startX.current); }}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        className="relative h-[350px] overflow-hidden touch-pan-y overscroll-x-contain outline-none"
      >
        {examples.map((ex, k) => {
          const d = offset(k);
          const front = d === 0;
          return (
            <div
              key={k}
              style={cardStyle(d, front ? dragX : 0)}
              onClick={() => { if (!front) go(d); }}
              className={`absolute left-1/2 top-2 -ml-[130px] h-[330px] w-[260px] select-none rounded-3xl ${front ? "shadow-2xl shadow-black/40" : "cursor-pointer"
                } ${dragging && front ? "" : "transition-[transform,opacity] duration-[400ms] ease-[cubic-bezier(.22,1,.36,1)]"}`}
            >
              <BoardCard
                post={{ post_type: ex.type, title: ex.title, description: ex.detail, focus_area: ex.focus, campus: ex.campus, side }}
                footer={
                  <button type="button" tabIndex={front ? 0 : -1}
                    onClick={(e) => { e.stopPropagation(); onUse(ex.type); }}
                    className={`font-bold ${accent.text} hover:underline`}>
                    Post something like this →
                  </button>
                }
              />
            </div>
          );
        })}
      </div>

      {/* Arrows and clickable dots. The active dot fills while autoplay waits. */}
      <div className="mt-1 flex items-center justify-center gap-2.5">
        <button type="button" aria-label="Previous example" onClick={() => go(-1)}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/5 text-slate-200 transition hover:bg-white/10">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
        </button>
        <div className="flex items-center">
          {examples.map((_, k) => (
            <button key={k} type="button" aria-label={`Go to example ${k + 1}`} aria-current={k === index}
              onClick={() => setIndex(k)} className="flex h-6 items-center px-[3px]">
              <span className={`relative block h-[5px] overflow-hidden rounded-full transition-all duration-300 ${k === index ? "w-[18px] bg-white/20" : "w-[5px] bg-white/30"}`}>
                {k === index && (
                  <span
                    key={index}
                    onAnimationEnd={() => go(1)}
                    className={`absolute inset-y-0 left-0 rounded-full ${accent.bar}`}
                    style={autoplay
                      ? { animation: `deck-fill ${AUTOPLAY_MS}ms linear forwards`, animationPlayState: hovering || dragging ? "paused" : "running" }
                      : { width: "100%" }}
                  />
                )}
              </span>
            </button>
          ))}
        </div>
        <button type="button" aria-label="Next example" onClick={() => go(1)}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/5 text-slate-200 transition hover:bg-white/10">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
        </button>
      </div>
    </div>
  );
}