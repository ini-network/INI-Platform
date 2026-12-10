// Reads public CUNY college calendars (Coursedog iCal feeds) and returns upcoming events as JSON.
// Read only: nothing is saved to the database.
import ical from "node-ical";
import { shortText } from "@/lib/shortText";

// Colleges we pull from. Featured feeds are already curated, so we keep every event.
// feedUrl and pageUrl: copy them from scripts/import-feeds.mts in ini-livefeed.
// Colleges we pull from. Featured feeds are already curated, so we keep every event.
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
};

export async function GET() {
  const events: CunyEvent[] = [];
  // Some colleges post the same event more than once (same title, same time). Keep just one.
const seen = new Set<string>();

  for (const src of SOURCES) {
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
        url: src.pageUrl,
        startsAt: item.start,
        description: shortText(item.description),
      });
    }
  }

  // Soonest events first
  events.sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());

  return Response.json(events);
}