// Post types for the Civic Feed Board, shared by the page, the cards and the post modal.
export const POST_TYPES = {
    Need:         { label: "Seeking Help",             chip: "Needs",        dot: "bg-rose-500",    side: "cuny" },
    Offer:        { label: "Offering Help",            chip: "Offers",       dot: "bg-emerald-500", side: "cuny" },
    Participants: { label: "Looking for Participants", chip: "Participants", dot: "bg-amber-500",   side: "cuny" },
    Showcase:     { label: "Showcase",                 chip: "Showcase",     dot: "bg-blue-500",    side: "cuny" },
    Research:     { label: "Research",                 chip: "Research",     dot: "bg-violet-500",  side: "both" },
    Internship:   { label: "Internship",               chip: "Internships",  dot: "bg-sky-500",     side: "nyc" },
    Job:          { label: "Job",                      chip: "Jobs",         dot: "bg-slate-500",   side: "nyc" },
    Volunteer:    { label: "Volunteer",                chip: "Volunteer",    dot: "bg-green-500",   side: "nyc" },
    Hackathon:    { label: "Hackathon",                chip: "Hackathons",   dot: "bg-orange-500",  side: "nyc" },
    Scholarship:  { label: "Scholarship",              chip: "Scholarships", dot: "bg-pink-500",    side: "nyc" },
    SeekingStudents: { label: "Seeking Students",      chip: "Seeking Students", dot: "bg-teal-500", side: "cuny" },
    Club:         { label: "Club",                     chip: "Clubs",        dot: "bg-fuchsia-500",   side: "cuny" },
} as const;
export type PostType = keyof typeof POST_TYPES;

// Small tag for a post type: neutral pill with a colored dot.
export function TypeTag({ type }: { type: PostType }) {
    const t = POST_TYPES[type];
    return (
        <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-700">
            <span className={`w-1.5 h-1.5 rounded-full ${t.dot}`} />
            {t.label}
        </span>
    );
}

// Types that can be posted on a side: its own types plus the shared ones.
export function typesFor(side: string) {
    return (Object.keys(POST_TYPES) as PostType[])
        .filter((t) => POST_TYPES[t].side === side || POST_TYPES[t].side === "both");
}