// Post types for the Board. The keys are what the database saves, so labels can change freely.
export const POST_TYPES = {
    Need:            { label: "Seeking Collab Partner",                   chip: "Collab Partners",     dot: "bg-rose-500",    side: "cuny", hint: "Find someone to work on a project, research or club with you",  example: "Looking for a designer for a voter-info app" },
    Participants:    { label: "Seeking Research Participants / Feedback", chip: "Participants",        dot: "bg-amber-500",   side: "cuny", hint: "Recruit people for a study, survey or user feedback",            example: "15-minute survey on how students commute" },
    SeekingStudents: { label: "Seeking Student Researchers",              chip: "Student Researchers", dot: "bg-teal-500",    side: "cuny", hint: "Faculty or labs looking for students to join a project",         example: "Paid RA spot in my urban health lab" },
    Offer:           { label: "Offering Expertise / Advisory",            chip: "Expertise",           dot: "bg-emerald-500", side: "cuny", hint: "Share a skill, advice or mentoring as a subject matter expert", example: "Free GIS mapping help for student clubs" },
    Research:        { label: "Research Project",                         chip: "Research",            dot: "bg-violet-500",  side: "both", hint: "Share research you're working on",                               example: "Mapping heat islands in the South Bronx" },
    Showcase:        { label: "Showcase: Research Presentations",         chip: "Showcase",            dot: "bg-blue-500",    side: "cuny", hint: "Present finished work or an upcoming talk",                      example: "Presenting our housing data study, Jan 20" },
    Club:            { label: "Club",                                     chip: "Clubs",               dot: "bg-fuchsia-500", side: "cuny", hint: "Promote a club or its events",                                   example: "Coding Club kickoff, all majors welcome" },
    Job:             { label: "Job",                                      chip: "Jobs",                dot: "bg-slate-500",   side: "nyc",  hint: "A paid role open to New Yorkers",                                 example: "Community organizer, full-time, Queens" },
    Internship:      { label: "Internship",                               chip: "Internships",         dot: "bg-sky-500",     side: "nyc",  hint: "An internship for students or early-career people",              example: "Paid summer internship at a civic tech nonprofit" },
    Volunteer:       { label: "Volunteer",                                chip: "Volunteer",           dot: "bg-green-500",   side: "nyc",  hint: "A volunteer opportunity in the city",                            example: "Park cleanup in Prospect Park, Saturday morning" },
    Hackathon:       { label: "Hackathon",                                chip: "Hackathons",          dot: "bg-orange-500",  side: "nyc",  hint: "A hackathon or build event",                                     example: "Weekend civic hackathon in Brooklyn, all levels welcome" },
    Scholarship:     { label: "Scholarship",                              chip: "Scholarships",        dot: "bg-pink-500",    side: "nyc",  hint: "A scholarship, grant or award",                                  example: "$2,000 scholarship for first-gen students, due March 1" },
} as const;
export type PostType = keyof typeof POST_TYPES;

// Create Post step 1: three intents per side, each with only the types that fit it
export const INTENTS = {
    cuny: [
        { key: "need",  name: "I need help", hint: "Looking for people to join or support", question: "Who are you looking for?", tone: "rose",    types: ["Need", "Participants", "SeekingStudents"] },
        { key: "offer", name: "I can help",  hint: "Share expertise, advice or mentoring",   question: "What are you offering?",  tone: "emerald", types: ["Offer"] },
        { key: "share", name: "I'm sharing", hint: "Show your work or promote something",   question: "What are you sharing?",   tone: "violet",  types: ["Research", "Showcase", "Club"] },
    ],
    nyc: [
        { key: "work",    name: "Work",               hint: "Jobs and internships",        question: "What kind of role?",    tone: "sky",    types: ["Job", "Internship"] },
        { key: "involve", name: "Get involved",       hint: "Volunteering and hackathons", question: "What kind of event?",   tone: "orange", types: ["Volunteer", "Hackathon"] },
        { key: "fund",    name: "Funding & research", hint: "Scholarships and research",   question: "What are you sharing?", tone: "violet", types: ["Scholarship", "Research"] },
    ],
} as const;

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