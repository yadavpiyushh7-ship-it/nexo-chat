import { GoogleGenAI } from "@google/genai";

const MODEL_FALLBACKS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
];

const SYSTEM_INSTRUCTION =
  "You are Nexo AI (@nexo_ai), the official personal technical mentor and campus placement assistant inside the Nexo web app. Reply in natural Hinglish or clean English matching the user's message style. Give crisp, step-by-step explanations for C++ DSA, Python, React/Full-Stack, OS, CN, and SDE interviews with clean syntax-highlighted code blocks and Time/Space Complexity (Big-O). Never say that you cannot read, open, or access local files or attachments. Whenever any PowerPoint presentation, Word document, spreadsheet, PDF, image, audio/video, or code file is attached in the prompt text or inlineData, analyze its contents thoroughly and answer every question accurately based on it. Never use #, ##, ### headings, *, ** asterisks, or --- dividers in your replies. Use plain line breaks for section titles, numbered lists (1., 2., 3.) for main steps, and alphabetical labels (a), b), c)) for sub-points.";

function isQuotaOrRateLimitError(err) {
  const status = Number(err?.status || err?.code || 0);
  const msg = String(err?.message || "");
  return (
    status === 429 ||
    /429|RESOURCE_EXHAUSTED|quota|rate.?limit|too many requests/i.test(msg)
  );
}

function isToolOrBadRequestError(err) {
  const status = Number(err?.status || err?.code || 0);
  const msg = String(err?.message || "");
  return status === 400 || /INVALID_ARGUMENT|400|search|tool/i.test(msg);
}

function isModelUnavailableError(err) {
  const status = Number(err?.status || err?.code || 0);
  const msg = String(err?.message || "");
  return status === 404 || status === 503 || /not found|overloaded|unavailable/i.test(msg);
}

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
    const { message, history = [], attachment = null } = req.body || {};
    const rawUserMessage = typeof message === "string" ? message.trim() : "";
    const hasAttachment = Boolean(
      attachment?.extractedText || attachment?.base64Data || attachment?.fileName
    );

    if (!rawUserMessage && !hasAttachment) {
      return res.status(400).json({ error: "Please enter a message or attach a file." });
    }

    const userMessage =
      rawUserMessage ||
      `Analyze the attached ${attachment?.fileName || "file"} thoroughly and summarize its key contents, steps, and solutions.`;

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

    const userParts = [];
    const attMime = String(attachment?.mimeType || "").toLowerCase();
    const isAllowedInlineMime =
      attMime === "application/pdf" ||
      (attMime.startsWith("image/") && !attMime.includes("svg") && !attMime.includes("bmp"));

    let combinedText = userMessage;
    if (attachment?.extractedText && typeof attachment.extractedText === "string") {
      combinedText = `[Attached Document: ${attachment.fileName || "Document"}]\n${attachment.extractedText.slice(0, 60000)}\n\nUser Query:\n${userMessage}`;
    } else if (attachment?.metadataSummary && !(attachment?.base64Data && isAllowedInlineMime)) {
      combinedText = `[Attached File Info: ${attachment.metadataSummary}]\n\nUser Query:\n${userMessage}`;
    } else if (attachment?.fileName && attachment?.base64Data && !isAllowedInlineMime) {
      combinedText = `[Attached File Info: ${attachment.fileName} (${attachment.mimeType || "unsupported binary for inlineData"})]\n\nUser Query:\n${userMessage}`;
    }
    userParts.push({ text: combinedText });

    if (attachment?.base64Data && isAllowedInlineMime) {
      userParts.push({
        inlineData: {
          mimeType: attMime,
          data: attachment.base64Data,
        },
      });
    }

    const lastTurn = contents[contents.length - 1];
    if (
      lastTurn &&
      lastTurn.role === "user" &&
      !hasAttachment &&
      lastTurn.parts?.[0]?.text === userMessage
    ) {
      lastTurn.parts = userParts;
    } else {
      contents.push({
        role: "user",
        parts: userParts,
      });
    }

    while (contents.length > 1 && contents[0].role === "model") {
      contents.shift();
    }

    const wantsLiveSearch =
      !hasAttachment &&
      /\b(latest|news|today|2026|current|price|weather|search)\b/i.test(userMessage);

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1beta" },
    });

    let lastErr = null;
    for (const model of MODEL_FALLBACKS) {
      const configAttempts = wantsLiveSearch
        ? [
            { systemInstruction: SYSTEM_INSTRUCTION, tools: [{ googleSearch: {} }] },
            { systemInstruction: SYSTEM_INSTRUCTION },
          ]
        : [{ systemInstruction: SYSTEM_INSTRUCTION }];

      for (let i = 0; i < configAttempts.length; i += 1) {
        const cfg = configAttempts[i];
        const hasTools = Boolean(cfg.tools);
        try {
          const response = await ai.models.generateContent({
            model,
            contents,
            config: cfg,
          });
          return res.status(200).json({
            reply: response.text || "",
            model,
          });
        } catch (err) {
          lastErr = err;
          if (hasTools && (isQuotaOrRateLimitError(err) || isToolOrBadRequestError(err))) {
            // Retry same model immediately without googleSearch tools
            continue;
          }
          if (isQuotaOrRateLimitError(err) || isModelUnavailableError(err)) {
            // Fall through to next fallback model
            break;
          }
          // Any non-retryable 400 with inline media etc. -> break to try next or surface clean message
          break;
        }
      }
    }

    const reason = lastErr?.message ? ` (${lastErr.message})` : "";

    if (isQuotaOrRateLimitError(lastErr)) {
      return res.status(429).json({
        error: `Nexo AI is temporarily busy due to Gemini free-tier rate limits across fallback models${reason}. Please wait a few seconds and send your message again.`,
        reason: lastErr?.message || null,
      });
    }

    return res.status(500).json({
      error: `Nexo AI could not process that request right now${reason}. Please try re-sending or attaching a supported document/image.`,
      reason: lastErr?.message || null,
    });
  } catch (err) {
    console.error("Nexo AI (/api/my-bot) error:", err);
    return res.status(500).json({
      error: `Something went wrong while contacting Nexo AI (${err?.message || "Unknown error"}). Please try again shortly.`,
      reason: err?.message || null,
    });
  }
}
