"use client";
import { useEffect, useState } from "react";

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
const PAY_SUFFIX: Record<string, string> = { Annual: "/yr", Hourly: "/hr", Daily: "/day" };

// "2026-12-28" -> a Date at local midnight, so the day doesn't shift with time zones
function parseDay(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

// "$19.14 to $24.08/hr", "$62,868 to $97,593/yr", or "" when there's no salary
function formatPay(job: NycJob) {
  if (!job.salaryFrom) return "";
  const decimals = job.salaryFrequency === "Hourly" ? 2 : 0;
  const money = (n: number) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  const range = job.salaryTo && job.salaryTo !== job.salaryFrom
    ? `${money(job.salaryFrom)} to ${money(job.salaryTo)}`
    : money(job.salaryFrom);
  return range + (PAY_SUFFIX[job.salaryFrequency] ?? "");
}

// Full view of a job, same style as the Board and CUNY feed modals.
// Closes with the ✕, the Escape key, or a click outside.
function JobModal({ job, onClose }: { job: NycJob; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const due = job.deadline
    ? parseDay(job.deadline).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })
    : null;
  const pay = formatPay(job);

  return (
    <div onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div onClick={(e) => e.stopPropagation()}
        className="bg-white w-full max-w-xl max-h-[85vh] overflow-y-auto rounded-3xl shadow-2xl animate-in zoom-in-95 duration-200">

        <div className="sticky top-0 bg-white/95 backdrop-blur flex items-center gap-2 px-6 py-4 border-b border-slate-100">
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">
            {job.level === "Student" ? "Student" : "Entry-level"}
          </span>
          <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
            {job.partTime ? "Part-time" : "Full-time"}
          </span>
          <button onClick={onClose} aria-label="Close"
            className="ml-auto w-8 h-8 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors">
            ✕
          </button>
        </div>

        <div className="px-6 py-5">
          <h2 className="text-2xl font-bold text-slate-900 leading-tight">{job.title}</h2>
          <p className="text-sm text-slate-500 mt-2">{[job.agency, pay].filter(Boolean).join(" · ")}</p>
          {job.location && <p className="text-sm font-medium text-slate-700 mt-1">📍 {job.location}</p>}
          <p className="text-sm font-medium text-emerald-700 mt-1">{due ? `Apply by ${due}` : "Open until filled"}</p>

          {job.description && <p className="text-slate-600 leading-relaxed whitespace-pre-wrap mt-5">{job.description}</p>}

          <a href={job.applyUrl} target="_blank" rel="noopener noreferrer"
            className="inline-block mt-6 bg-slate-900 hover:bg-slate-800 text-white font-bold px-6 py-2.5 rounded-xl text-sm transition-colors">
            Apply on NYC Jobs ↗
          </a>
          {/* The city's site has no direct link per job, so tell people what to search for */}
          <p className="text-xs text-slate-400 mt-2">Search for Job ID {job.id} on the site.</p>
        </div>
      </div>
    </div>
  );
}

