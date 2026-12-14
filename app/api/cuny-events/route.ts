// Reads public CUNY college calendars (Coursedog iCal feeds) and returns upcoming events as JSON.
// Read only: nothing is saved to the database.
import ical from "node-ical";
import { shortText } from "@/lib/shortText";

// Cache this route for an hour so we don't re-download every college feed on each visit
export const revalidate = 3600;

// Colleges we pull from. Featured feeds are already curated, so we keep every event.
// feedUrl and pageUrl: copy them from scripts/import-feeds.mts in ini-livefeed.
const SOURCES = [
  {
    campus: "City Tech",
    feedUrl: "https://citytech.event.cuny.edu/ical/upcoming.ics",
    pageUrl: "https://citytech.event.cuny.edu/upcoming",
    isFeatured: false, // City Tech: all upcoming events, filtered by category
  },
  {
    campus: "LaGuardia",
    feedUrl: "https://laguardia.event.cuny.edu/ical/featured.ics",
    pageUrl: "https://laguardia.event.cuny.edu/",
    isFeatured: true, // LaGuardia: only events the college chose to feature
  },
  {
    campus: "Hostos",
    feedUrl: "https://hostos.event.cuny.edu/ical/featured.ics",
    pageUrl: "https://hostos.event.cuny.edu/",
    isFeatured: true, // Hostos: only events the college chose to feature
  },
    {
    campus: "Baruch",
    feedUrl: "https://baruch.event.cuny.edu/ical/featured.ics",
    pageUrl: "https://baruch.event.cuny.edu/",
    isFeatured: true,
  },
  {
    campus: "York",
    feedUrl: "https://york.event.cuny.edu/ical/featured.ics",
    pageUrl: "https://york.event.cuny.edu/",
    isFeatured: true,
  },
  {
    campus: "Queens College",
    feedUrl: "https://qc.event.cuny.edu/ical/featured.ics",
    pageUrl: "https://qc.event.cuny.edu/",
    isFeatured: true,
  },
];

// Coursedog categories mapped to the labels from the Civic Feed slide.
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

// The iCal feed has no link per event, but the XML version of the same feed does
// (".../events/<groupId>/<uid>"). We read it once per college and map each uid to its link.
async function getEventLinks(feedUrl: string): Promise<Record<string, string>> {
  const xmlUrl = feedUrl.replace("/ical/", "/xml/").replace(".ics", "");
  const base = new URL(feedUrl).origin; // e.g. https://citytech.event.cuny.edu
  const links: Record<string, string> = {};

    try {
    const xml = await fetch(xmlUrl).then((res) => res.text());
    for (const match of xml.matchAll(/events\/([A-Za-z0-9]+)\/([A-Za-z0-9]+)/g)) {
      links[match[2]] = `${base}/events/${match[1]}/${match[2]}`;
    }
  } catch {
    // If the XML fails we fall back to the college's events page
  }

  return links;
}

export async function GET() {
  const events: CunyEvent[] = [];
  // Some colleges post the same event more than once (same title, same time). Keep just one.
const seen = new Set<string>();

  for (const src of SOURCES) {
      try {
    const links = await getEventLinks(src.feedUrl);
    const data = await ical.async.fromURL(src.feedUrl);

    for (const item of Object.values(data)) {
      // Feeds also include timezone info, we only want events
      if (item?.type !== "VEVENT") continue;

      // Find the first category we have a label for
      const categories = (item.categories ?? []) as string[];
      const category = categories.find((c) => c in CATEGORY_TO_TYPE);
      const type = src.isFeatured ? "Special events" : category && CATEGORY_TO_TYPE[category];

      // Skip events that don't fit the slide categories
      if (!type) continue;

      // Skip exact duplicates
      const key = `${item.summary}|${item.start}`;
      if (seen.has(key)) continue;
      seen.add(key);

      events.push({
        id: item.uid,
        title: String(item.summary),
        type,
        campus: src.campus,
        url: links[item.uid] ?? src.pageUrl, // event's own page, or the college's list if we can't find it
        startsAt: item.start,
        description: shortText(item.description),
        location: shortText(item.location, 80).replace(/^[A-Z0-9]+ - /, ""),
      });
  }
    } catch (err) {
      // One college's feed being down shouldn't break the whole feed
      console.error(`Feed failed for ${src.campus}:`, err);
    }
 }
  // Soonest events first
  events.sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());

  return Response.json(events);
}