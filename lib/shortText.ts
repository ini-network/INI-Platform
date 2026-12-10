// Turns a long description into a short plain preview for feed cards.
// Removes HTML tags, squeezes extra spaces and cuts it at about `max` characters.
export function shortText(text: unknown, max = 250): string {
  // node-ical sometimes gives { val: "..." } instead of a plain string
  const raw =
    typeof text === "object" && text !== null && "val" in text
      ? (text as { val: string }).val
      : text;

  if (typeof raw !== "string") return "";

  const clean = raw
    .replace(/<[^>]*>/g, " ") // drop HTML tags
    .replace(/\s+/g, " ")     // collapse spaces and line breaks
    .trim();

  if (clean.length <= max) return clean;

  // Cut at the last full word so it doesn't end mid-word
  return clean.slice(0, max).replace(/\s+\S*$/, "") + "…";
}