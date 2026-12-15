"use client";
import {useEffect, useState} from "react";

// One opportunity from /api/nyc-jobs (City of New York jobs for students and people starting out)
interface NycJob {
    id: string;
    title: string;
    agency: string;
    level: string; // "Student" or "Entry-Level"
    salaryFrom: number | null;
    salaryTo: number | null;
    salaryFrequency: string;
    partTime: boolean;
    location: string;
    postedAt: string;
    deadline: string | null; // "2026-12-28"
    description: string;
    applyUrl: string;
}

const DAY = 24 * 60 * 60 * 1000;
const PAY_SUFFIX: Record<string, string> = {Annual: "/yr", Hourly: "/hr", Daily: "/day"};

// "2026-12-28" -> a Date at local midnight, so the day doesn't shift with time zones
function parseDay(iso: string) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d);
}

// "$19.14 to $24.08/hr", "$62,868 to $97,593/yr", or "" when there's no salary
function formatPay(job: NycJob) {
    if (!job.salaryFrom) return "";
    const decimals = job.salaryFrequency === "Hourly" ? 2 : 0;
    const money = (n: number) => "$" + n.toLocaleString("en-US", {minimumFractionDigits: decimals, maximumFractionDigits: decimals});
    const range = job.salaryTo && job.salaryTo !== job.salaryFrom
        ? `${money(job.salaryFrom)} to ${money(job.salaryTo)}`
        : money(job.salaryFrom);
    return range + (PAY_SUFFIX[job.salaryFrequency] ?? "");
}

