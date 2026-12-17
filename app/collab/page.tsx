"use client";
import Link from "next/link";
import {useState, useEffect, useMemo} from "react";
import {createClient} from "@/utils/supabase/client";
import {INTEREST_BUCKETS} from "@/lib/taxonomy";
import {ContactProfile} from "@/components/ProfileModal";
import BoardAuthorCard from "@/components/BoardAuthorCard";
import {isCunyEmail} from "@/lib/cuny";
import PostComments from "@/components/PostComments";
import NycFeed from "@/components/NycFeed";
import CivicFeedIntro from "@/components/CivicFeedIntro";

// --- INTERFACES ---

/**
 * Interface representing a structured collaboration feed item.
 * Utilizes a nested `author` dictionary mapping to relational Supabase joins 
 * between 'collaboration_posts' and 'contacts' tables.
 */
interface CollaborationPost {
    id: string;
    author_id: string;
    post_type: PostType;
    side: "cuny" | "nyc";
    title: string;
    description: string;
    focus_area: string;
    campus: string | null;
    expires_at: string;
    created_at: string;
    // Nesting resolved relational values loaded via Supabase's inner joins
    author: {
        id: string;
        name: string;
        campus: string | null;
        role_title: string | null;
        affiliation: string | null;
        capabilities: string | null;
        notes: string | null;
        email_contact: string | null;
        contact_domains: { domains: { domain_name: string } }[];
    };
}

// One event from /api/cuny-events (public college calendars)
interface CunyEvent {
    id: string;
    title: string;
    type: string;
    campus: string;
    url: string;
    startsAt: string;
    description: string;
    location: string;
}

// One item from /api/research (CUNY Academic Works)
interface ResearchItem {
    id: string;
    title: string;
    author: string;
    campus: string;
    url: string;
    publishedAt: string;
    kind: string;
    description: string;
}

// One card in the CUNY feed. Events and research share this shape so they can live in one list.
interface FeedItem {
    id: string;
    source: "Events" | "Research";
    title: string;
    campus: string;
    detail: string;      // second line: time and type for events, kind and author for research
    date: string;
    url: string;
    description: string; // only shown after a tap
    location: string; // only for events, not research
    type: string;
}

// Post types for the Board. Each type has a dot color for its tag
// and the side where it can be posted: "cuny", "nyc" or "both".
const POST_TYPES = {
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
} as const;
type PostType = keyof typeof POST_TYPES;

// Small tag for a post type: neutral pill with a colored dot.
function TypeTag({type}: {type: PostType}) {
    const t = POST_TYPES[type];
    return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-700">
            <span className={`w-1.5 h-1.5 rounded-full ${t.dot}`}/>
            {t.label}
        </span>
    );
}
// Types that can be posted on a side: its own types plus the shared ones.
function typesFor(side: string) {
    return (Object.keys(POST_TYPES) as PostType[])
        .filter((t) => POST_TYPES[t].side === side || POST_TYPES[t].side === "both");
}

// --- TOOLTIP COMPONENT FOR PROGRESSIVE DISCLOSURE ---
const InfoTooltip = ({ text }: { text: string }) => {
    return (
        <div className="group relative inline-flex items-center justify-center ml-2 align-middle">
            <button type="button" className="w-4 h-4 rounded-full bg-slate-200 text-slate-500 text-[10px] font-bold flex items-center justify-center hover:bg-blue-100 hover:text-blue-600 transition-colors">
                ?
            </button>
            <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-56 p-2.5 bg-slate-800 text-white text-xs rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-[9999] text-center pointer-events-none font-normal">
                {text}
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 border-4 border-transparent border-b-slate-800"></div>
            </div>
        </div>
    );
};

/**
 * CollaborationHub Component
 * Manages the civic needs and offers feed. Features active search filtering,
 * post creation gates based on active directory profiles, and a step-by-step 
 * state-machine driving the first-time user onboarding tour.
 */
export default function CollaborationHub() {
    // Feed State
    const [allPosts, setPosts] = useState<CollaborationPost[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    // Filter State
    const [typeFilter, setTypeFilter] = useState<"All" | PostType>("All");
    // Board filters: focus areas checked and search text, same idea as the CUNY feed
    const [pickedFocus, setPickedFocus] = useState<string[]>([]);
    const [boardSearch, setBoardSearch] = useState("");

// Two main tabs (CUNY, NYC Civic). Inside CUNY there are two views: the feed and the Board.
const [side, setSide] = useState<"cuny" | "nyc">("cuny");
// Posts for the current tab. allPosts holds every post the user is allowed to see.
const posts = useMemo(() => allPosts.filter((p) => p.side === side), [allPosts, side]);
const [cunyView, setCunyView] = useState<"feed" | "board">("feed");

// Keep where you are in the URL (?tab=nyc or ?tab=board) so a refresh or a shared link lands there
const syncUrl = (tab: string | null) => {
    const url = new URL(window.location.href);
    if (tab) url.searchParams.set("tab", tab);
    else url.searchParams.delete("tab");
    window.history.replaceState(null, "", url);
};

useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get("tab");
    if (tab === "nyc") setSide("nyc");
    if (tab === "board") setCunyView("board");
}, []);

    const changeSide = (s: "cuny" | "nyc") => {
        setSide(s);
        localStorage.setItem("civicFeedSide", s);
        // Each side has its own post types, so reset the filter and pick a valid type for the form
        setTypeFilter("All");
        setFormData((prev) => ({ ...prev, post_type: typesFor(s)[0] }));
        syncUrl(s === "nyc" ? "nyc" : cunyView === "board" ? "board" : null);
    };
    // Board text for each side. CUNY is about finding teammates, NYC is about sharing opportunities.
    const BOARD_COPY = {
        cuny: {
            title: "Working on something?",
            pitch: "Your next teammate is at another CUNY campus. Pick an area and tell them what you're building.",
            button: "Team up",
        },
        nyc: {
            title: "Know about an opportunity?",
            pitch: "Share a hackathon, internship, or volunteer spot with other New Yorkers. Pick an area to start.",
            button: "Share it",
        },
    };

