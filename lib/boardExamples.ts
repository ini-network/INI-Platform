import type { PostType } from "@/lib/postTypes";

// Example posts for the empty Board. Each one can start a new post of the same type. Never saved.
export const BOARD_EXAMPLES: Record<"cuny" | "nyc", { type: PostType; title: string; detail: string; campus: string; focus: string }[]> = {
    cuny: [
        { type: "Need",         title: "Looking for a designer for a voter-info app",          detail: "We have the data pipeline working and a first version live. Need someone who can make it easy for first-time voters to find their polling site.", campus: "Hunter College",   focus: "Tech & Data" },
        { type: "Offer",        title: "Free GIS mapping help for student clubs",              detail: "I can help your club map anything: food deserts, bike lanes, polling sites. One-hour sessions, bring your data or we'll find some.",              campus: "City Tech",        focus: "Environment & Sustainability" },
        { type: "Participants", title: "10-minute survey on how students use AI for homework", detail: "Any major, any CUNY campus. Results shared with everyone who joins, and you can opt in to a follow-up interview.",                             campus: "Baruch College",   focus: "Education & Youth" },
        { type: "Club",         title: "Civic Hackers Club kickoff, all majors welcome",       detail: "Pizza, project pitches and teams by the end of the night. No coding needed, we need designers and organizers too.",                              campus: "BMCC",             focus: "Community & Civic Engagement" },
        { type: "Showcase",     title: "Presenting our tenant rights study, Jan 20",           detail: "Open to everyone. We surveyed 400 renters in Flatbush. Slides and data shared after the talk.",                                                  campus: "Brooklyn College", focus: "Justice & Government" },
    ],
    nyc: [
        { type: "Hackathon",   title: "Weekend civic hackathon, all levels welcome",      detail: "Build tools for NYC tenants in 48 hours. Mentors, food and prizes provided. Teams form on Friday night.", campus: "Brooklyn",  focus: "Tech & Data" },
        { type: "Internship",  title: "Paid summer internship at a civic tech nonprofit", detail: "10 weeks, hybrid. Open to students and recent grads. Work on tools used by city agencies.",            campus: "Manhattan", focus: "Tech & Data" },
        { type: "Volunteer",   title: "Park cleanup in Prospect Park, Saturday morning",  detail: "Gloves and coffee provided. Bring a friend. About three hours, done by noon.",                          campus: "Brooklyn",  focus: "Environment & Sustainability" },
        { type: "Scholarship", title: "$2,000 scholarship for first-gen students",        detail: "Short essay, due March 1. Open to students at any college in NYC.",                                     campus: "Citywide",  focus: "Education & Youth" },
        { type: "Job",         title: "Community organizer, full-time",                   detail: "Work with tenant associations across Queens. Spanish or Bengali a plus.",                               campus: "Queens",    focus: "Community & Civic Engagement" },
    ],
};