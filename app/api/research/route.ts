// Recent research from CUNY Academic Works (public RSS), filtered to civic topics.
// Read only: nothing is saved to the database.
import Parser from "rss-parser";
import { shortText } from "@/lib/shortText";

export const revalidate = 3600; // cache this route for an hour so we don't re-download the feed on each visit

const FEED_URL = "https://academicworks.cuny.edu/recent.rss";

// The feed doesn't say the college, but the link does
const PREFIX_TO_CAMPUS: Record<string, string> = {
  gj: "Newmark J-School",
  cc: "City College",
  gc: "Graduate Center",
  qc: "Queens College",
  jj: "John Jay",
  nc: "Guttman",
  oaa: "CUNY",
};

const KIND_TO_LABEL: Record<string, string> = {
  pubs: "Faculty research",
  etds: "Student research",
};

// Words that mark a piece as civic / social impact, which is INI's focus.

const CIVIC_WORDS =
  /\b(community|communities|public|policy|policies|housing|health|democracy|immigrant|immigrants|immigration|education|climate|justice|equity|neighborhood|neighborhoods|civic|voting|labor|poverty)\b/i;

type ResearchItem = {
  id: string;
  title: string;
  author: string;
  campus: string;
  url: string;
  publishedAt: string;
  kind: string;
  description: string;
};

export async function GET() {
  // author is in each <item> of this feed, so we tell the parser to expect it
  const parser = new Parser<{}, { author?: string }>();
  // If Academic Works is down, send back an empty list so the events still show
  let feed;
  try {
    feed = await parser.parseURL(FEED_URL);
  } catch (err) {
    console.error("Research feed failed:", err);
    return Response.json([]);
  }

  const items: ResearchItem[] = [];

  for (const item of feed.items) {
    // Check the title and the summary for civic words, skip the rest
    const text = `${item.title ?? ""} ${item.contentSnippet ?? ""}`;
    if (!CIVIC_WORDS.test(text)) continue;

    // "https://academicworks.cuny.edu/gc_etds/6933"
    const collection = item.link?.split("/")[3] ?? "";
    const [prefix, kindCode] = collection.split("_");

    // Only research: class materials (oers) are skipped for now
    const kind = KIND_TO_LABEL[kindCode];
    if (!kind) continue;

    items.push({
      id: item.guid ?? item.link ?? "",
      title: item.title ?? "",
      author: item.author ?? "",
      campus: PREFIX_TO_CAMPUS[prefix] ?? "CUNY", // unknown prefix: just say CUNY
      url: item.link ?? "",
      publishedAt: item.isoDate ?? "",
      kind,
    description: shortText(item.contentSnippet),
    });
  }
  return Response.json(items);
}