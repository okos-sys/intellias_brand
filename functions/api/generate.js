// Cloudflare Pages Function: /api/generate
//
// Handles all generation requests (text, presentation, banner) and the
// iteration feedback loop. Fetches brand.md from the GitHub repo at
// runtime so brand-team edits flow through without a redeploy.
//
// Environment variables required (set in Cloudflare Pages dashboard):
//   ANTHROPIC_API_KEY   - your Anthropic API key
//   SHARED_PASSWORD     - the password the frontend sends
//   BRAND_MD_URL        - raw GitHub URL to brand.md, e.g.
//                         https://raw.githubusercontent.com/okos-sys/intellias_brand/main/brand.md

const ANTHROPIC_MODEL = "claude-opus-4-7";
const ANTHROPIC_API = "https://api.anthropic.com/v1/messages";

// Module-level cache for brand.md. Cloudflare Workers keep this across
// requests on the same isolate (typically minutes to hours). Cache key
// includes a TTL so brand edits are picked up within an hour.
let brandCache = { content: null, fetchedAt: 0 };
const BRAND_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

async function getBrandContext(env) {
  const now = Date.now();
  if (brandCache.content && now - brandCache.fetchedAt < BRAND_CACHE_TTL_MS) {
    return brandCache.content;
  }
  const url = env.BRAND_MD_URL;
  if (!url) {
    throw new Error("BRAND_MD_URL environment variable is not set");
  }
  const res = await fetch(url, { cf: { cacheTtl: 3600 } });
  if (!res.ok) {
    throw new Error(`Failed to fetch brand.md: HTTP ${res.status}`);
  }
  const content = await res.text();
  brandCache = { content, fetchedAt: now };
  return content;
}

// ---------- Prompt builders ----------

function buildTextPrompt(brand, input) {
  const lengthWords = { short: "50-100 words", medium: "150-300 words", long: "400-700 words" };
  const langName = { en_us: "American English", en_uk: "British English", uk: "Ukrainian" };

  const system = `${brand}

---

You are generating content for Intellias. Follow the brand context above strictly.

OUTPUT RULES:
- Channel: ${input.channel}
- Audience: ${input.audience}
- Length: ${input.length} (${lengthWords[input.length]})
- Language: ${langName[input.language] || "American English"}

Match the channel tone matrix in the brand context. Use the appropriate description of Intellias from section 2 if introducing the company. Apply all writing standards in section 6. Return only the finished text — no preamble, no headers explaining what you wrote, no markdown unless the channel requires it.`;

  const keyPointsBlock = input.key_points?.length
    ? `\n\nKey points to include:\n${input.key_points.map((p) => `- ${p}`).join("\n")}`
    : "";
  const extraBlock = input.extra_context ? `\n\nAdditional context:\n${input.extra_context}` : "";

  const user = `Topic: ${input.topic}${keyPointsBlock}${extraBlock}`;
  return { system, user };
}

function buildPresentationPrompt(brand, input) {
  const system = `${brand}

---

You are generating presentation CONTENT for Intellias. You do NOT generate visual design — a separate renderer applies the brand template.

Return ONLY valid JSON matching this schema. No prose, no markdown fences, no \`\`\`json wrapper.

{
  "deck_title": string,
  "subtitle": string,
  "slides": [
    {
      "layout": "title" | "section_divider" | "content_text" | "content_two_column" | "content_stats" | "content_bullets" | "thank_you",
      "title": string,
      "body": string | null,
      "bullets": string[] | null,
      "stats": [{ "value": string, "label": string }] | null,
      "speaker_notes": string
    }
  ]
}

Layout selection rules:
- First slide: always "title" (deck_title + subtitle)
- Section dividers before each major section
- "content_stats" when presenting 2-4 key numbers
- "content_two_column" when comparing or pairing concepts
- "content_bullets" for short lists (max 5 bullets, each <12 words)
- "content_text" for narrative paragraphs (max 60 words on slide)
- Final slide: always "thank_you"

Content rules:
- Titles: max 8 words, sharp and outcome-focused
- Body text: max 60 words per slide. One idea per slide.
- Bullets: 3-5 per slide, parallel structure, <12 words each
- Apply the "events and conferences" tone from the channel matrix
- Speaker notes should be 1-2 sentences expanding on the slide`;

  const user = `Generate a ${input.num_slides}-slide presentation.

Topic: ${input.topic}
Audience: ${input.audience}
Goal: ${input.goal}

Key messages to cover:
${input.key_messages.map((m, i) => `${i + 1}. ${m}`).join("\n")}${
    input.extra_context ? `\n\nAdditional context:\n${input.extra_context}` : ""
  }`;

  return { system, user };
}

