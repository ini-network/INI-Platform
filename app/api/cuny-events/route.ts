// Reads public CUNY college calendars and returns upcoming events as JSON.
import ical from "node-ical";
import { shortText } from "@/lib/shortText";

// Cache for an hour so we don't re-download every feed on each visit
export const revalidate = 3600;

type Source = {
  campus: string;
  kind: "coursedog" | "wordpress" | "ical";
  feedUrl: string;
  pageUrl: string; // used when an event has no link of its own
  isFeatured?: boolean;
};

// WordPress college sites share the same feed address
const wp = (campus: string, site: string, eventsPath = "/events/"): Source => ({
  campus,
  kind: "wordpress",
  feedUrl: `${site}/?post_type=tribe_events&ical=1&eventDisplay=list`,
  pageUrl: `${site}${eventsPath}`,
});

// No public feed yet: John Jay, Lehman, Kingsborough, Queensborough, GC, SPS, Macaulay, SLU
const SOURCES: Source[] = [
  { campus: "City Tech", kind: "coursedog", feedUrl: "https://citytech.event.cuny.edu/ical/upcoming.ics", pageUrl: "https://citytech.event.cuny.edu/upcoming", isFeatured: false },
  { campus: "LaGuardia", kind: "coursedog", feedUrl: "https://laguardia.event.cuny.edu/ical/featured.ics", pageUrl: "https://laguardia.event.cuny.edu/", isFeatured: true },
  { campus: "Hostos", kind: "coursedog", feedUrl: "https://hostos.event.cuny.edu/ical/featured.ics", pageUrl: "https://hostos.event.cuny.edu/", isFeatured: true },
  { campus: "Baruch", kind: "coursedog", feedUrl: "https://baruch.event.cuny.edu/ical/featured.ics", pageUrl: "https://baruch.event.cuny.edu/", isFeatured: true },
  { campus: "York", kind: "coursedog", feedUrl: "https://york.event.cuny.edu/ical/featured.ics", pageUrl: "https://york.event.cuny.edu/", isFeatured: true },
  { campus: "Queens College", kind: "coursedog", feedUrl: "https://qc.event.cuny.edu/ical/featured.ics", pageUrl: "https://qc.event.cuny.edu/", isFeatured: true },

  wp("BMCC", "https://www.bmcc.cuny.edu", "/events-calendar/"),
  wp("Hunter", "https://www.hunter.cuny.edu"),
  wp("Brooklyn College", "https://www.brooklyn.edu"),
  wp("Bronx CC", "https://www.bcc.cuny.edu"),
  wp("Medgar Evers", "https://www.mec.cuny.edu"),
  wp("Newmark J-School", "https://www.journalism.cuny.edu"),
  wp("CUNY Law", "https://www.law.cuny.edu"),
  wp("CUNY SPH", "https://sph.cuny.edu"),

  { campus: "CCNY", kind: "ical", feedUrl: "https://www.ccny.cuny.edu/calendar/events.ics", pageUrl: "https://www.ccny.cuny.edu/calendar" },
  { campus: "Staten Island", kind: "ical", feedUrl: "https://www.csi.cuny.edu/csievents.ics", pageUrl: "https://www.csi.cuny.edu/" },
  { campus: "Guttman", kind: "ical", feedUrl: "https://cg.guttman.cuny.edu/ical/guttman/ical_guttman.ics", pageUrl: "https://cg.guttman.cuny.edu/" },
];

// Coursedog categories mapped to the Civic Feed labels
const CATEGORY_TO_TYPE: Record<string, string> = {
  "Student Activity: Club Meeting": "Clubs",
  "Special Event": "Special events",
  "Performance": "Special events",
  "Conference": "Special events",
  "Lecture/Speaker": "Guest speakers",
  "Seminar/Training/Workshop": "Workshops",
  "Student Activity: General/Other": "Student activities",
  "Student Activity: Tabling": "Student activities",
  "General Tabling": "Student activities",
};

