import LOGOS from "@/public/campuses/index.json";

// CUNY campuses. `slug` is the logo file name in public/campuses/ (see index.json).
// `match` lists the ways people write the name in their profile (lowercase).
export const CAMPUSES = [
    { slug: "bmcc",       match: ["bmcc", "borough of manhattan"] },
    { slug: "baruch",     match: ["baruch"] },
    { slug: "bcc",        match: ["bronx community", "bronx cc"] },
    { slug: "brooklyn",   match: ["brooklyn college"] },
    { slug: "ccny",       match: ["city college", "ccny"] },
    { slug: "citytech",   match: ["city tech", "new york city college of technology"] },
    { slug: "csi",        match: ["staten island", "csi"] },
    { slug: "guttman",    match: ["guttman"] },
    { slug: "hostos",     match: ["hostos"] },
    { slug: "hunter",     match: ["hunter"] },
    { slug: "jjay",       match: ["john jay"] },
    { slug: "kbcc",       match: ["kingsborough"] },
    { slug: "laguardia",  match: ["laguardia"] },
    { slug: "lehman",     match: ["lehman"] },
    { slug: "mec",        match: ["medgar"] },
    { slug: "qc",         match: ["queens college"] },
    { slug: "qcc",        match: ["queensborough"] },
    { slug: "york",       match: ["york college"] },
    { slug: "gc",         match: ["graduate center", "advanced science research", "asrc"] },
    { slug: "journalism", match: ["newmark", "journalism"] },
    { slug: "law",        match: ["cuny law", "school of law"] },
    { slug: "sph",        match: ["public health", "sph"] },
    { slug: "sps",        match: ["professional studies", "sps"] },
    { slug: "macaulay",   match: ["macaulay"] },
];

// Logo for a campus name as written in a post or profile.
// Null when it's not a CUNY campus (like "Brooklyn" on the Metro-NYC side) or there's no sharp logo yet.
export function campusLogo(campus: string | null | undefined): string | null {
    if (!campus) return null;
    const text = campus.toLowerCase();
    const found = CAMPUSES.find((c) => c.match.some((m) => text.includes(m)));
    return found ? (LOGOS as Record<string, string>)[found.slug] ?? null : null;
}