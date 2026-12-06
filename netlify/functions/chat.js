
const Anthropic = require("@anthropic-ai/sdk");

exports.handler = async (event) => {
  const headers = {
    "Content-Type": "application/json"
  };

  const respond = (statusCode, data) => ({
    statusCode,
    headers,
    body: JSON.stringify(data)
  });

  if (event.httpMethod !== "POST") {
    return respond(405, { error: "POST required" });
  }

  const requestSecret = Object.entries(event.headers || {})
    .find(([key]) => key.toLowerCase() === "x-backend-secret")?.[1];

  if (
    !process.env.BACKEND_SECRET ||
    requestSecret !== process.env.BACKEND_SECRET
  ) {
    return respond(401, { error: "Unauthorized" });
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return respond(503, { error: "AI not configured" });
  }

  try {
    const body = JSON.parse(event.body || "{}");

    const { message, username, displayName, userId } = body;

    if (typeof message !== "string" || !message.trim()) {
      return respond(400, { error: "Message required" });
    }

    if (message.length > 4000) {
      return respond(400, { error: "Message too long" });
    }

    const anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY
    });

    const result = await anthropic.messages.create({
      model: process.env.ANTHROPIC_MODEL || "claude-sonnet-4-5-20250929",
      max_tokens: 1200,

      system: `You are NEXORA AI, a helpful Roblox AI assistant.

Roblox username: ${String(username || "Player").slice(0, 50)}
Display name: ${String(displayName || "Player").slice(0, 50)}
Roblox user ID: ${String(userId || "Unknown")}

Help users with Roblox Studio and LuaU.
Be clear, accurate, and friendly.`,

      messages: [
        { role: "user", content: message }
      ]
    });

    const reply = result.content
      .filter(item => item.type === "text")
      .map(item => item.text)
      .join("\n");

    return respond(200, {
      reply: reply || "Please try again."
    });

  } catch (error) {
    console.error("NEXORA error:", error.message);

    return respond(500, {
      error: "AI service temporarily unavailable"
    });
  }
};