// NYC side of the hub: city jobs and internships, same layout as the CUNY feed and the Board
export default function NycFeed() {
  const [jobs, setJobs] = useState<NycJob[] | null>(null); // null = still loading
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState<"All" | "Student" | "Entry-Level">("All");
  const [partTimeOnly, setPartTimeOnly] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [openSection, setOpenSection] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(20);
  const [filtersOpen, setFiltersOpen] = useState(false);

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
  // How many filters are on, shown on the Filters button
  const activeFilters = (level !== "All" ? 1 : 0) + (partTimeOnly ? 1 : 0);

  // Closes in the next 7 days
  const closingSoon = (j: NycJob) =>
    j.deadline !== null && parseDay(j.deadline).getTime() - today.getTime() <= 7 * DAY;

  const sections = [
    {
      name: "Closing this week",
      items: filtered.filter(closingSoon).sort((a, b) => (a.deadline ?? "").localeCompare(b.deadline ?? "")),
    },
    { name: "Internships and student jobs", items: filtered.filter((j) => !closingSoon(j) && j.level === "Student") },
    { name: "Entry-level jobs", items: filtered.filter((j) => !closingSoon(j) && j.level === "Entry-Level") },
  ];

  const countFor = (l: string) => jobs.filter((j) => l === "All" || j.level === l).length;
  const openJob = jobs.find((j) => j.id === openId);

  // One compact job card for the grid. Clicking it opens the job in a modal.
  const renderCard = (job: NycJob) => {
    const due = job.deadline ? parseDay(job.deadline) : null;
    const pay = formatPay(job);

    return (
      <button key={job.id}
        onClick={() => setOpenId(job.id)}
        className="text-left bg-white border border-slate-200 rounded-2xl p-4 flex flex-col gap-3 h-full hover:border-slate-300 hover:shadow-md transition-all">
        <div className="flex items-start gap-3">
          {/* When to apply by. Jobs without a deadline say "Open". */}
          <div className="w-12 shrink-0 text-center rounded-lg bg-emerald-50 py-1">
            {due ? (
              <>
                <div className="text-[10px] text-emerald-700">Apply by</div>
                <div className="text-sm font-bold text-emerald-900 leading-tight">
                  {due.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                </div>
              </>
            ) : (
              <div className="text-[11px] font-bold text-emerald-700 py-1.5">Open</div>
            )}
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold text-slate-900 leading-snug line-clamp-2">{job.title}</h3>
            <p className="text-xs text-slate-500 mt-1 truncate">{[job.agency, pay].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <div className="mt-auto pt-2 border-t border-slate-100 flex justify-between gap-3 text-xs text-slate-400">
          <span>{job.level === "Student" ? "Student" : "Entry-level"}</span>
          <span>{job.partTime ? "Part-time" : "Full-time"}</span>
        </div>
      </button>
    );
  };

  return (
    <div>
      {/* TOP ROW: search and one Filters button. Same shape as the CUNY feed and the Board. */}
      <div className="relative flex items-center gap-2 mb-6">
        <input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setVisibleCount(20); }}
          placeholder="Search jobs and internships"
          className="flex-1 max-w-sm border border-slate-200 rounded-xl px-4 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        />

        <div className="relative">
          <button onClick={() => setFiltersOpen(!filtersOpen)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-medium transition-colors ${activeFilters > 0 ? "border-blue-300 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"}`}>
            Filters
            {activeFilters > 0 && <span className="rounded-full bg-blue-600 text-white px-1.5 text-xs">{activeFilters}</span>}
          </button>

          {filtersOpen && (
            <div className="absolute left-0 mt-2 w-72 z-30 bg-white border border-slate-200 rounded-2xl shadow-xl p-4 text-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Level</p>
              <div className="space-y-0.5 mb-4">
                {(["All", "Student", "Entry-Level"] as const).map((l) => (
                  <button key={l}
                    onClick={() => { setLevel(l); setVisibleCount(20); }}
                    className={`w-full flex items-center justify-between px-2 py-1.5 rounded-lg transition-colors ${level === l ? "bg-slate-100 text-slate-900 font-bold" : "text-slate-600 hover:bg-slate-50"}`}>
                    <span>{l === "All" ? "All levels" : l === "Entry-Level" ? "Entry-level" : l}</span>
                    <span className="text-slate-400">{countFor(l)}</span>
                  </button>
                ))}
              </div>

              <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Schedule</p>
              <label className="flex items-center gap-2 px-2 mb-4 cursor-pointer text-slate-700">
                <input type="checkbox" checked={partTimeOnly}
                  onChange={() => { setPartTimeOnly(!partTimeOnly); setVisibleCount(20); }} />
                Part-time only
              </label>

              <div className="flex justify-between items-center pt-3 border-t border-slate-100">
                <button onClick={() => { setLevel("All"); setPartTimeOnly(false); setVisibleCount(20); }}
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
      </div>

      {/* Sections by default, one plain grid when filtering or searching */}
      {isFiltering ? (
        <>
          <p className="text-sm text-slate-500 mb-3">Showing {filtered.length} of {jobs.length}</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.slice(0, visibleCount).map(renderCard)}
          </div>
          {filtered.length === 0 && (
            <p className="text-sm text-slate-500 py-8 text-center">Nothing matches these filters.</p>
          )}
          {visibleCount < filtered.length && (
            <button onClick={() => setVisibleCount(visibleCount + 20)}
              className="mt-4 text-sm font-bold text-blue-600 hover:underline">
              Show more
            </button>
          )}
        </>
      ) : (
        sections.map(({ name, items }) => {
          if (items.length === 0) return null; // skip empty sections
          const showAll = openSection === name;
          return (
            <div key={name} className="mb-8">
              <h3 className="font-bold text-slate-800 mb-3">
                {name} <span className="text-slate-400 font-normal">({items.length})</span>
              </h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {(showAll ? items : items.slice(0, 6)).map(renderCard)}
              </div>
              {items.length > 6 && (
                <button onClick={() => setOpenSection(showAll ? null : name)}
                  className="mt-3 text-sm font-bold text-blue-600 hover:underline">
                  {showAll ? "Show less" : `See all ${items.length}`}
                </button>
              )}
            </div>
          );
        })
      )}

      <p className="text-xs text-slate-400 mt-2">City of New York job postings, from NYC Open Data.</p>

      {openJob && <JobModal job={openJob} onClose={() => setOpenId(null)} />}
    </div>
  );
}