// NYC side of the hub: city jobs and internships, same layout as the CUNY feed
export default function NycFeed() {
    const [jobs, setJobs] = useState<NycJob[] | null>(null); // null = still loading
    const [search, setSearch] = useState("");
    const [level, setLevel] = useState<"All" | "Student" | "Entry-Level">("All");
    const [partTimeOnly, setPartTimeOnly] = useState(false);
    const [openId, setOpenId] = useState<string | null>(null);
    const [openSection, setOpenSection] = useState<string | null>(null);
    const [visibleCount, setVisibleCount] = useState(20);

    useEffect(() => {
        fetch("/api/nyc-jobs")
            .then((res) => res.json())
            .then((data) => setJobs(data))
            .catch(() => setJobs([])); // if the feed fails, show the empty message instead of breaking
    }, []);

    if (jobs === null) {
        return <p className="text-center text-slate-400 font-bold p-12 animate-pulse">Loading opportunities...</p>;
    }
    if (jobs.length === 0) {
        return (
            <div className="text-center p-12 bg-white rounded-3xl border border-slate-200 shadow-sm">
                <p className="text-slate-500">No open opportunities right now. Check back soon.</p>
            </div>
        );
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const query = search.trim().toLowerCase();

    // What's actually shown: a job has to pass every filter
    const filtered = jobs
        .filter((j) => level === "All" || j.level === level)
        .filter((j) => !partTimeOnly || j.partTime)
        .filter((j) => query === "" || `${j.title} ${j.agency} ${j.description}`.toLowerCase().includes(query));

    const isFiltering = level !== "All" || partTimeOnly || query !== "";

    // Closes in the next 7 days
    const closingSoon = (j: NycJob) =>
        j.deadline !== null && parseDay(j.deadline).getTime() - today.getTime() <= 7 * DAY;

    const sections = [
        {
            name: "Closing this week",
            items: filtered.filter(closingSoon).sort((a, b) => (a.deadline ?? "").localeCompare(b.deadline ?? "")),
        },
        {name: "Internships and student jobs", items: filtered.filter((j) => !closingSoon(j) && j.level === "Student")},
        {name: "Entry-level jobs", items: filtered.filter((j) => !closingSoon(j) && j.level === "Entry-Level")},
    ];

    const countFor = (l: string) => jobs.filter((j) => l === "All" || j.level === l).length;

    const renderCard = (job: NycJob) => {
        const isOpen = openId === job.id;
        const due = job.deadline ? parseDay(job.deadline) : null;
        const pay = formatPay(job);

        return (
            <div key={job.id}
                 onClick={() => setOpenId(isOpen ? null : job.id)}
                 className="bg-white border border-slate-200 rounded-xl p-3 cursor-pointer hover:border-slate-300 transition-colors">
                <div className="flex items-center gap-3">
                    {/* When to apply by. Jobs without a deadline say "Open". */}
                    <div className="w-12 shrink-0 text-center rounded-lg bg-emerald-50 py-1">
                        {due ? (
                            <>
                                <div className="text-[10px] text-emerald-700">Apply by</div>
                                <div className="text-sm font-bold text-emerald-900 leading-tight">
                                    {due.toLocaleDateString("en-US", {month: "short", day: "numeric"})}
                                </div>
                            </>
                        ) : (
                            <div className="text-[11px] font-bold text-emerald-700 py-1.5">Open</div>
                        )}
                    </div>

                    <div className="flex-1 min-w-0">
                        <div className={`font-semibold text-slate-800 ${isOpen ? "" : "truncate"}`}>{job.title}</div>
                        <div className="text-sm text-slate-500 truncate">{[job.agency, pay].filter(Boolean).join(" · ")}</div>
                    </div>

                    <span className="shrink-0 text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                        {job.level === "Student" ? "Student" : "Entry-level"}
                    </span>
                    <span className="shrink-0 text-slate-400 text-xs">{isOpen ? "▲" : "▼"}</span>
                </div>

                {/* Details only show after a tap */}
                {isOpen && (
                    <div className="mt-3 pt-3 border-t border-slate-100 pl-[60px]">
                        {job.location && <p className="text-sm font-medium text-slate-700 mb-1">📍 {job.location}</p>}
                        <p className="text-sm text-slate-500 mb-2">{job.partTime ? "Part-time" : "Full-time"} · Job ID {job.id}</p>
                        {job.description && <p className="text-sm text-slate-600 mb-3">{job.description}</p>}
                        <a href={job.applyUrl} target="_blank" rel="noopener noreferrer"
                           onClick={(e) => e.stopPropagation()}
                           className="inline-block text-sm font-bold text-blue-600 hover:underline">
                            Apply on NYC Jobs ↗
                        </a>
                        {/* The city's site has no direct link per job, so tell people what to search for */}
                        <p className="text-xs text-slate-400 mt-1">Search for Job ID {job.id} on the site.</p>
                    </div>
                )}
            </div>
        );
    };

    return (
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm mb-8 grid md:grid-cols-[220px_1fr] gap-6">

            {/* On phones this sits on top of the list */}
            <aside className="text-sm">
                <input
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setVisibleCount(20); }}
                    placeholder="Search"
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 mb-4 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />

                <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Level</p>
                <div className="space-y-1 mb-5">
                    {(["All", "Student", "Entry-Level"] as const).map((l) => (
                        <button key={l}
                                onClick={() => { setLevel(l); setVisibleCount(20); }}
                                className={`w-full flex items-center justify-between px-2 py-1 rounded-lg transition-colors ${level === l ? "bg-slate-800 text-white font-bold" : "text-slate-700 hover:bg-slate-100"}`}>
                            <span>{l === "Entry-Level" ? "Entry-level" : l}</span>
                            <span className={level === l ? "text-slate-300" : "text-slate-400"}>{countFor(l)}</span>
                        </button>
                    ))}
                </div>

                <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Schedule</p>
                <label className="flex items-center gap-2 px-2 mb-5 cursor-pointer">
                    <input type="checkbox" checked={partTimeOnly}
                           onChange={() => { setPartTimeOnly(!partTimeOnly); setVisibleCount(20); }}/>
                    Part-time only
                </label>

                {/* Only shows up when something is filtered */}
                {isFiltering && (
                    <button onClick={() => { setSearch(""); setLevel("All"); setPartTimeOnly(false); setVisibleCount(20); }}
                            className="px-2 text-blue-600 font-bold hover:underline">
                        Clear filters
                    </button>
                )}

                <p className="px-2 text-xs text-slate-400 mt-6">City of New York job postings, from NYC Open Data.</p>
            </aside>

            {/* RIGHT: sections by default, one plain list when filtering */}
            <div className="min-w-0">
                {isFiltering ? (
                    <>
                        <p className="text-sm text-slate-500 mb-3">Showing {filtered.length} of {jobs.length}</p>
                        <div className="space-y-2">
                            {filtered.slice(0, visibleCount).map(renderCard)}
                            {filtered.length === 0 && (
                                <p className="text-sm text-slate-500 py-8 text-center">Nothing matches these filters.</p>
                            )}
                        </div>
                        {visibleCount < filtered.length && (
                            <button onClick={() => setVisibleCount(visibleCount + 20)}
                                    className="mt-3 text-sm font-bold text-blue-600 hover:underline">
                                Show more
                            </button>
                        )}
                    </>
                ) : (
                    sections.map(({name, items}) => {
                        if (items.length === 0) return null; // skip empty sections
                        const showAll = openSection === name;
                        return (
                            <div key={name} className="mb-6">
                                <h3 className="font-bold text-slate-800 mb-2">
                                    {name} <span className="text-slate-400 font-normal">({items.length})</span>
                                </h3>
                                <div className="space-y-2">
                                    {(showAll ? items : items.slice(0, 3)).map(renderCard)}
                                </div>
                                {items.length > 3 && (
                                    <button onClick={() => setOpenSection(showAll ? null : name)}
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
    );
}