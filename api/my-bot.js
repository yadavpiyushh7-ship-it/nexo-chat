import { GoogleGenAI } from "@google/genai";

const SYSTEM_INSTRUCTION =
  "You are Nexo AI (@nexo_ai), the official personal technical mentor and campus placement assistant inside the Nexo web app. Reply in natural Hinglish or clean English matching the user's message style. Give crisp, step-by-step explanations for C++ DSA, Python, React/Full-Stack, OS, CN, and SDE interviews with clean syntax-highlighted code blocks and Time/Space Complexity (Big-O).";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Credentials", true);
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version"
  );

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed. Only POST is supported." });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "GEMINI_API_KEY is not configured on the server." });
  }

  try {
    const { message, history = [] } = req.body || {};
    const userMessage = typeof message === "string" ? message.trim() : "";

    if (!userMessage) {
      return res.status(400).json({ error: "Missing required 'message' field." });
    }

    const recentHistory = Array.isArray(history) ? history.slice(-10) : [];
    const contents = recentHistory
      .map((item) => {
        const text =
          typeof item?.text === "string"
            ? item.text.trim()
            : typeof item?.content === "string"
            ? item.content.trim()
            : typeof item?.parts?.[0]?.text === "string"
            ? item.parts[0].text.trim()
            : "";
        if (!text) return null;
        const rawRole = String(item?.role || "").toLowerCase();
        const role =
          rawRole === "model" || rawRole === "assistant" || rawRole === "bot" || item?.isSender === false
            ? "model"
            : "user";
        return {
          role,
          parts: [{ text }],
        };
      })
      .filter(Boolean);

    const lastTurn = contents[contents.length - 1];
    if (!lastTurn || lastTurn.role !== "user" || lastTurn.parts?.[0]?.text !== userMessage) {
      contents.push({
        role: "user",
        parts: [{ text: userMessage }],
      });
    }

    while (contents.length > 1 && contents[0].role === "model") {
      contents.shift();
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1beta" },
    });
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        tools: [{ googleSearch: {} }],
      },
    });

    return res.status(200).json({
      reply: response.text || "",
    });
  } catch (err) {
    console.error("Nexo AI (/api/my-bot) error:", err);
    return res.status(500).json({
      error: err?.message || "Failed to generate Nexo AI reply.",
    });
  }
}