const changeCunyView = (v: "feed" | "board") => {
    setCunyView(v);
    syncUrl(v === "board" ? "board" : null);
};

    // College events for the CUNY tab. Read only, comes from app/api/cuny-events.
    const [cunyEvents, setCunyEvents] = useState<CunyEvent[]>([]);

    useEffect(() => {
        fetch("/api/cuny-events")
            .then((res) => res.json())
            .then((data) => setCunyEvents(data))
            .catch(() => setCunyEvents([])); // if the feeds fail, the section just doesn't show
    }, []);

    // Recent civic research from CUNY Academic Works. Read only, comes from app/api/research.
    const [research, setResearch] = useState<ResearchItem[]>([]);
    // Which chip is selected, and how many cards to show before "Show more"
    const [feedFilter, setFeedFilter] = useState<"All" | "Events" | "Research">("All");
    const [visibleCount, setVisibleCount] = useState(20);
    // The card that's open right now (only one at a time)
    const [openId, setOpenId] = useState<string | null>(null);
    // AI summaries we already got, by card. "loading" while we wait for one.
    const [insights, setInsights] = useState<Record<string, string>>({});
    // search text, and which colleges and types are checked
    const [search, setSearch] = useState("");
    const [pickedCampuses, setPickedCampuses] = useState<string[]>([]);
    const [pickedTypes, setPickedTypes] = useState<string[]>([]);
    // Which time section is showing all its cards ("See all"). Only one at a time.
    const [openSection, setOpenSection] = useState<string | null>(null);


    useEffect(() => {
        fetch("/api/research")
            .then((res) => res.json())
            .then((data) => setResearch(data))
            // if the feed fails, the section just doesn't show
            .catch(() => setResearch([]));
    }, []);

    // Events and research mixed into one list, before any filter
const now = Date.now();

const allItems: FeedItem[] = [
    ...cunyEvents.map((ev) => ({
        id: ev.id, source: "Events" as const, title: ev.title, campus: ev.campus, type: ev.type,
        detail: `${new Date(ev.startsAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} · ${ev.type}`,
        date: ev.startsAt, url: ev.url, description: ev.description, location: ev.location,
    })),
    ...research.map((r) => ({
        id: r.id, source: "Research" as const, title: r.title, campus: r.campus, type: r.kind,
        detail: `${r.kind} · ${r.author}`,
        date: r.publishedAt, url: r.url, description: r.description, location: "",
    })),
];

// How many items each college or type has, e.g. { "City Tech": 81 }. Shown next to each checkbox.
const countBy = (field: "campus" | "type") => {
    const counts: Record<string, number> = {};
    for (const item of allItems) counts[item[field]] = (counts[item[field]] ?? 0) + 1;
    return counts;
};
const campusCounts = countBy("campus");
const typeCounts = countBy("type");

// What's actually shown: an item has to pass every filter
const query = search.trim().toLowerCase();

const feedItems = allItems
    .filter((item) => feedFilter === "All" || item.source === feedFilter)
    .filter((item) => pickedCampuses.length === 0 || pickedCampuses.includes(item.campus))
    .filter((item) => pickedTypes.length === 0 || pickedTypes.includes(item.type))
    .filter((item) => query === "" || `${item.title} ${item.description}`.toLowerCase().includes(query))
    // Closest to today first, in either direction: tomorrow's event and yesterday's paper both go on top
    .sort((a, b) =>
        Math.abs(new Date(a.date).getTime() - now) - Math.abs(new Date(b.date).getTime() - now)
    );
// Time sections for the default view: what's on today, this week, later, and new research
const SECTIONS = ["Today", "This week", "Coming up", "New research"];
const DAY = 24 * 60 * 60 * 1000;
const startOfToday = new Date();
startOfToday.setHours(0, 0, 0, 0);

const sectionOf = (item: FeedItem) => {
    if (item.source === "Research") return "New research";
    const t = new Date(item.date).getTime();
    if (t < startOfToday.getTime() + DAY) return "Today";
    if (t < startOfToday.getTime() + 7 * DAY) return "This week";
    return "Coming up";
};

// When someone is filtering or searching we show one plain list instead of sections
const isFiltering = feedFilter !== "All" || pickedCampuses.length > 0 || pickedTypes.length > 0 || query !== "";

