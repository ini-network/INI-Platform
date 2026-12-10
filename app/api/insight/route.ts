// Short AI summary for a feed card: what it is and who it's for.
// Only called when someone opens a card.
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

export async function POST(req: Request) {
  const { title, kind, campus, description } = await req.json();

  const prompt = `You write one or two short, plain sentences for CUNY students browsing a campus feed.
Say what this is and who might want to go to it or read it.
Only use the info below. Don't invent dates, places, food, prizes, speakers or anything that isn't given.
If the info is thin, keep it general and short. No hype, no emojis.

Title: ${title}
Type: ${kind}
College: ${campus}
Description: ${description || "(none)"}`;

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