function buildBannerPrompt(brand, input) {
  const system = `${brand}

---

You are generating banner copy for Intellias visual assets.

Return ONLY valid JSON, no markdown fences:
{
  "headline": string,
  "subline": string | null,
  "headline_color": "#000000" | "#FFFFFF",
  "artwork_variant": "green_purple" | "orange_sand" | "blue_teal" | "purple_pink",
  "logo_position": "top_left" | "left_center" | "bottom_left",
  "rationale": string
}

Rules:
- Headlines max 6 words, sharp and outcome-focused
- Sublines max 10 words
- Match the brand voice: composed, never shouting`;

  const user = `Banner type: ${input.type}
User-supplied headline (refine for brand voice): ${input.headline}${
    input.subline ? `\nUser-supplied subline: ${input.subline}` : ""
  }
Preferred artwork variant: ${input.artwork_variant}`;

  return { system, user };
}

// ---------- Anthropic API call ----------

async function callClaude(env, { system, messages, maxTokens = 2000 }) {
  const res = await fetch(ANTHROPIC_API, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: ANTHROPIC_MODEL,
      max_tokens: maxTokens,
      system,
      messages,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Anthropic API error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  return data.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("\n");
}

// ---------- Route handlers ----------

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Auth-Password",
  };
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(), "Content-Type": "application/json" },
  });
}

// Strip ```json fences if Claude adds them despite instructions
function parseJsonLoose(text) {
  let cleaned = text.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
  }
  return JSON.parse(cleaned);
}

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders() });
  }
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  // Auth: shared password (supports comma-separated list for per-user passwords)
  const password = request.headers.get("X-Auth-Password");
  const allowed = (env.SHARED_PASSWORD || "").split(",").map((p) => p.trim()).filter(Boolean);
  if (!password || !allowed.includes(password)) {
    return json({ error: "Unauthorized" }, 401);
  }

  try {
    const body = await request.json();
    const { kind, input, history, feedback } = body;

    const brand = await getBrandContext(env);

    // Iteration: continue the conversation with the user's feedback
    if (kind === "iterate") {
      if (!history || !feedback) {
        return json({ error: "iterate requires history and feedback" }, 400);
      }
      const text = await callClaude(env, {
        system: brand,
        messages: [
          ...history,
          { role: "user", content: `Revise based on this feedback. Keep the same format as your previous response (plain text or JSON, matching what you produced before).\n\nFeedback:\n${feedback}` },
        ],
        maxTokens: body.output_type === "presentation" ? 8000 : 2000,
      });
      return json({ output: text });
    }

    // Initial generation
    if (kind === "text") {
      const { system, user } = buildTextPrompt(brand, input);
      const text = await callClaude(env, {
        system,
        messages: [{ role: "user", content: user }],
        maxTokens: 2000,
      });
      return json({ output: text });
    }

    if (kind === "presentation") {
      const { system, user } = buildPresentationPrompt(brand, input);
      const text = await callClaude(env, {
        system,
        messages: [{ role: "user", content: user }],
        maxTokens: 8000,
      });
      return json({ deck_spec: parseJsonLoose(text), raw: text });
    }

    if (kind === "banner") {
      const { system, user } = buildBannerPrompt(brand, input);
      const text = await callClaude(env, {
        system,
        messages: [{ role: "user", content: user }],
        maxTokens: 1000,
      });
      return json({ banner_spec: parseJsonLoose(text), raw: text });
    }

    return json({ error: `Unknown kind: ${kind}` }, 400);
  } catch (err) {
    console.error(err);
    return json({ error: err.message || "Unknown error" }, 500);
  }
}