// Check or uncheck a value in one of the filter lists
const togglePick = (list: string[], setList: (v: string[]) => void, value: string) => {
    setList(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
    setVisibleCount(20); // start from the top when filters change
};
    // Open or close a card. The first time a card opens we ask the AI for a short summary.
const toggleCard = (item: FeedItem, key: string) => {
    if (openId === key) {
        setOpenId(null);
        return;
    }
    setOpenId(key);

    if (insights[key] !== undefined) return; // already asked for this card

    setInsights((prev) => ({ ...prev, [key]: "loading" }));
    fetch("/api/insight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: item.title, kind: item.detail, campus: item.campus, description: item.description }),
    })
        .then((res) => res.json())
        .then((data) => setInsights((prev) => ({ ...prev, [key]: data.insight })))
        .catch(() => setInsights((prev) => ({ ...prev, [key]: "" })));
};

    // One feed card. Used both in the time sections and in the filtered list.
    const renderCard = (item: FeedItem) => {
        const key = `${item.source}-${item.id}`;
        const isOpen = openId === key;
        const d = new Date(item.date);

        return (
            <div key={key}
                onClick={() => toggleCard(item, key)}
                className="bg-white border border-slate-200 rounded-xl p-3 cursor-pointer hover:border-slate-300 transition-colors">
                <div className="flex items-center gap-3">
                    {/* Events get a date tile, research gets the college initials */}
                    {item.source === "Events" ? (
                        <div className="w-12 shrink-0 text-center rounded-lg bg-blue-50 py-1">
                            <div className="text-[11px] text-blue-600">{d.toLocaleDateString("en-US", { month: "short" })}</div>
                            <div className="text-lg font-bold text-blue-900 leading-none">{d.getDate()}</div>
                        </div>
                    ) : (
                        <div className="w-12 h-12 shrink-0 rounded-full bg-violet-50 flex items-center justify-center text-sm font-bold text-violet-800">
                            {item.campus.split(" ").map((w) => w[0]).join("").slice(0, 2)}
                        </div>
                    )}

                    <div className="flex-1 min-w-0">
                        <div className={`font-semibold text-slate-800 ${isOpen ? "" : "truncate"}`}>{item.title}</div>
                        <div className="text-sm text-slate-500 truncate">{item.detail}</div>
                    </div>

                    <span className="shrink-0 text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">{item.campus}</span>
                    <span className="shrink-0 text-slate-400 text-xs">{isOpen ? "▲" : "▼"}</span>
                </div>

                {/* Details only show after a tap */}
                {isOpen && (
                    <div className="mt-3 pt-3 border-t border-slate-100 pl-[60px]">
                        {item.location && (
                            <p className="text-sm font-medium text-slate-700 mb-1">📍 {item.location}</p>
                        )}
                        {insights[key] === "loading" ? (
                            <p className="text-sm text-slate-400 mb-3">Writing a quick summary…</p>
                        ) : insights[key] ? (
                            <div className="mb-3">
                                <p className="text-sm text-slate-700">{insights[key]}</p>
                                <p className="text-[11px] text-slate-400 mt-1">AI summary</p>
                            </div>
                        ) : item.description ? (
                            <p className="text-sm text-slate-600 mb-3">{item.description}</p>
                        ) : null}
                        <a href={item.url} target="_blank" rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-block text-sm font-bold text-blue-600 hover:underline">
                            {item.source === "Events" ? "Open event" : "Read research"} ↗
                        </a>
                    </div>
                )}
            </div>
        );
    };
    // Inspect Profile State
    const [inspectContact, setInspectContact] = useState<ContactProfile | null>(null);

    // Create Post Modal State
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [allContacts, setAllContacts] = useState<{ id: string; name: string }[]>([]); // For simulating Auth

    // Form State
    const [formData, setFormData] = useState({
        author_id: "",
        post_type: "Need",
        title: "",
        description: "",
        focus_area: "Tech & Data",
        campus: "",
        duration_days: "14"
    });

    const uniqueFocusAreas = Object.keys(INTEREST_BUCKETS);

    const [currentUserContactId, setCurrentUserContactId] = useState<string | null>(null);
    const [myProfile, setMyProfile] = useState<{ name: string; role_title: string | null; campus: string | null } | null>(null);

    const [isLoggedIn, setIsLoggedIn] = useState(false);
    // The CUNY side (feed and Board) is only for people signed in with a CUNY email
    const [isCuny, setIsCuny] = useState(false);
    // False until we know who is signed in, so CUNY users don't see the "CUNY only" message flash first
    const [authChecked, setAuthChecked] = useState(false);
    const [showLoginPrompt, setShowLoginPrompt] = useState(false);

    // Track active user login state dynamically
    useEffect(() => {
        const supabase = createClient();
        const checkUser = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            setIsLoggedIn(!!user);
            setIsCuny(isCunyEmail(user?.email));
            setAuthChecked(true);
        };
        checkUser();

        const { data: { subscription } } = supabase.auth.onAuthStateChange(
            (_event, session) => {
                setIsLoggedIn(!!session?.user);
                setIsCuny(isCunyEmail(session?.user?.email));
            }
        );
        return () => subscription.unsubscribe();
    }, []);
    // First visit: show the intro
    // visitor picked a side before.
    const [showIntro, setShowIntro] = useState(false);
    useEffect(() => {
        if (!authChecked) return;
        if (new URLSearchParams(window.location.search).get("tab")) return;
        const saved = localStorage.getItem("civicFeedSide");
        if (saved === "cuny" || saved === "nyc") { setSide(saved); return; }
        if (isLoggedIn && !isCuny) { setSide("nyc"); return; }
        setShowIntro(true);
    }, [authChecked, isLoggedIn, isCuny]);

    // --- TUTORIAL / ONBOARDING
    const [tourStep, setTourStep] = useState<number>(-1);

    useEffect(() => {
        const hasVisitedBefore = localStorage.getItem("hasVisitedCollabBefore");
        const hasSeen = localStorage.getItem("hasSeenCollabTutorial");
        if (!hasVisitedBefore) {
            localStorage.setItem("hasVisitedCollabBefore", "true");
            if (!hasSeen) {
                setTourStep(0); // Launch Welcome Modal only if it is the very first visit/session
            }
        }
    }, []);

    const startTour = () => {
        // The tour walks through the posts
        setSide("cuny");
        changeCunyView("board");
        setTourStep(1);
    };
    const endTour = () => {
        setTourStep(-1);
        localStorage.setItem("hasSeenCollabTutorial", "true");
    };

    /**
     * INITIAL DATA RETRIEVAL PIPELINE
     * 
     * Orchestrates two asynchronous processes:
     * 1. Auth check: Fetch current user, look up their profile link `linked_contact_id`
     *    inside `public.users` schema. Blocks post authorship unless a public profile is linked.
     * 2. Opportunities Feed: Retrieves unexpired collaboration items with a complex join filter,
     *    ensuring the author's public publishing flag is toggled on (`contacts.is_public == true`).
     */
    useEffect(() => {
        const fetchData = async () => {
            setIsLoading(true);
            try {
                const supabase = createClient();

                // Check secure user session details
                const {data: {user}} = await supabase.auth.getUser();
                if (user) {
                    // Match auth context with directory contacts database records
                    const {data: userData} = await supabase
                        .from('users')
                        .select('linked_contact_id')
                        .eq('id', user.id)
                        .single();

                    if (userData?.linked_contact_id) {
                        setCurrentUserContactId(userData.linked_contact_id);              

                        // Load the profile so the post form can show who is posting and prefill the campus
                        const { data: profile } = await supabase
                            .from('contacts')
                            .select('name, role_title, campus')
                            .eq('id', userData.linked_contact_id)
                            .single();
                        if (profile) setMyProfile(profile);

                        // Auto-fill author ID and campus
                        setFormData(prev => ({ ...prev, author_id: userData.linked_contact_id, campus: profile?.campus ?? "" }));
                    }
                }

                // 1. Fetch unexpired feed posts using nested Supabase join mappings
                const {data: postData, error: postError} = await supabase
                    .from('collaboration_posts')
                    .select(`
            *,
            author:contacts!inner (
              id, name, campus, role_title, affiliation, capabilities, notes, email_contact,
              contact_domains ( domains ( domain_name ) )
            )
          `)
                    .eq('contacts.is_public', true) 
                    .gt('expires_at', new Date().toISOString())
                    .order('created_at', {ascending: false});

                if (postError) throw postError;
                setPosts(postData as CollaborationPost[]);

                // 2. Fetch lightweight directory index mapping names to IDs for author bindings
                const {data: contactData} = await supabase
                    .from('contacts')
                    .select('id, name')
                    .eq('is_public', true)
                    .order('name');

                if (contactData) setAllContacts(contactData);

            } catch (error) {
                console.error("Error fetching hub data:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchData();
    }, []);

    // --- FILTERING LOGIC ---
    const displayedPosts = useMemo(() => {
        const q = boardSearch.trim().toLowerCase();
        return posts.filter(post => {
            const typeMatch = typeFilter === "All" || post.post_type === typeFilter;
            const focusMatch = pickedFocus.length === 0 || pickedFocus.includes(post.focus_area);
            const searchMatch = q === "" || `${post.title} ${post.description}`.toLowerCase().includes(q);
            return typeMatch && focusMatch && searchMatch;
        });
    }, [posts, typeFilter, pickedFocus, boardSearch]);

    // How many posts each focus area has. Shown next to each checkbox.
    const focusCounts: Record<string, number> = {};
    for (const post of posts) focusCounts[post.focus_area] = (focusCounts[post.focus_area] ?? 0) + 1;
    // How many posts each type has. Shown next to each type in the filters.
    const postTypeCounts: Record<string, number> = {};
    for (const post of posts) postTypeCounts[post.post_type] = (postTypeCounts[post.post_type] ?? 0) + 1;

    // Open "Create Post" 
    const openCreateWith = (focus: string) => {
        if (!isLoggedIn) { setShowLoginPrompt(true); return; }
        setFormData({ ...formData, focus_area: focus });
        setIsCreateOpen(true);
    };

    // --- CREATE POST LOGIC ---
    const handleCreatePost = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.author_id) return alert("Please select your profile to post.");

        setIsSubmitting(true);

        try {
            const supabase = createClient();

            // Calculate Expiration Date
            const expirationDate = new Date();
            expirationDate.setDate(expirationDate.getDate() + parseInt(formData.duration_days));

            const {data, error} = await supabase
                .from('collaboration_posts')
                .insert([{
                    author_id: formData.author_id,
                    post_type: formData.post_type,
                    side: side,
                    title: formData.title,
                    description: formData.description,
                    focus_area: formData.focus_area,
                    campus: formData.campus || null,
                    expires_at: expirationDate.toISOString()
                }])
                .select(`
          *,
          author:contacts (
            id, name, campus, role_title, affiliation, capabilities, notes, email_contact,
            contact_domains ( domains ( domain_name ) )
          )
        `)
                .single();

            if (error) throw error;

            // Unshift adds it to the very top of our local feed
            setPosts(prev => [data as CollaborationPost, ...prev]);
            setIsCreateOpen(false);

            // Reset Form
            setFormData({...formData, title: "", description: ""});

        } catch (error) {
            console.error("Failed to post:", error);
            alert("Failed to create post. Check console.");
        } finally {
            setIsSubmitting(false);
        }
    };

    // --- DELETE POST  ---

    // Open the author's full profile. Logged-out users see the login prompt instead.
    const openAuthorProfile = (post: CollaborationPost) => {
        if (!isLoggedIn) {
            setShowLoginPrompt(true);
            return;
        }
        // Map the complex domain structure to a flat array for the ProfileModal
        const mappedContact: ContactProfile = {
            ...post.author,
            domains: post.author.contact_domains?.map((cd) => (cd as {
                domains: { domain_name: string }
            }).domains.domain_name) || []
        };
        setInspectContact(mappedContact);
    };

    const handleDeletePost = async (postId: string) => {
        const isConfirmed = window.confirm("Are you sure you want to delete this post? This cannot be undone.");
        if (!isConfirmed) return;

        try {
            const supabase = createClient();
            const {error} = await supabase
                .from('collaboration_posts')
                .delete()
                .eq('id', postId);

            if (error) throw error;

            // Instantly remove the post from the UI without reloading the page
            setPosts(prevPosts => prevPosts.filter(post => post.id !== postId));

        } catch (error) {
            console.error("Failed to delete post:", error);
            alert("Failed to delete the post. Please try again.");
        }
    };
    // First visit: only the intro. 
    // Picking a side saves it and skips the old welcome tour,
    if (showIntro) {
        return (
            <div className="flex flex-col h-full w-full overflow-hidden font-sans">
                <div className="flex-1 overflow-y-auto overscroll-none bg-slate-950">
                    <CivicFeedIntro
                        isLoggedIn={isLoggedIn}
                        onPick={(s) => { changeSide(s); setShowIntro(false); endTour(); }}
                    />
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full w-full bg-slate-50 overflow-hidden font-sans">

            {/* MAIN CONTENT */}
            <div className="flex-1 overflow-y-auto p-8">
                <div className="max-w-5xl mx-auto">

                    {/* PAGE HEADER & CONTROLS */}
                    <div className={`relative transition-all duration-300 ${tourStep === 3 ? 'z-[100] bg-white p-4 rounded-xl shadow-2xl ring-4 ring-blue-400/50 -m-4 mb-4' : 'mb-8'} flex flex-col md:flex-row justify-between items-start md:items-end gap-4`}>
                        <div>
                            <h2 className="text-3xl font-black text-slate-800 tracking-tight flex items-center">
                                Active Opportunities
                                <InfoTooltip text="This hub displays real-time needs and offers from across the network. Filter, post, or connect directly." />
                            </h2>
                            <p className="text-slate-500 font-medium mt-1">Discover calls for collaboration or offer
                                your expertise.</p>
                        </div>
                        {/* Only where the user can post: NYC for everyone, CUNY for CUNY members */}
                        {(side === "nyc" || isCuny) && (
                            <button
                                onClick={() => {
                                    if (!isLoggedIn) {
                                        setShowLoginPrompt(true);
                                    } else {
                                        setIsCreateOpen(true);
                                    }
                                }}
                                className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-6 py-3 rounded-xl shadow-lg transition-all hover:shadow-xl hover:-translate-y-0.5"
                            >
                                + Create Post
                            </button>
                        )}
                        {tourStep === 3 && (
                            <div className="absolute top-full right-0 mt-4 bg-white rounded-xl shadow-xl p-5 w-80 z-[101] animate-in fade-in slide-in-from-top-4 border border-blue-100 text-left">
                                <h3 className="font-bold text-blue-900 mb-2 flex items-center gap-2"><span>📢</span> 3. Share With The Network</h3>
                                <p className="text-sm text-slate-600 mb-4 whitespace-normal">Have an opportunity or need help? Click "Create Post" to broadcast it to the community. Posts automatically expire after your chosen duration.</p>
                                <div className="flex justify-between items-center">
                                    <span className="text-xs font-semibold text-slate-400">Step 3 of 3</span>
                                    <button onClick={endTour} className="text-xs font-medium text-white bg-blue-600 px-3 py-1.5 rounded hover:bg-blue-700">Finish Tour</button>
                                </div>
                            </div>
                        )}
                    </div>
                    {/* HUB TABS: the two sides of the hub */}
                    <div className="flex justify-center mb-8">
                        <div className="inline-flex bg-slate-100 p-1.5 rounded-2xl gap-1">
                    {([

                        { id: "cuny", label: "CUNY", icon: "🎓" },
                        { id: "nyc", label: "NYC Civic", icon: "🗽" },
                    ] as const).map((tab) => (
                        <button key={tab.id}
                            onClick={() => changeSide(tab.id)}
                                    className={`flex items-center gap-2 px-6 py-3 rounded-xl text-base font-bold transition-all ${side === tab.id ? "bg-blue-600 text-white shadow-md" : "text-slate-500 hover:text-slate-800 hover:bg-white"}`}>
                                    <span>{tab.icon}</span>
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>

            {/* SUB-TABS: the feed and the Board, on both sides. CUNY side only for CUNY members. */}
            {(side === "nyc" || isCuny) && (
                <div className="flex justify-center gap-8 mb-6 border-b border-slate-200">
                    {([
                        { id: "feed", label: "Feed" },
                        { id: "board", label: "Board" },
                    ] as const).map((view) => (
                        <button key={view.id}
                            onClick={() => changeCunyView(view.id)}
                            className={`pb-3 text-sm font-bold border-b-2 -mb-px transition-all ${cunyView === view.id ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
                            {view.label}
                        </button>
                    ))}
                </div>
            )}
                    {/* NYC side: city jobs and internships, open to everyone */}
                    {side === "nyc" && cunyView === "feed" && <NycFeed />}

                    {/* CUNY side is for the CUNY community. Shown only after we know the visitor isn't signed in with a CUNY email. */}
                    {side === "cuny" && authChecked && !isCuny && (
                        <div className="text-center p-12 bg-white rounded-3xl border border-slate-200 shadow-sm">
                            <span className="text-5xl mb-4 block">🎓</span>
                            <h3 className="text-xl font-bold text-slate-800 mb-2">For the CUNY community</h3>
                            <p className="text-slate-500 mb-6 max-w-md mx-auto">
                                The CUNY feed and Board are for CUNY students, faculty, and staff.
                                {isLoggedIn
                                    ? " You're signed in with a personal email. Sign out and sign in with your CUNY email (it ends in cuny.edu) to see them."
                                    : " Sign in with your CUNY email (it ends in cuny.edu) to see them."}
                            </p>
                            {!isLoggedIn && (
                                <Link href="/login"
                                    className="inline-block bg-blue-600 hover:bg-blue-700 text-white font-bold px-6 py-3 rounded-xl shadow-lg transition-all">
                                    Sign in
                                </Link>
                            )}
                            <p className="text-sm text-slate-400 mt-6">
                                Not part of CUNY?{" "}
                                <button onClick={() => changeSide("nyc")} className="text-blue-600 font-bold hover:underline">See NYC Civic</button>
                            </p>
                        </div>
                    )}

                    {/* CUNY side: college events and research. */}
                    <div className={side === "cuny" && isCuny && cunyView === "feed" ? "" : "hidden"}>
    
    
                        {/* CUNY FEED: college events and research in one list. Read only. */}
                        {(cunyEvents.length > 0 || research.length > 0) && (
                            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm mb-8 grid md:grid-cols-[220px_1fr] gap-6">

                                {/* On phones this sits on top of the list. */}
                                <aside className="text-sm">
                                    <input
                                        value={search}
                                        onChange={(e) => { setSearch(e.target.value); setVisibleCount(20); }}
                                        placeholder="Search"
                                        className="w-full border border-slate-200 rounded-lg px-3 py-2 mb-4 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />

                                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Show</p>
                                    <div className="flex flex-wrap gap-2 mb-5">
                                        {(["All", "Events", "Research"] as const).map((chip) => (
                                            <button key={chip}
                                                onClick={() => { setFeedFilter(chip); setVisibleCount(20); }}
                                                className={`px-3 py-1 rounded-full font-bold transition-all ${feedFilter === chip ? "bg-slate-800 text-white" : "bg-slate-100 text-slate-500 hover:text-slate-700"}`}>
                                                {chip}
                                            </button>
                                        ))}
                                    </div>

                                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">College</p>
                                    <div className="space-y-1 mb-5">
                                        {Object.entries(campusCounts)
                                            .sort((a, b) => b[1] - a[1]) // biggest first, like YC
                                            .map(([campus, count]) => (
                                                <label key={campus} className="flex items-center justify-between gap-2 cursor-pointer">
                                                    <span className="flex items-center gap-2">
                                                        <input type="checkbox"
                                                            checked={pickedCampuses.includes(campus)}
                                                            onChange={() => togglePick(pickedCampuses, setPickedCampuses, campus)} />
                                                        {campus}
                                                    </span>
                                                    <span className="text-slate-400">{count}</span>
                                                </label>
                                            ))}
                                    </div>

                                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Type</p>
                                    <div className="space-y-1 mb-5">
                                        {Object.entries(typeCounts)
                                            .sort((a, b) => b[1] - a[1])
                                            .map(([type, count]) => (
                                                <label key={type} className="flex items-center justify-between gap-2 cursor-pointer">
                                                    <span className="flex items-center gap-2">
                                                        <input type="checkbox"
                                                            checked={pickedTypes.includes(type)}
                                                            onChange={() => togglePick(pickedTypes, setPickedTypes, type)} />
                                                        {type}
                                                    </span>
                                                    <span className="text-slate-400">{count}</span>
                                                </label>
                                            ))}
                                    </div>

                                    {/* Only shows up when something is filtered */}
                                    {(pickedCampuses.length > 0 || pickedTypes.length > 0 || search !== "" || feedFilter !== "All") && (
                                        <button onClick={() => { setPickedCampuses([]); setPickedTypes([]); setSearch(""); setFeedFilter("All"); setVisibleCount(20); }}
                                            className="text-blue-600 font-bold hover:underline">
                                            Clear filters
                                        </button>
                                    )}
                                </aside>

     {/* RIGHT: time sections by default, one plain list when filtering */}
        <div className="min-w-0">
            {isFiltering ? (
                <>
                    <p className="text-sm text-slate-500 mb-3">Showing {feedItems.length} of {allItems.length}</p>
                    <div className="space-y-2">
                        {feedItems.slice(0, visibleCount).map(renderCard)}
                        {feedItems.length === 0 && (
                            <p className="text-sm text-slate-500 py-8 text-center">Nothing matches these filters.</p>
                        )}
                    </div>
                    {visibleCount < feedItems.length && (
                        <button onClick={() => setVisibleCount(visibleCount + 20)}
                                className="mt-3 text-sm font-bold text-blue-600 hover:underline">
                            Show more
                        </button>
                    )}
                </>
            ) : (
                SECTIONS.map((section) => {
                    const items = feedItems.filter((item) => sectionOf(item) === section);
                    if (items.length === 0) return null; // skip empty sections

                    const showAll = openSection === section;

                    return (
                        <div key={section} className="mb-6">
                            <h3 className="font-bold text-slate-800 mb-2">
                                {section} <span className="text-slate-400 font-normal">({items.length})</span>
                            </h3>
                            <div className="space-y-2">
                                {(showAll ? items : items.slice(0, 3)).map(renderCard)}
                            </div>
                            {items.length > 3 && (
                                <button onClick={() => setOpenSection(showAll ? null : section)}
                                        className="mt-2 text-sm font-bold text-blue-600 hover:underline">
                                    {showAll ? "Show less" : `See all ${items.length}`}
                                </button>
                            )}
                        </div>
                    );
                })
            )}
        </div>
                                                   
                            </div>
                        )}
                       </div>

                    {/* BOARD: community posts (Need / Offer). The original hub, now in its own tab. */}
            <div className={cunyView === "board" && (side === "nyc" || isCuny) ? "" : "hidden"}>
                        {/* BOARD LAYOUT: filters on the left, posts on the right, same as the CUNY feed */}
                        <div className={posts.length > 0 ? "grid md:grid-cols-[220px_1fr] gap-6" : ""}>

                            {/* FILTERS. On phones this sits on top of the posts. */}
                            {(posts.length > 0 || tourStep === 1) && (
                            <aside className={`relative self-start text-sm transition-all duration-300 ${tourStep === 1 ? 'z-[100] bg-white p-4 rounded-2xl shadow-2xl ring-4 ring-blue-400/50' : 'bg-white p-4 rounded-2xl border border-slate-200 shadow-sm'}`}>
                                <input
                                    value={boardSearch}
                                    onChange={(e) => setBoardSearch(e.target.value)}
                                    placeholder="Search"
                                    className="w-full border border-slate-200 rounded-lg px-3 py-2 mb-4 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />

                                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Type</p>
                                    <div className="space-y-1 mb-5">
                                        {(["All", ...typesFor(side)] as ("All" | PostType)[]).map((t) => (
                                            <button key={t}
                                                onClick={() => setTypeFilter(t)}
                                                className={`w-full flex items-center justify-between px-2 py-1 rounded-lg transition-colors ${typeFilter === t ? "bg-slate-800 text-white font-bold" : "text-slate-700 hover:bg-slate-100"}`}>
                                                <span className="flex items-center gap-2">
                                                    {t !== "All" && <span className={`w-1.5 h-1.5 rounded-full ${POST_TYPES[t].dot}`} />}
                                                    {t === "All" ? "All" : POST_TYPES[t].chip}
                                                </span>
                                                <span className={typeFilter === t ? "text-slate-300" : "text-slate-400"}>
                                                    {t === "All" ? posts.length : postTypeCounts[t] ?? 0}
                                                </span>
                                            </button>
                                        ))}
                                    </div>

                                <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Focus area</p>
                                <div className="space-y-1 mb-5">
                                    {uniqueFocusAreas.map((focus) => (
                                        <label key={focus} className="flex items-center justify-between gap-2 px-2 cursor-pointer">
                                            <span className="flex items-center gap-2">
                                                <input type="checkbox"
                                                    checked={pickedFocus.includes(focus)}
                                                    onChange={() => togglePick(pickedFocus, setPickedFocus, focus)} />
                                                {focus}
                                            </span>
                                            <span className="text-slate-400">{focusCounts[focus] ?? 0}</span>
                                        </label>
                                    ))}
                                </div>

                                {/* Only shows up when something is filtered */}
                                {(pickedFocus.length > 0 || boardSearch !== "" || typeFilter !== "All") && (
                                    <button onClick={() => { setPickedFocus([]); setBoardSearch(""); setTypeFilter("All"); }}
                                        className="text-blue-600 font-bold hover:underline">
                                        Clear filters
                                    </button>
                                )}

                                {tourStep === 1 && (
                                    <div className="absolute top-full left-0 mt-4 bg-white rounded-xl shadow-xl p-5 w-80 z-[101] animate-in fade-in slide-in-from-top-4 border border-blue-100">
                                        <h3 className="font-bold text-blue-900 mb-2">1. Filter Opportunities</h3>
                                        <p className="text-sm text-slate-600 mb-4">Pick Needs or Offers, check the focus areas you care about, or search to find relevant posts.</p>
                                        <div className="flex justify-between items-center">
                                            <span className="text-xs font-semibold text-slate-400">Step 1 of 3</span>
                                            <div className="flex gap-2">
                                                <button onClick={endTour} className="text-xs font-medium text-slate-500 hover:text-slate-700 px-2">Skip</button>
                                                <button onClick={() => setTourStep(2)} className="text-xs font-medium text-white bg-blue-600 px-3 py-1.5 rounded hover:bg-blue-700">Next</button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </aside>
                    )}

                    {/* THE FEED */}
                    <div className={`relative transition-all duration-300 ${tourStep === 2 ? 'z-[100] bg-white p-4 rounded-2xl shadow-2xl ring-4 ring-blue-400/50 -mx-4' : ''}`}>
                    {isLoading ? (
                        <div className="flex justify-center p-12">
                            <div className="animate-pulse text-slate-400 font-bold">Loading Opportunities...</div>
                        </div>
                            ) : displayedPosts.length === 0 ? (
                                posts.length === 0 ? (
                                            /* Board is empty: show the areas people can post about (like YC's Requests for Startups), then the invite */
                                            <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                                                <div className="text-center mb-8">
                                                    <h3 className="text-xl font-bold text-slate-800 mb-2">{BOARD_COPY[side].title}</h3>
                                                    <p className="inline-block text-sm font-bold text-blue-700 bg-blue-50 border border-blue-100 px-4 py-2 rounded-full">{BOARD_COPY[side].pitch}</p>
                                                </div>


                                                {/* One card per area from lib/taxonomy.ts. The line under it is the first few topics of that area. */}
                                                <div className="grid sm:grid-cols-2 gap-3 mb-8">
                                                    {uniqueFocusAreas.map((focus) => (
                                                        <button key={focus} onClick={() => openCreateWith(focus)}
                                                            className="text-left p-4 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50 transition-colors">
                                                            <div className="font-semibold text-slate-800">{focus}</div>
                                                            <div className="text-sm text-slate-500 mt-1">{INTEREST_BUCKETS[focus].slice(0, 3).join(" · ")}</div>
                                                        </button>
                                                    ))}
                                                </div>

                                                {/* Same check as "+ Create Post": logged out users see the login prompt first */}
                                                <div className="text-center">
                                                    <button onClick={() => { if (!isLoggedIn) { setShowLoginPrompt(true); } else { setIsCreateOpen(true); } }}
                                                        className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-6 py-3 rounded-xl shadow-lg transition-all">
                                                        {BOARD_COPY[side].button}
                                                    </button>
                                                </div>
                                            </div>
                                ) : (
        /* There are posts, but none match the filters */
        <div className="text-center p-12 bg-white rounded-3xl border border-slate-200 shadow-sm">
            <p className="text-slate-500">No posts match these filters.</p>
        </div>
    )
) : (
                        <div className="space-y-4">
                            {displayedPosts.map((post) => (
                                <div key={post.id}
                                     className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col md:flex-row gap-6">

                                    {/* Left Column: Context & Author */}
                                    <div
                                        className="md:w-1/3 shrink-0 flex flex-col items-start border-b md:border-b-0 md:border-r border-slate-100 pb-4 md:pb-0 md:pr-6">
                                        <div className="mb-4"><TypeTag type={post.post_type} /></div>
                                        {/* Tap the author's name to see their full profile */}
                                        <button type="button" onClick={() => openAuthorProfile(post)}
                                            title="View profile"
                                            className="text-left font-bold text-slate-800 text-lg leading-tight mb-1 hover:text-blue-600 hover:underline transition-colors">
                                            {post.author.name}
                                        </button>
                                        <p className="text-sm font-medium text-slate-500">{post.author.role_title || "Civic Leader"}</p>
                                        <p className="text-xs font-bold text-slate-400 uppercase mt-1">📍 {post.campus || post.author.campus || "NYC"}</p>
                                    </div>

                                    {/* Right Column: The Post Content */}
                                    <div className="flex-1 flex flex-col">
                                        <div className="flex justify-between items-start mb-2">
                                            <span
                                                className="text-[10px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2 py-1 rounded">{post.focus_area}</span>
                                            <div className="flex items-center gap-3">
                                                <span
                                                    className="text-xs text-slate-400 font-medium flex items-center gap-1">
                                                    ⏱️ Expires {new Date(post.expires_at).toLocaleDateString()}
                                                </span>

                                                {/* Only show the Delete button if the current user authored the post */}
                                                {currentUserContactId === post.author_id && (
                                                    <button
                                                        onClick={() => handleDeletePost(post.id)}
                                                        className="text-[10px] font-bold uppercase tracking-wider text-rose-600 bg-rose-50 px-2 py-1 rounded hover:bg-rose-600 hover:text-white transition-colors"
                                                        title="Delete this post"
                                                    >
                                                        🗑️ Delete
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        <h3 className="text-2xl font-bold text-slate-900 mb-3">{post.title}</h3>
                                        <p className="text-slate-600 text-sm leading-relaxed mb-6 whitespace-pre-wrap flex-1">
                                            {post.description}
                                        </p>

                                        <button
                                            onClick={() => {
                                                if (!isLoggedIn) {
                                                    setShowLoginPrompt(true);
                                                    return;
                                                }
                                                if (!post.author.email_contact) {
                                                    alert(`No email address is listed for ${post.author.name}.`);
                                                    return;
                                                }
                                                const subject = encodeURIComponent(`Regarding your INI Network post: ${post.title}`);
                                                const body = encodeURIComponent(`Hi ${post.author.name},\n\nI saw your post "${post.title}" on the INI Collaboration Hub and I'm very interested in discussing it further.\n\nBest,\n${myProfile?.name ?? "[Your Name]"}`);

                                                window.location.href = `mailto:${post.author.email_contact}?subject=${subject}&body=${body}`;
                                            }}
                                            className="mt-auto self-start bg-slate-900 hover:bg-slate-800 text-white font-bold px-6 py-2.5 rounded-xl text-sm transition-colors shadow-sm"
                                        >
                                            ✉️ Express Interest
                                        </button>
                                        <PostComments postId={post.id} postAuthorId={post.author_id} myContactId={currentUserContactId} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )} 
                    {tourStep === 2 && (
                        <div className="absolute top-0 right-0 -mt-4 bg-white rounded-xl shadow-xl p-5 w-80 z-[101] animate-in fade-in slide-in-from-right-4 border border-blue-100">
                            <h3 className="font-bold text-blue-900 mb-2">2. Browse & Connect</h3>
                            <p className="text-sm text-slate-600 mb-4">Review active posts. Tap the author's name to see their profile, or click "Express Interest" to email them directly.</p>
                            <div className="flex justify-between items-center">
                                <span className="text-xs font-semibold text-slate-400">Step 2 of 3</span>
                                <div className="flex gap-2">
                                    <button onClick={endTour} className="text-xs font-medium text-slate-500 hover:text-slate-700 px-2">Skip</button>
                                    <button onClick={() => setTourStep(3)} className="text-xs font-medium text-white bg-blue-600 px-3 py-1.5 rounded hover:bg-blue-700">Next</button>
                                    
                                </div>
                            </div>
                        </div>
                    )}
                    </div>
                </div>
                    </div>
                </div>
            </div>
         
            {/* ==========================================
          CREATE POST MODAL OVERLAY
          ========================================== */}
            {isCreateOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
                    <div
                        className="bg-white w-full max-w-5xl rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="flex justify-between items-center p-6 border-b border-slate-100 bg-slate-50">
                            <h2 className="text-xl font-bold text-slate-800">Create a Post</h2>
                            <button onClick={() => setIsCreateOpen(false)}
                                    className="text-slate-400 hover:text-slate-700 font-bold">✕ Close
                            </button>
                        </div>

                        <form onSubmit={handleCreatePost} className="p-6 md:p-8 grid md:grid-cols-[1fr_320px] gap-8 max-h-[75vh] overflow-y-auto">

                            {/* LEFT: the form fields */}
                            <div className="space-y-6">

                            {/* REAL AUTH CHECK */}
                            {!currentUserContactId ? (
                                <div
                                    className="bg-rose-50 border border-rose-200 p-5 rounded-2xl mb-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                                    <p className="text-sm font-bold text-rose-800 text-center sm:text-left">
                                        You haven&#39;t published a directory profile yet. You need a public profile to
                                        author a post.
                                    </p>
                                    <Link
                                        href="/profile"
                                        className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-black uppercase tracking-widest px-4 py-2 rounded-lg transition-colors whitespace-nowrap"
                                    >
                                        Create Profile
                                    </Link>
                                </div>
                            ) : null}

                            {/* Who is posting, taken from the signed-in user's profile */}
                            {myProfile && (
                                <p className="text-sm text-slate-500">
                                    Posting as <span className="font-bold text-slate-800">{myProfile.name}</span>
                                    {myProfile.role_title && <> · {myProfile.role_title}</>}
                                    {myProfile.campus && <> · {myProfile.campus}</>}
                                </p>
                            )}

                            <div className="grid grid-cols-2 gap-4">
                                    <div className="col-span-2"></div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Post Type</label>
                                        <div className="flex flex-wrap gap-1 bg-slate-100 p-1 rounded-lg">
                                            {typesFor(side).map((t) => (
                                                <button key={t} type="button"
                                                    onClick={() => setFormData({ ...formData, post_type: t })}
                                                    className={`flex-1 px-2 py-2 text-xs font-bold rounded whitespace-nowrap transition-colors ${formData.post_type === t ? "bg-white shadow-sm text-slate-900" : "text-slate-500"}`}>
                                                    <span className="inline-flex items-center gap-1.5">
                                                        <span className={`w-1.5 h-1.5 rounded-full ${POST_TYPES[t].dot}`} />
                                                        {POST_TYPES[t].label}
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Primary Focus
                                        Area</label>
                                    <select required value={formData.focus_area}
                                            onChange={e => setFormData({...formData, focus_area: e.target.value})}
                                            className="w-full border border-slate-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
                                        {uniqueFocusAreas.map(f => <option key={f} value={f}>{f}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">Headline</label>
                                <input required value={formData.title}
                                       onChange={e => setFormData({...formData, title: e.target.value})}
                                        placeholder={side === "nyc"
                                            ? "e.g., Weekend civic hackathon in Brooklyn, all levels welcome"
                                            : formData.post_type === "Need" ? "e.g., Seeking UI Developer for Civic Tech Project" : "e.g., Offering Free Mapping Workshops for CUNY Orgs"}
                                       className="w-full border border-slate-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"/>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">Details & Context</label>
                                <textarea required value={formData.description}
                                          onChange={e => setFormData({...formData, description: e.target.value})}
                                          rows={4}
                                          placeholder="Describe exactly what you are looking for or providing..."
                                          className="w-full border border-slate-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-none"/>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Relevant Campus
                                        (Optional)</label>
                                    <input value={formData.campus}
                                           onChange={e => setFormData({...formData, campus: e.target.value})}
                                           placeholder="e.g., Hunter College"
                                           className="w-full border border-slate-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none"/>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">Keep Active
                                        For</label>
                                    <select value={formData.duration_days}
                                            onChange={e => setFormData({...formData, duration_days: e.target.value})}
                                            className="w-full border border-slate-300 rounded-lg p-2.5 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
                                        <option value="7">7 Days</option>
                                        <option value="14">14 Days</option>
                                        <option value="30">30 Days</option>
                                    </select>
                                </div>
                            </div>
                            

                            <div className="pt-4 border-t border-slate-100 flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsCreateOpen(false)}
                                    className="flex-1 py-3 bg-slate-100 text-slate-700 font-bold rounded-xl hover:bg-slate-200"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    // Now disabled if they aren't linked OR if currently submitting
                                    disabled={isSubmitting || !currentUserContactId}
                                    className={`flex-[2] py-3 text-white font-bold rounded-xl transition-all ${
                                        (isSubmitting || !currentUserContactId) ? "bg-slate-300 cursor-not-allowed" : "bg-blue-600 hover:bg-blue-700 shadow-md"
                                    }`}
                                >
                                    {isSubmitting ? "Posting..." : !currentUserContactId ? "Profile Link Required" : "Publish to Hub"}
                                </button>
                                </div>
                            </div>
                            {/* Live preview: updates as you type */}
                            {myProfile && (
                                <div>
                                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Preview</p>
                                    <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50">
                                        <div className="flex items-center gap-2 mb-2">
                                            <TypeTag type={formData.post_type as PostType} />
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2 py-0.5 rounded">{formData.focus_area}</span>
                                        </div>
                                        <h4 className="font-bold text-slate-900">{formData.title || "Your headline"}</h4>
                                        <p className="text-sm text-slate-600 mt-1 whitespace-pre-wrap line-clamp-3">{formData.description || "Your details will show here."}</p>
                                        <p className="text-xs text-slate-500 mt-3">{myProfile.name} · 📍 {formData.campus || myProfile.campus || "NYC"}</p>
                                    </div>
                                </div>
                            )}
                        </form>
                    </div>
                </div>
            )}

            {/* ==========================================
          INSPECT PROFILE MODAL (Reused!)
          ========================================== */}
            {inspectContact && (
                <BoardAuthorCard
                    contact={inspectContact}
                    onClose={() => setInspectContact(null)}
                    onSave={async (id) => {
                        try {
                            const supabase = createClient();
                            const { data: { user } } = await supabase.auth.getUser();

                            if (!user) return alert("You must be logged in to save contacts.");

                            const { data: existing } = await supabase
                                .from('saved_contacts')
                                .select('id')
                                .eq('contact_id', id)
                                .eq('user_id', user.id)
                                .maybeSingle();

                            if (existing) {
                                alert(`⭐ ${inspectContact.name} is already in your vault!`);
                                return;
                            }

                            const { error } = await supabase
                                .from('saved_contacts')
                                .insert([{ contact_id: id, user_id: user.id }]);

                            alert(`⭐ Saved ${inspectContact.name} to your vault!`);
                        } catch (e) {
                            console.error("Failed to save contact", e);
                        }
                    }}
                />
            )}

            {/* PREMIUM GATE MODAL */}
            {showLoginPrompt && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-4 animate-in fade-in duration-200">
                    <div className="relative overflow-hidden bg-slate-900 border border-slate-800 text-white rounded-3xl p-8 max-w-md w-full shadow-2xl animate-in zoom-in-95 duration-200">
                        {/* Background elements */}
                        <div className="absolute -top-24 -right-24 w-48 h-48 rounded-full bg-blue-500/10 blur-2xl pointer-events-none" />
                        <div className="absolute -bottom-24 -left-24 w-48 h-48 rounded-full bg-indigo-500/10 blur-2xl pointer-events-none" />

                        <div className="relative z-10 flex flex-col items-center text-center">
                            <div className="w-16 h-16 bg-blue-500/10 text-blue-400 rounded-full flex items-center justify-center text-3xl mb-4 border border-blue-500/20 shadow-inner">
                                🤝
                            </div>
                            <h2 className="text-2xl font-black tracking-tight mb-2 bg-gradient-to-r from-blue-200 to-indigo-200 bg-clip-text text-transparent">Connect & Collaborate</h2>
                            <p className="text-slate-300 text-sm mb-6 leading-relaxed">
                                Ready to join forces on civic projects? Log in or create a free account to inspect profiles, express interest in posts, and share your own opportunities with the network.
                            </p>
                            
                            <div className="flex flex-col gap-3 w-full">
                                <Link
                                    href="/login"
                                    className="inline-flex items-center justify-center bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-extrabold px-6 py-3 rounded-xl transition-all shadow-lg hover:shadow-blue-500/20 active:scale-95 w-full"
                                >
                                    Log In / Sign Up
                                </Link>
                                <button
                                    onClick={() => setShowLoginPrompt(false)}
                                    className="py-3 text-slate-400 hover:text-white text-sm font-semibold transition-colors"
                                >
                                    Close & Keep Browsing
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* TOUR BACKDROP */}
            {tourStep > 0 && (
                <div className="fixed inset-0 z-[90] bg-slate-900/60 pointer-events-none transition-opacity duration-300" />
            )}

            {/* WELCOME MODAL */}
            {tourStep === 0 && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-2xl p-8 max-w-md w-full shadow-2xl animate-in zoom-in-95 fade-in duration-200">
                        <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-2xl mb-4">🤝</div>
                        <h2 className="text-2xl font-bold text-slate-800 mb-3">Welcome to the Collab Hub!</h2>
                        <p className="text-slate-600 mb-6 leading-relaxed">
                            This is the space to find active project needs, offer your expertise, and build meaningful partnerships across the civic network.
                            <br/><br/>
                            Would you like a quick tour?
                        </p>
                        <div className="flex gap-3 justify-end">
                            <button onClick={endTour} className="px-4 py-2 text-sm font-semibold text-slate-500 hover:text-slate-800 transition-colors">Skip for now</button>
                            <button onClick={startTour} className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 shadow-sm transition-colors">Start Tour</button>
                        </div>
                    </div>
                </div>
            )}

            {/* RESTART TOUR BUTTON */}
            <button 
                onClick={() => setTourStep(0)} 
                className="fixed bottom-6 left-6 z-40 flex items-center justify-center w-12 h-12 bg-white border border-slate-200 text-slate-600 rounded-full shadow-lg hover:bg-blue-50 hover:text-blue-600 hover:scale-105 transition-all group" 
                title="Restart Tutorial"
            >
                <span className="text-xl">❓</span>
                <span className="absolute left-full ml-3 px-2 py-1 bg-slate-800 text-white text-xs rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible whitespace-nowrap transition-all pointer-events-none">Restart Tutorial</span>
            </button>

        </div>
    );
}