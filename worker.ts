// Cloudflare Worker: API layer for the Intellias brand tool.
// Handles auth, calls Anthropic API, returns generation results.
//
// Deployment: `wrangler deploy`
// Secrets required:
//   wrangler secret put ANTHROPIC_API_KEY
//   wrangler secret put SHARED_PASSWORD
//
// The brand.md file is imported at build time so the Worker doesn't
// need to fetch it at runtime.

import Anthropic from "@anthropic-ai/sdk";
import brandContext from "../../brand-assets/brand.md";
import { buildTextPrompt, buildPresentationPrompt, buildBannerPrompt } from "../../prompts/builders";

export interface Env {
  ANTHROPIC_API_KEY: string;
  SHARED_PASSWORD: string;
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*", // Lock down to the Pages domain in production
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Auth-Password",
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: CORS_HEADERS });
    }

    // Simple shared-password auth. Not real auth — just keeps the URL
    // from being usable by anyone who stumbles on it.
    const password = request.headers.get("X-Auth-Password");
    if (password !== env.SHARED_PASSWORD) {
      return json({ error: "Unauthorized" }, 401);
    }

    const url = new URL(request.url);
    const route = url.pathname;

    try {
      if (route === "/api/generate/text") {
        return await handleText(request, env);
      }
      if (route === "/api/generate/presentation") {
        return await handlePresentation(request, env);
      }
      if (route === "/api/generate/banner") {
        return await handleBanner(request, env);
      }
      if (route === "/api/iterate") {
        return await handleIterate(request, env);
      }
      return json({ error: "Not found" }, 404);
    } catch (err) {
      console.error(err);
      return json({ error: err instanceof Error ? err.message : "Unknown error" }, 500);
    }
  },
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

function getClient(env: Env): Anthropic {
  return new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
}

async function handleText(request: Request, env: Env): Promise<Response> {
  const input = await request.json();
  const { system, user } = buildTextPrompt(input as any);
  const client = getClient(env);

  const result = await client.messages.create({
    model: "claude-opus-4-7",
    max_tokens: 2000,
    system,
    messages: [{ role: "user", content: user }],
  });

  const text = result.content
    .filter((b) => b.type === "text")
    .map((b) => (b as any).text)
    .join("\n");

  return json({ output: text, conversation_id: crypto.randomUUID() });
}

async function handlePresentation(request: Request, env: Env): Promise<Response> {
  const input = await request.json();
  const { system, user } = buildPresentationPrompt(input as any);
  const client = getClient(env);

  const result = await client.messages.create({
    model: "claude-opus-4-7",
    max_tokens: 8000,
    system,
    messages: [{ role: "user", content: user }],
  });

  const text = result.content
    .filter((b) => b.type === "text")
    .map((b) => (b as any).text)
    .join("\n");

  // The frontend will parse this JSON and render via pptxgenjs.
  return json({ deck_spec: JSON.parse(text), conversation_id: crypto.randomUUID() });
}

async function handleBanner(request: Request, env: Env): Promise<Response> {
  const input = await request.json();
  const { system, user } = buildBannerPrompt(input as any);
  const client = getClient(env);

  const result = await client.messages.create({
    model: "claude-opus-4-7",
    max_tokens: 1000,
    system,
    messages: [{ role: "user", content: user }],
  });

  const text = result.content
    .filter((b) => b.type === "text")
    .map((b) => (b as any).text)
    .join("\n");

  return json({ banner_spec: JSON.parse(text), conversation_id: crypto.randomUUID() });
}

// Iteration / "request changes" flow. The frontend passes the full
// conversation history including the previous output and the user's
// new feedback.
async function handleIterate(request: Request, env: Env): Promise<Response> {
  const { history, feedback, output_type } = (await request.json()) as {
    history: Array<{ role: "user" | "assistant"; content: string }>;
    feedback: string;
    output_type: "text" | "presentation" | "banner";
  };
  const client = getClient(env);

  const result = await client.messages.create({
    model: "claude-opus-4-7",
    max_tokens: output_type === "presentation" ? 8000 : 2000,
    system: brandContext as unknown as string,
    messages: [...history, { role: "user", content: `Revise based on this feedback:\n\n${feedback}` }],
  });

  const text = result.content
    .filter((b) => b.type === "text")
    .map((b) => (b as any).text)
    .join("\n");

  return json({ output: text });
}
