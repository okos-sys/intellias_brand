// Prompt builders. Each output type has its own builder that composes
// the brand context with type-specific instructions and user inputs.

import brandContext from "../brand-assets/brand.md?raw";

interface TextInput {
  channel: "linkedin_post" | "press_release" | "blog_intro" | "internal_email" | "case_study_intro" | "social_caption";
  audience: "clients" | "talents" | "media" | "internal";
  topic: string;
  key_points?: string[];
  length: "short" | "medium" | "long";
  language: "en_us" | "en_uk" | "uk";
  extra_context?: string;
}

export function buildTextPrompt(input: TextInput): { system: string; user: string } {
  const system = `${brandContext}

---

You are generating content for Intellias. Follow the brand context above strictly.

OUTPUT RULES:
- Channel: ${input.channel}
- Audience: ${input.audience}
- Length: ${input.length} (${input.length === "short" ? "50-100 words" : input.length === "medium" ? "150-300 words" : "400-700 words"})
- Language: ${input.language === "en_us" ? "American English" : input.language === "en_uk" ? "British English" : "Ukrainian"}

Match the channel tone matrix in the brand context. Use the appropriate description of Intellias from section 2 if introducing the company. Apply all writing standards in section 6. Return only the finished text — no preamble, no headers explaining what you wrote, no markdown unless the channel requires it.`;

  const user = `Topic: ${input.topic}
${input.key_points?.length ? `\nKey points to include:\n${input.key_points.map((p) => `- ${p}`).join("\n")}` : ""}
${input.extra_context ? `\nAdditional context:\n${input.extra_context}` : ""}`;

  return { system, user };
}

interface PresentationInput {
  topic: string;
  audience: "clients" | "talents" | "internal";
  num_slides: number;
  goal: string;
  key_messages: string[];
  extra_context?: string;
}

export function buildPresentationPrompt(input: PresentationInput): { system: string; user: string } {
  const system = `${brandContext}

---

You are generating presentation CONTENT for Intellias. You do NOT generate visual design — a separate renderer applies the brand template.

Return ONLY valid JSON matching this schema. No prose, no markdown fences.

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
- After title: "section_divider" with table of contents
- Section_divider before each major section
- "content_stats" when presenting 2-4 key numbers
- "content_two_column" when comparing or pairing concepts
- "content_bullets" for short lists (max 5 bullets, each <12 words)
- "content_text" for narrative paragraphs (max 60 words on slide)
- Final slide: always "thank_you"

Content rules:
- Titles: max 8 words, sharp and outcome-focused
- Body text: max 60 words per slide. One idea per slide.
- Bullets: 3-5 per slide, parallel structure, <12 words each
- Apply the channel tone for "events_and_conferences" from the matrix
- Speaker notes should be 1-2 sentences expanding on the slide`;

  const user = `Generate a ${input.num_slides}-slide presentation.

Topic: ${input.topic}
Audience: ${input.audience}
Goal: ${input.goal}

Key messages to cover:
${input.key_messages.map((m, i) => `${i + 1}. ${m}`).join("\n")}
${input.extra_context ? `\nAdditional context:\n${input.extra_context}` : ""}`;

  return { system, user };
}

interface BannerInput {
  type: "linkedin_personal_cover" | "linkedin_recruiter_cover" | "instagram_square" | "instagram_story" | "teams_background";
  headline: string;
  subline?: string;
  artwork_variant: "green_purple" | "orange_sand" | "blue_teal" | "purple_pink";
}

export function buildBannerPrompt(input: BannerInput): { system: string; user: string } {
  const system = `${brandContext}

---

You are generating banner copy and layout selections for Intellias visual assets.

Return ONLY valid JSON:
{
  "headline": string,
  "subline": string | null,
  "headline_color": "#000000" | "#FFFFFF",
  "artwork_variant": "green_purple" | "orange_sand" | "blue_teal" | "purple_pink",
  "logo_position": "top_left" | "left_center" | "bottom_left",
  "rationale": string
}

Rules:
- Headlines max 6 words, must be sharp and outcome-focused
- Sublines max 10 words
- Headline_color must contrast with the lighter portion of the artwork (default #000000 for green/sand variants, #FFFFFF for darker variants)
- Match the brand voice: composed, never shouting`;

  const user = `Banner type: ${input.type}
User-supplied headline (refine if needed for brand voice): ${input.headline}
${input.subline ? `User-supplied subline: ${input.subline}` : ""}
Preferred artwork variant: ${input.artwork_variant}`;

  return { system, user };
}
