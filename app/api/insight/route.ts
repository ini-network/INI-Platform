// Short AI summary for a feed card: what it is and who it's for.
// Only called when someone opens a card.
import { GoogleGenAI } from "@google/genai";
import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";
import { isCunyEmail } from "@/lib/cuny";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

// Cut each field to a max length so one request can't send a huge prompt to Gemini
const clip = (value: unknown, max: number) => String(value ?? "").slice(0, max);

export async function POST(req: Request) {
  // Only signed-in CUNY members can use this, same as the CUNY feed.
  const supabase = createClient(await cookies());
  const { data: { user } } = await supabase.auth.getUser();
  if (!isCunyEmail(user?.email)) {
    return Response.json({ insight: "" }, { status: 401 });
  }

  const { title, kind, campus, description } = await req.json();

  const prompt = `You write one or two short, plain sentences for CUNY students browsing a campus feed.
Say what this is and who might want to go to it or read it.
Only use the info below. Don't invent dates, places, food, prizes, speakers or anything that isn't given.
If the info is thin, keep it general and short. No hype, no emojis.

Title: ${clip(title, 300)}
Type: ${clip(kind, 200)}
College: ${clip(campus, 100)}
Description: ${clip(description, 2000) || "(none)"}`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
    });
    return Response.json({ insight: response.text?.trim() ?? "" });
  } catch (err) {
    // If Gemini fails, the card just shows the original description.
    // We still log the error so it shows up in the server terminal.
    console.error("Insight failed:", err);
    return Response.json({ insight: "" });
  }
}