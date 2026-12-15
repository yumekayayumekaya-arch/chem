export default async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  const apiKey = Netlify.env.get("GEMINI_API_KEY");
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: "GEMINI_API_KEY is not configured" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  try {
    const body = await req.json();
    const promptText = body.promptText || body.prompt || body.text || "";
    const imageBase64 = body.imageBase64 || "";
    const imageMime = body.imageMime || "image/jpeg";

    if (!promptText && !imageBase64) {
      return new Response(JSON.stringify({ error: "Prompt or image is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const parts = [];
    if (promptText) {
      parts.push({ text: promptText });
    }
    if (imageBase64) {
      parts.push({
        inline_data: {
          mime_type: imageMime,
          data: imageBase64,
        },
      });
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;

    const geminiRes = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          responseMimeType: "application/json",
        },
      }),
    });

    const rawData = await geminiRes.json();

    if (!geminiRes.ok) {
      return new Response(
        JSON.stringify({ error: rawData.error?.message || "Gemini API error" }),
        {
          status: geminiRes.status,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    const rawText = rawData.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    let parsed = {};
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      parsed = { explanation: rawText };
    }

    return new Response(JSON.stringify(parsed), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err?.message || "Server error" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
};