// Other feeds have no categories, so we guess from the title
function typeFromTitle(title: string): string {
  if (/workshop|training|bootcamp/i.test(title)) return "Workshops";
  if (/lecture|talk|speaker|panel|seminar/i.test(title)) return "Guest speakers";
  if (/club/i.test(title)) return "Clubs";
  return "Special events";
}

// Internal staff meetings we don't want to show
// Academic calendar items, closures and internal meetings are not events
const SKIP_TITLES = /\bP ?& ?B\b|Personnel & Budget|Virtual Counter|College Council|College Closed|^Deadline|^Last day|^First day of classes|^End of .* Term|Degree Conferral|Registration Period/i;
const SKIP_CATEGORIES = /Academic Calendar|Holidays|Administrative Meetings|Deadlines|Registrar/i;

type CunyEvent = {
  id: string;
  title: string;
  type: string;
  campus: string;
  url: string;
  startsAt: Date;
  description: string;
  location: string;
};

// Some feeds return fields as { val } instead of plain text
function text(value: unknown): string {
  if (value && typeof value === "object" && "val" in value) return String((value as { val: unknown }).val);
  return value ? String(value) : "";
}

// Coursedog iCal has no event links, but its XML version does
async function getEventLinks(feedUrl: string): Promise<Record<string, string>> {
  const xmlUrl = feedUrl.replace("/ical/", "/xml/").replace(".ics", "");
  const base = new URL(feedUrl).origin;
  const links: Record<string, string> = {};

  try {
    const xml = await fetch(xmlUrl).then((res) => res.text());
    for (const match of xml.matchAll(/events\/([A-Za-z0-9]+)\/([A-Za-z0-9]+)/g)) {
      links[match[2]] = `${base}/events/${match[1]}/${match[2]}`;
    }
  } catch {
    // Falls back to the college's events page
  }

  return links;
}

export async function GET() {
  const events: CunyEvent[] = [];
  const seen = new Set<string>();

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Download all feeds at once. One failing feed doesn't break the rest.
  const feeds = await Promise.all(
    SOURCES.map(async (src) => {
      try {
        const links = src.kind === "coursedog" ? await getEventLinks(src.feedUrl) : {};
        // Some college sites block requests that don't say who they are
        const res = await fetch(src.feedUrl, { headers: { "User-Agent": "INI Civic Feed (ini.network)" } });
        if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
        const data = ical.sync.parseICS(await res.text());
        return { src, links, data };
      } catch (err) {
        console.error(`Feed failed for ${src.campus}:`, err);
        return null;
      }
    })
  );

  for (const feed of feeds) {
    if (!feed) continue;
    const { src, links, data } = feed;

    for (const item of Object.values(data)) {
      if (item?.type !== "VEVENT") continue;

      const title = text(item.summary);
      if (!title || SKIP_TITLES.test(title)) continue;

      // Skip past events
      if (!item.start || new Date(item.start) < today) continue;
      // Skip items the college tagged as academic calendar or internal
      const categories = ([] as string[]).concat(item.categories ?? []).map(String);
      if (src.kind !== "coursedog" && categories.some((c) => SKIP_CATEGORIES.test(c))) continue;

      let type: string | undefined;
      if (src.kind === "coursedog") {
        const category = categories.find((c) => c in CATEGORY_TO_TYPE);
        type = src.isFeatured ? "Special events" : category && CATEGORY_TO_TYPE[category];
      } else {
        type = typeFromTitle(title);
      }
      if (!type) continue;

      // Skip duplicates (same title, same time)
      const key = `${title}|${item.start}`;
      if (seen.has(key)) continue;
      seen.add(key);

      events.push({
        id: item.uid,
        title,
        type,
        campus: src.campus,
        url: links[item.uid] ?? (text(item.url) || src.pageUrl),
        startsAt: item.start,
        description: shortText(text(item.description)),
        // Clean up room codes, feed prefixes and placeholders
        location: shortText(text(item.location), 80)
          .replace(/^[A-Z0-9]+ - /, "")
          .replace(/^Event (Address \d+|Location)\s*/i, "")
          .replace(/Sign in to download the location/i, ""),
      });
    }
  }

  // Soonest first
  events.sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());

  return Response.json(events);
}