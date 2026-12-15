// City of New York job postings for students and people starting out,
// from NYC Open Data ("Jobs NYC Postings").
// Dataset: https://data.cityofnewyork.us/d/kpav-sd4t
import { shortText } from "@/lib/shortText";

// Postings change during the day 
export const revalidate = 3600;

const DATASET_URL = "https://data.cityofnewyork.us/resource/kpav-sd4t.json";
const APPLY_URL = "https://cityjobs.nyc.gov/";

// The fields we use from each row
type JobRow = {
  job_id: string;
  business_title: string;
  agency: string;
  career_level: string;
  salary_range_from?: string;
  salary_range_to?: string;
  salary_frequency?: string;
  full_time_part_time_indicator?: string;
  work_location?: string;
  job_description?: string;
  posting_date: string;   // "2026-12-15T00:00:00.000"
  post_until?: string;    // "23-DEC-2026"
};

const MONTHS: Record<string, string> = {
  JAN: "01", FEB: "02", MAR: "03", APR: "04", MAY: "05", JUN: "06",
  JUL: "07", AUG: "08", SEP: "09", OCT: "10", NOV: "11", DEC: "12",
};

// "23-DEC-2026" -> "2026-12-23". Null if the field is empty or comes in another format.
function parseDeadline(value?: string) {
  const m = value?.match(/^(\d{1,2})-([A-Z]{3})-(\d{4})$/i);
  const month = m ? MONTHS[m[2].toUpperCase()] : undefined;
  if (!m || !month) return null;
  return `${m[3]}-${month}-${m[1].padStart(2, "0")}`;
}

// Keep NYC and NY as acronyms.
function titleCase(text: string) {
  return text
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bNyc\b/g, "NYC")
    .replace(/\bNy\b/g, "NY");
}

// Only reformat text that is all caps, so titles like "IT Intern" stay as they are
function readable(text: string) {
  return text === text.toUpperCase() ? titleCase(text) : text;
}

export async function GET() {
  const params = new URLSearchParams({
    // External = open to the public (Internal is only for current city employees).
    // Student and Entry-Level = internships, college aide jobs and first jobs.
    $where: "posting_type='External' AND career_level in('Student','Entry-Level')",
    $order: "posting_date DESC",
    $limit: "300",
  });

  // drop postings that already closed
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });

  try {
    const res = await fetch(`${DATASET_URL}?${params}`);
    if (!res.ok) throw new Error(`NYC Open Data responded ${res.status}`);
    const rows: JobRow[] = await res.json();

    const seen = new Set<string>();
    const jobs = [];

    for (const row of rows) {
      // The same job can show up more than once
      if (seen.has(row.job_id)) continue;
      seen.add(row.job_id);

      const deadline = parseDeadline(row.post_until);
      if (deadline && deadline < today) continue; // already closed

      jobs.push({
        id: row.job_id,
        title: readable(row.business_title).replace(/\s+/g, " "),
        agency: readable(row.agency),
        level: row.career_level, // "Student" or "Entry-Level"
        salaryFrom: Number(row.salary_range_from) || null,
        salaryTo: Number(row.salary_range_to) || null,
        salaryFrequency: row.salary_frequency ?? "",
        partTime: row.full_time_part_time_indicator === "P",
        location: readable(row.work_location ?? "").replace(/\bNy\b/g, "NY"),
        postedAt: row.posting_date.slice(0, 10),
        deadline,
        description: shortText(row.job_description),
        applyUrl: APPLY_URL,
      });
    }

    return Response.json(jobs);
  } catch (err) {
    console.error("NYC jobs feed failed:", err);
    return Response.json([]);
  }
}