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
import CivicFeedHeader from "@/components/CivicFeedHeader";
import {INTENTS, POST_TYPES, type PostType, TypeTag, typesFor} from "@/lib/postTypes";
import PostTypePicker from "@/components/PostTypePicker";
import ExampleDeck from "@/components/ExampleDeck";
import BoardCard from "@/components/BoardCard";
import PostModal from "@/components/PostModal";
import FeedItemModal from "@/components/FeedItemModal";
import { campusLogo } from "@/lib/campuses";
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

// The post open in the modal (null when none), and whether the Board's Filters panel is open
const [openPostId, setOpenPostId] = useState<string | null>(null);
const [filtersOpen, setFiltersOpen] = useState(false);
const openPost = allPosts.find((p) => p.id === openPostId);
const [postLimitMsg, setPostLimitMsg] = useState("");  // message shown inside the Create Post form
const [pickerReady, setPickerReady] = useState(false); // true once intent, type and focus are picked
const [startType, setStartType] = useState<PostType | undefined>();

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
        setFormData((prev) => ({ ...prev, post_type: INTENTS[s][0].types[0] }));
        syncUrl(s === "nyc" ? "nyc" : cunyView === "board" ? "board" : null);
    };
    // Main action color per side, so buttons match the header (indigo = CUNY, emerald = Metro-NYC)
    const SIDE_BUTTON = {
        cuny: "bg-indigo-600 hover:bg-indigo-700",
        nyc: "bg-emerald-600 hover:bg-emerald-700",
    };
    // Board text for each side. CUNY is about finding teammates, NYC is about sharing opportunities.
    const BOARD_COPY = {
        cuny: {
            title: "Working on something?",
            pitch: "Your next teammate is at another CUNY campus. Here's what a good post looks like.",
            button: "+ Create a post",
        },
        nyc: {
            title: "Know about an opportunity?",
            pitch: "Share a hackathon, internship, or volunteer spot with other New Yorkers. Here's what a good post looks like.",
            button: "+ Share an opportunity",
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
    // Whether the Feed's Filters panel is open
    const [feedFiltersOpen, setFeedFiltersOpen] = useState(false);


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
// How many feed filters are on, shown on the Filters button
const activeFeedFilters = (feedFilter !== "All" ? 1 : 0) + pickedCampuses.length + pickedTypes.length;
// The feed item open in the modal. openId is the same key the cards use: "Events-123" or "Research-456"
const openFeedItem = allItems.find((item) => `${item.source}-${item.id}` === openId);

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

    // One compact feed card for the grid. Clicking it opens the item in a modal and asks for the AI summary.
    const renderCard = (item: FeedItem) => {
        const key = `${item.source}-${item.id}`;
        const d = new Date(item.date);
        const logo = campusLogo(item.campus); // null when the campus has no sharp logo yet

        return (
            <button key={key}
                onClick={() => toggleCard(item, key)}
                className="text-left bg-white border border-slate-200 rounded-2xl p-4 flex flex-col gap-3 h-full hover:border-slate-300 hover:shadow-md transition-all">
                <div className="flex items-start gap-3">
                    {/* Events get a date tile, research gets the college initials */}
                    {item.source === "Events" ? (
                        <div className="w-12 shrink-0 text-center rounded-lg bg-blue-50 py-1">
                            <div className="text-[11px] text-blue-600">{d.toLocaleDateString("en-US", { month: "short" })}</div>
                            <div className="text-lg font-bold text-blue-900 leading-none">{d.getDate()}</div>
                        </div>
                    ) : (
                            logo ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={logo} alt="" className="h-12 w-12 shrink-0 rounded-xl border border-slate-100 bg-white object-contain p-1.5" />
                            ) : (
                                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden="true">
                                        <path d="M3 21h18" /><path d="M5 21V8l7-4 7 4v13" /><path d="M9 21v-6h6v6" />
                                    </svg>
                                </div>
                            )
                    )}
                    <div className="min-w-0">
                        <h3 className="font-semibold text-slate-900 leading-snug line-clamp-2">{item.title}</h3>
                        <p className="text-xs text-slate-500 mt-1 truncate">{item.detail}</p>
                    </div>
                </div>
                <div className="mt-auto pt-2 border-t border-slate-100 flex justify-between gap-3 text-xs text-slate-400">
                    <span className="flex min-w-0 items-center gap-1.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {logo && <img src={logo} alt="" className="h-4 w-4 shrink-0 rounded object-contain" />}
                        <span className="truncate">{item.campus}</span>
                    </span>
                    <span className="shrink-0">{item.source === "Events" ? "Event" : "Research"}</span>
                </div>
            </button>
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
    const [myProfile, setMyProfile] = useState<{ name: string; role_title: string | null; campus: string | null;email_contact: string | null} | null>(null);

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
                            .select('name, role_title, campus, email_contact')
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
            ),
            post_comments(count)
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

    // How many filters are on, shown on the Filters button
    const activeFilters = (typeFilter !== "All" ? 1 : 0) + pickedFocus.length;

    // Open "Create Post" 
    const openCreateWith = (focus: string) => {
        if (!isLoggedIn) { setShowLoginPrompt(true); return; }
        setFormData({ ...formData, focus_area: focus });
        setIsCreateOpen(true);
    };
    // Start a post from an example: Create Post opens with that type already picked
    const openFromExample = (type: PostType) => {
        if (!isLoggedIn) { setShowLoginPrompt(true); return; }
        setStartType(type);
        setFormData((prev) => ({ ...prev, post_type: type }));
        setIsCreateOpen(true);
    };

    // Any other way of opening Create Post starts from step 1
    useEffect(() => { if (!isCreateOpen) setStartType(undefined); }, [isCreateOpen]);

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
            setFormData({ ...formData, title: "", description: "" });

        } catch (error) {
            // The database blocks more than 5 posts per hour (migration 005)
            const message = (error as { message?: string })?.message ?? "";
            if (message.includes("rate_limit")) {
                setPostLimitMsg("You've posted a lot in the last hour. Try again in a little while.");
            } else {
                console.error("Failed to post:", error);
                alert("Failed to create post. Check console.");
            }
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
    // Opens an email to the post author. Logged-out users see the login prompt instead.
    const expressInterest = (post: CollaborationPost) => {
        if (!isLoggedIn) { setShowLoginPrompt(true); return; }
        if (!post.author.email_contact) {
            alert(`No email address is listed for ${post.author.name}.`);
            return;
        }
        const subject = encodeURIComponent(`Regarding your INI Network post: ${post.title}`);
        const body = encodeURIComponent(`Hi ${post.author.name},\n\nI saw your post "${post.title}" on the INI Collaboration Hub and I'm very interested in discussing it further.\n\nBest,\n${myProfile?.name ?? "[Your Name]"}`);
        window.location.href = `mailto:${post.author.email_contact}?subject=${subject}&body=${body}`;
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
            <div className="flex-1 overflow-y-auto">
                {/* Full-width header band, outside the max-w container so it goes edge to edge */}
                <CivicFeedHeader
                    side={side}
                    view={cunyView}
                    showViews={side === "nyc" || isCuny}
                    onSwitch={changeSide}
                    onView={changeCunyView}
                >
                    {/* Empty Board: the pitch and example posts live in the dark band, as one piece */}
                    {cunyView === "board" && (side === "nyc" || isCuny) && !isLoading && posts.length === 0 && (
                        <>
                            <div className="text-center">
                                <h3 className="text-2xl font-extrabold tracking-tight text-white">{BOARD_COPY[side].title}</h3>
                                <p className="mt-1 text-sm text-slate-400">{BOARD_COPY[side].pitch}</p>
                            </div>
                            <div className="mt-6">
                                <ExampleDeck key={side} side={side} onUse={openFromExample} />
                            </div>
                            {/* One main action, under the examples. Logged out users see the login prompt first. */}
                            <div className="mt-6 flex justify-center">
                                <button onClick={() => { if (!isLoggedIn) { setShowLoginPrompt(true); } else { setIsCreateOpen(true); } }}
                                    className={`rounded-xl bg-white px-6 py-3 text-sm font-bold text-slate-900 shadow-lg transition-colors hover:text-white ${side === "nyc" ? "hover:bg-emerald-600" : "hover:bg-indigo-600"}`}>
                                    {BOARD_COPY[side].button}
                                </button>
                            </div>
                        </>
                    )}
                </CivicFeedHeader>

                <div className="max-w-7xl mx-auto px-8 pb-8">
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
                            <div>
                                {/* FEED TOP ROW: search and one Filters button. Same shape as the Board's top row. */}
                                <div className="relative flex items-center gap-2 mb-6">
                                    <input
                                        value={search}
                                        onChange={(e) => { setSearch(e.target.value); setVisibleCount(20); }}
                                        placeholder="Search the feed"
                                        className="flex-1 max-w-sm border border-slate-200 rounded-xl px-4 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />

                                    <div className="relative">
                                        <button onClick={() => setFeedFiltersOpen(!feedFiltersOpen)}
                                            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-medium transition-colors ${activeFeedFilters > 0 ? "border-blue-300 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"}`}>
                                            Filters
                                            {activeFeedFilters > 0 && <span className="rounded-full bg-blue-600 text-white px-1.5 text-xs">{activeFeedFilters}</span>}
                                        </button>

                                        {feedFiltersOpen && (
                                            <div className="absolute left-0 mt-2 w-80 z-30 bg-white border border-slate-200 rounded-2xl shadow-xl p-4 text-sm">
                                                <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">College</p>
                                                <div className="space-y-1 mb-4 max-h-40 overflow-y-auto">
                                                    {Object.entries(campusCounts).sort((a, b) => b[1] - a[1]).map(([campus, count]) => (
                                                        <label key={campus} className="flex items-center justify-between gap-2 px-1 cursor-pointer">
                                                            <span className="flex items-center gap-2 text-slate-700">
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
                                                <div className="space-y-1 mb-4 max-h-40 overflow-y-auto">
                                                    {Object.entries(typeCounts).sort((a, b) => b[1] - a[1]).map(([type, count]) => (
                                                        <label key={type} className="flex items-center justify-between gap-2 px-1 cursor-pointer">
                                                            <span className="flex items-center gap-2 text-slate-700">
                                                                <input type="checkbox"
                                                                    checked={pickedTypes.includes(type)}
                                                                    onChange={() => togglePick(pickedTypes, setPickedTypes, type)} />
                                                                {type}
                                                            </span>
                                                            <span className="text-slate-400">{count}</span>
                                                        </label>
                                                    ))}
                                                </div>

                                                {/* Thin side-color bar so you know which board you're posting to */}
                                                <div className={`h-1 ${side === "nyc" ? "bg-emerald-600" : "bg-indigo-600"}`} />
                                                <div className="flex justify-between items-center p-6 border-b border-slate-100 bg-slate-50">
                                                    <div className="flex items-center gap-3">
                                                        <h2 className="text-xl font-bold text-slate-800">Create a Post</h2>
                                                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${side === "nyc" ? "bg-emerald-50 text-emerald-700" : "bg-indigo-50 text-indigo-700"}`}>
                                                            {side === "nyc" ? "Metro-NYC Civic Board" : "CUNY Collab Board"}
                                                        </span>
                                                    </div>
                                                    <button onClick={() => setIsCreateOpen(false)}
                                                        className="text-slate-400 hover:text-slate-700 font-bold">✕ Close
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Time sections by default, one plain grid when filtering or searching */}
                                {isFiltering ? (
                                    <>
                                        <p className="text-sm text-slate-500 mb-3">Showing {feedItems.length} of {allItems.length}</p>
                                        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                            {feedItems.slice(0, visibleCount).map(renderCard)}
                                        </div>
                                        {feedItems.length === 0 && (
                                            <p className="text-sm text-slate-500 py-8 text-center">Nothing matches these filters.</p>
                                        )}
                                        {visibleCount < feedItems.length && (
                                            <button onClick={() => setVisibleCount(visibleCount + 20)}
                                                className="mt-4 text-sm font-bold text-blue-600 hover:underline">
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
                                            <div key={section} className="mb-8">
                                                <h3 className="font-bold text-slate-800 mb-3">
                                                    {section} <span className="text-slate-400 font-normal">({items.length})</span>
                                                </h3>
                                                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                                    {(showAll ? items : items.slice(0, 6)).map(renderCard)}
                                                </div>
                                                {items.length > 6 && (
                                                    <button onClick={() => setOpenSection(showAll ? null : section)}
                                                        className="mt-3 text-sm font-bold text-blue-600 hover:underline">
                                                        {showAll ? "Show less" : `See all ${items.length}`}
                                                    </button>
                                                )}
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        )}
                    </div>

                    {/* BOARD: community posts (Need / Offer). The original hub, now in its own tab. */}
                    <div className={cunyView === "board" && (side === "nyc" || isCuny) ? "" : "hidden"}>
                        {/* BOARD TOP ROW: search, one Filters button and the post button. Same shape as the Feed's top row. */}
                        <div className={`relative flex items-center gap-2 mb-6 transition-all duration-300 ${tourStep === 1 ? "z-[100] bg-white p-3 rounded-2xl shadow-2xl ring-4 ring-blue-400/50" : ""}`}>
                            {(posts.length > 0 || tourStep === 1) && (
                                <>
                                    <input
                                        value={boardSearch}
                                        onChange={(e) => setBoardSearch(e.target.value)}
                                        placeholder="Search the board"
                                        className="flex-1 max-w-sm border border-slate-200 rounded-xl px-4 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />

                                        {/* One Filters button: type and focus area live in a small panel */}
                                        <div className="relative">
                                            <button onClick={() => setFiltersOpen(!filtersOpen)}
                                                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-medium transition-colors ${activeFilters > 0 ? "border-blue-300 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"}`}>
                                                Filters
                                                {activeFilters > 0 && <span className="rounded-full bg-blue-600 text-white px-1.5 text-xs">{activeFilters}</span>}
                                            </button>

                                            {filtersOpen && (
                                                <div className="absolute left-0 mt-2 w-72 z-30 bg-white border border-slate-200 rounded-2xl shadow-xl p-4 text-sm">
                                                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Type</p>
                                                    <div className="space-y-0.5 mb-4">
                                                        {(["All", ...typesFor(side)] as ("All" | PostType)[]).map((t) => (
                                                            <button key={t}
                                                                onClick={() => setTypeFilter(t)}
                                                                className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg transition-colors ${typeFilter === t ? "bg-slate-100 text-slate-900 font-bold" : "text-slate-600 hover:bg-slate-50"}`}>
                                                                <span className="flex items-center gap-2">
                                                                    {t !== "All" && <span className={`w-1.5 h-1.5 rounded-full ${POST_TYPES[t].dot}`} />}
                                                                    {t === "All" ? "All types" : POST_TYPES[t].chip}
                                                                </span>
                                                                <span className="text-slate-400">{t === "All" ? posts.length : postTypeCounts[t] ?? 0}</span>
                                                            </button>
                                                        ))}
                                                    </div>

                                                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Focus area</p>
                                                    <div className="space-y-1 mb-4 max-h-52 overflow-y-auto">
                                                        {uniqueFocusAreas.map((focus) => (
                                                            <label key={focus} className="flex items-center justify-between gap-2 px-2 cursor-pointer">
                                                                <span className="flex items-center gap-2 text-slate-700">
                                                                    <input type="checkbox"
                                                                        checked={pickedFocus.includes(focus)}
                                                                        onChange={() => togglePick(pickedFocus, setPickedFocus, focus)} />
                                                                    {focus}
                                                                </span>
                                                                <span className="text-slate-400">{focusCounts[focus] ?? 0}</span>
                                                            </label>
                                                        ))}
                                                    </div>

                                                    <div className="flex justify-between items-center pt-3 border-t border-slate-100">
                                                        <button onClick={() => { setPickedFocus([]); setTypeFilter("All"); }}
                                                            className="text-slate-500 hover:text-slate-800">
                                                            Clear
                                                        </button>
                                                        <button onClick={() => setFiltersOpen(false)}
                                                            className="bg-slate-900 text-white font-bold px-4 py-1.5 rounded-lg hover:bg-slate-800">
                                                            Done
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </>
                                )}

                            {/* Hidden on an empty Board, which has its own button in the header */}
                            {(posts.length > 0 || tourStep === 3) && (
                                <button
                                    onClick={() => { if (!isLoggedIn) { setShowLoginPrompt(true); } else { setIsCreateOpen(true); } }}
                                    className={`ml-auto ${SIDE_BUTTON[side]} text-white text-sm font-bold px-4 py-2 rounded-xl shadow-sm transition-all ${tourStep === 3 ? "relative z-[100] ring-4 ring-blue-400/50" : ""}`}>
                                    + Create Post
                                </button>
                                )}

                                {tourStep === 1 && (
                                    <div className="absolute top-full left-0 mt-4 bg-white rounded-xl shadow-xl p-5 w-80 z-[101] animate-in fade-in slide-in-from-top-4 border border-blue-100">
                                        <h3 className="font-bold text-blue-900 mb-2">1. Filter Opportunities</h3>
                                        <p className="text-sm text-slate-600 mb-4">Search, or open Filters to pick a type and the focus areas you care about.</p>
                                        <div className="flex justify-between items-center">
                                            <span className="text-xs font-semibold text-slate-400">Step 1 of 3</span>
                                            <div className="flex gap-2">
                                                <button onClick={endTour} className="text-xs font-medium text-slate-500 hover:text-slate-700 px-2">Skip</button>
                                                <button onClick={() => setTourStep(2)} className="text-xs font-medium text-white bg-blue-600 px-3 py-1.5 rounded hover:bg-blue-700">Next</button>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {tourStep === 3 && (
                                    <div className="absolute top-full right-0 mt-4 bg-white rounded-xl shadow-xl p-5 w-80 z-[101] animate-in fade-in slide-in-from-top-4 border border-blue-100 text-left">
                                        <h3 className="font-bold text-blue-900 mb-2">3. Share With The Network</h3>
                                        <p className="text-sm text-slate-600 mb-4">Have an opportunity or need help? Click "Create Post" to share it. Posts expire after the time you choose.</p>
                                        <div className="flex justify-between items-center">
                                            <span className="text-xs font-semibold text-slate-400">Step 3 of 3</span>
                                            <button onClick={endTour} className="text-xs font-medium text-white bg-blue-600 px-3 py-1.5 rounded hover:bg-blue-700">Finish Tour</button>
                                        </div>
                                    </div>
                                )}
                            </div>
                            <div>
                    

                    {/* THE FEED */}
                    <div className={`relative transition-all duration-300 ${tourStep === 2 ? 'z-[100] bg-white p-4 rounded-2xl shadow-2xl ring-4 ring-blue-400/50 -mx-4' : ''}`}>
                    {isLoading ? (
                        <div className="flex justify-center p-12">
                            <div className="animate-pulse text-slate-400 font-bold">Loading Opportunities...</div>
                        </div>
                            ) : displayedPosts.length === 0 ? (
                                posts.length === 0 ? (
                                            /* Board is empty: shown inside CivicFeedHeader instead */
                                            null
                                ) : (
        /* There are posts, but none match the filters */
        <div className="text-center p-12 bg-white rounded-3xl border border-slate-200 shadow-sm">
            <p className="text-slate-500">No posts match these filters.</p>
        </div>
    )
) : (
                                                <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                                                    {displayedPosts.map((post) => (
                                                        <BoardCard key={post.id} post={post} onOpen={() => setOpenPostId(post.id)} />
                                                    ))}
                                                </div>
                    )} 
                                {tourStep === 2 && (
                                    <div className="absolute top-0 right-0 -mt-4 bg-white rounded-xl shadow-xl p-5 w-80 z-[101] animate-in fade-in slide-in-from-right-4 border border-blue-100">
                                        <h3 className="font-bold text-blue-900 mb-2">2. Browse & Connect</h3>
                                        <p className="text-sm text-slate-600 mb-4">Click a post to see the details, comment, or express interest.</p>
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

                                {/* Steps 1 and 2: intent, then type */}
                                <PostTypePicker
                                    key={side}
                                    side={side}
                                    type={formData.post_type as PostType}
                                    focus={formData.focus_area}
                                    focusAreas={uniqueFocusAreas}
                                    initialType={startType}
                                    onTypeChange={(t) => setFormData((prev) => ({ ...prev, post_type: t }))}
                                    onFocusChange={(f) => setFormData((prev) => ({ ...prev, focus_area: f }))}
                                    onReady={setPickerReady}
                                />
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">Headline</label>
                                <input required value={formData.title}
                                       onChange={e => setFormData({...formData, title: e.target.value})}
                                        placeholder={`e.g., ${POST_TYPES[formData.post_type as PostType].example}`}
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
                                {/* Contact: the email "Express interest" uses, read from the profile */}
                                {myProfile && (
                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">How people reach you</label>
                                        {myProfile.email_contact ? (
                                            <div className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2.5">
                                                <div className="flex-1 min-w-0">
                                                    <a href={`mailto:${myProfile.email_contact}`} className="block truncate text-sm font-medium text-slate-800 hover:underline">
                                                        {myProfile.email_contact}
                                                    </a>
                                                    <p className="text-xs text-slate-500">From your profile. &quot;Express interest&quot; opens an email to this address.</p>
                                                </div>
                                                <Link href="/profile" className="text-xs text-slate-500 underline hover:text-slate-800">Edit profile</Link>
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5">
                                                <p className="flex-1 text-sm text-amber-800">No contact email on your profile, so people can&#39;t reach you yet.</p>
                                                <Link href="/profile" className="text-xs font-bold text-amber-800 underline">Add email</Link>
                                            </div>
                                        )}
                                    </div>
                                )}
                                {/* Shown when the database rate limit blocks a new post */}
                                {postLimitMsg && (
                                    <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                                        {postLimitMsg}
                                    </div>
                                )}
                            

                            <div className="pt-4 border-t border-slate-100 flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => { setIsCreateOpen(false); setPostLimitMsg(""); }}
                                    className="flex-1 py-3 bg-slate-100 text-slate-700 font-bold rounded-xl hover:bg-slate-200"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    // Now disabled if they aren't linked OR if currently submitting
                                        disabled={isSubmitting || !currentUserContactId || !pickerReady}
                                        className={`flex-[2] py-3 text-white font-bold rounded-xl transition-all ${(isSubmitting || !currentUserContactId || !pickerReady) ? "bg-slate-300 cursor-not-allowed" : `${SIDE_BUTTON[side]} shadow-md`
                                            }`}
                                    >
                                        {isSubmitting ? "Posting..." : !currentUserContactId ? "Profile Link Required" : !pickerReady ? "Answer the steps above" : "Publish to Civic Board"}
                                </button>
                                </div>
                            </div>
                                                        {/* Live preview: the same card the Board shows, updating as you type */}
                                                        {/* Live preview: the same card the Board shows, updating as you type */}
                            {myProfile && (
                                <div>
                                    <p className="mb-2 flex justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
                                        Preview <span className="font-medium normal-case tracking-normal">How it shows on the Board</span>
                                    </p>
                                    <div className="min-h-[330px]">
                                        <BoardCard
                                            post={{
                                                post_type: formData.post_type as PostType,
                                                title: formData.title || "Your headline",
                                                description: formData.description || "Your details will show here.",
                                                focus_area: formData.focus_area,
                                                campus: formData.campus || myProfile.campus,
                                                side,
                                            }}
                                            footer={
                                                <>
                                                    <span className="truncate">Posted by <b className="font-bold text-slate-900">{myProfile.name}</b></span>
                                                    <span className="shrink-0">{formData.duration_days} days</span>
                                                </>
                                            }
                                        />
                                    </div>
                                </div>
                            )}
                        </form>
                    </div>
                </div>
            )}
            {/* FULL POST MODAL: opens from a card in the grid */}
            {openPost && (
                <PostModal
                    post={openPost}
                    canDelete={currentUserContactId === openPost.author_id}
                    myContactId={currentUserContactId}
                    onClose={() => setOpenPostId(null)}
                    onOpenAuthor={() => openAuthorProfile(openPost)}
                    onExpressInterest={() => expressInterest(openPost)}
                    onDelete={() => handleDeletePost(openPost.id)}
                />
            )}

            {/* FEED ITEM MODAL: opens from a card in the CUNY feed */}
            {openFeedItem && openId && (
                <FeedItemModal
                    item={openFeedItem}
                    insight={insights[openId]}
                    onClose={() => setOpenId(null)}
                />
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