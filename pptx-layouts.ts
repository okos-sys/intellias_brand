// Replicates the Intellias presentation template using pptxgenjs.
// This file is the JS port of the original Presentation_template.pptx.
//
// Source of truth: /brand-assets/source/Presentation_template.pptx
// When the template changes, regenerate this file by inspecting the
// updated PPTX and adjusting positions/colors/sizes here.
//
// Slide dimensions are 16:9 widescreen: 13.333" × 7.5".

import pptxgen from "pptxgenjs";
import palette from "../../brand-assets/palette.json";

// Visual signature assets — pre-rendered abstract artwork from the brand.
// These live as base64-encoded PNG or as URLs to the GitHub raw assets.
const ARTWORK = {
  green_purple: "/brand-assets/visuals/artwork-green-purple.png",
  orange_sand: "/brand-assets/visuals/artwork-orange-sand.png",
  blue_teal: "/brand-assets/visuals/artwork-blue-teal.png",
  purple_pink: "/brand-assets/visuals/artwork-purple-pink.png",
};

export interface SlideSpec {
  layout: "title" | "section_divider" | "content_text" | "content_two_column" | "content_stats" | "content_bullets" | "thank_you";
  title: string;
  body?: string;
  bullets?: string[];
  stats?: { value: string; label: string }[];
  speaker_notes?: string;
  // Optional override; otherwise rotates through variants
  artwork_variant?: keyof typeof ARTWORK;
}

export interface DeckSpec {
  deck_title: string;
  subtitle: string;
  slides: SlideSpec[];
}

const FONT_HEAD = "Intellias Bold";
const FONT_BODY = "Intellias Regular";
const FALLBACK_HEAD = "Helvetica";
const FALLBACK_BODY = "Helvetica";

const BLACK = palette.primary.black.hex;
const WHITE = palette.primary.white.hex;
const GREEN = palette.primary.intellias_green.hex;
const GRAY_500 = palette.grays.find((g) => g.name === "gray_500")!.hex;
const GRAY_100 = palette.grays.find((g) => g.name === "gray_100")!.hex;

export function generateDeck(spec: DeckSpec): pptxgen {
  const pres = new pptxgen();
  pres.layout = "LAYOUT_WIDE"; // 13.333" × 7.5"
  pres.title = spec.deck_title;
  pres.author = "Intellias";

  spec.slides.forEach((slideSpec, i) => {
    const slide = pres.addSlide();
    slide.background = { color: WHITE };

    switch (slideSpec.layout) {
      case "title":
        renderTitle(slide, slideSpec, spec.subtitle);
        break;
      case "section_divider":
        renderSectionDivider(slide, slideSpec);
        break;
      case "content_text":
        renderContentText(slide, slideSpec, i);
        break;
      case "content_two_column":
        renderTwoColumn(slide, slideSpec, i);
        break;
      case "content_stats":
        renderStats(slide, slideSpec, i);
        break;
      case "content_bullets":
        renderBullets(slide, slideSpec, i);
        break;
      case "thank_you":
        renderThankYou(slide, slideSpec);
        break;
    }

    if (slideSpec.speaker_notes) {
      slide.addNotes(slideSpec.speaker_notes);
    }
  });

  return pres;
}

// Common header: small "Intellias" wordmark top-left
function addHeader(slide: pptxgen.Slide) {
  slide.addText("Intellias", {
    x: 0.4,
    y: 0.3,
    w: 1.5,
    h: 0.3,
    fontFace: FONT_HEAD,
    fontSize: 14,
    bold: true,
    color: BLACK,
  });
}

// Common footer: small slide number bottom-right + "Intellias" bottom-left
function addFooter(slide: pptxgen.Slide, slideNum: number) {
  slide.addText("Intellias", {
    x: 0.4,
    y: 7.0,
    w: 1.5,
    h: 0.3,
    fontFace: FONT_BODY,
    fontSize: 10,
    color: GRAY_500,
  });
  slide.addText(String(slideNum), {
    x: 12.6,
    y: 7.0,
    w: 0.4,
    h: 0.3,
    fontFace: FONT_BODY,
    fontSize: 10,
    color: GRAY_500,
    align: "right",
  });
}

function renderTitle(slide: pptxgen.Slide, spec: SlideSpec, subtitle: string) {
  addHeader(slide);
  slide.addText(spec.title, {
    x: 0.5,
    y: 2.5,
    w: 6.5,
    h: 2.5,
    fontFace: FONT_HEAD,
    fontSize: 60,
    bold: true,
    color: BLACK,
    valign: "middle",
  });
  slide.addText(subtitle, {
    x: 0.5,
    y: 5.0,
    w: 6.5,
    h: 0.5,
    fontFace: FONT_BODY,
    fontSize: 16,
    color: GRAY_500,
  });
  // Abstract artwork right side
  slide.addImage({
    path: ARTWORK[spec.artwork_variant ?? "green_purple"],
    x: 7.5,
    y: 0,
    w: 5.83,
    h: 7.5,
  });
}

function renderSectionDivider(slide: pptxgen.Slide, spec: SlideSpec) {
  addHeader(slide);
  slide.addText(spec.title, {
    x: 0.5,
    y: 2.8,
    w: 12,
    h: 2,
    fontFace: FONT_HEAD,
    fontSize: 72,
    bold: true,
    color: BLACK,
    valign: "middle",
  });
  slide.addText("Clear outcomes ahead", {
    x: 0.5,
    y: 4.8,
    w: 12,
    h: 0.5,
    fontFace: FONT_BODY,
    fontSize: 18,
    color: GREEN,
  });
}

function renderContentText(slide: pptxgen.Slide, spec: SlideSpec, idx: number) {
  addHeader(slide);
  addFooter(slide, idx + 1);
  slide.addText(spec.title, {
    x: 0.5,
    y: 0.9,
    w: 12,
    h: 0.8,
    fontFace: FONT_HEAD,
    fontSize: 36,
    bold: true,
    color: BLACK,
  });
  if (spec.body) {
    slide.addText(spec.body, {
      x: 0.5,
      y: 2.0,
      w: 12,
      h: 4.5,
      fontFace: FONT_BODY,
      fontSize: 18,
      color: BLACK,
      valign: "top",
      paraSpaceAfter: 8,
    });
  }
}

function renderTwoColumn(slide: pptxgen.Slide, spec: SlideSpec, idx: number) {
  addHeader(slide);
  addFooter(slide, idx + 1);
  slide.addText(spec.title, {
    x: 0.5,
    y: 0.9,
    w: 12,
    h: 0.8,
    fontFace: FONT_HEAD,
    fontSize: 36,
    bold: true,
    color: BLACK,
  });
  // Split bullets between two columns
  const bullets = spec.bullets ?? [];
  const half = Math.ceil(bullets.length / 2);
  slide.addText(
    bullets.slice(0, half).map((b) => ({ text: b, options: { bullet: { code: "25CF" } } })),
    {
      x: 0.5,
      y: 2.0,
      w: 5.8,
      h: 4.5,
      fontFace: FONT_BODY,
      fontSize: 16,
      color: BLACK,
      valign: "top",
      paraSpaceAfter: 10,
    }
  );
  slide.addText(
    bullets.slice(half).map((b) => ({ text: b, options: { bullet: { code: "25CF" } } })),
    {
      x: 7.0,
      y: 2.0,
      w: 5.8,
      h: 4.5,
      fontFace: FONT_BODY,
      fontSize: 16,
      color: BLACK,
      valign: "top",
      paraSpaceAfter: 10,
    }
  );
}

function renderStats(slide: pptxgen.Slide, spec: SlideSpec, idx: number) {
  addHeader(slide);
  addFooter(slide, idx + 1);
  slide.addText(spec.title, {
    x: 0.5,
    y: 0.9,
    w: 12,
    h: 0.8,
    fontFace: FONT_HEAD,
    fontSize: 36,
    bold: true,
    color: BLACK,
  });
  const stats = spec.stats ?? [];
  const count = stats.length;
  const colWidth = 12 / count;
  stats.forEach((stat, i) => {
    slide.addText(stat.value, {
      x: 0.5 + i * colWidth,
      y: 2.5,
      w: colWidth,
      h: 1.8,
      fontFace: FONT_HEAD,
      fontSize: 72,
      bold: true,
      color: BLACK,
      align: "center",
    });
    slide.addText(stat.label, {
      x: 0.5 + i * colWidth,
      y: 4.5,
      w: colWidth,
      h: 1.0,
      fontFace: FONT_BODY,
      fontSize: 14,
      color: GRAY_500,
      align: "center",
      valign: "top",
    });
  });
}

function renderBullets(slide: pptxgen.Slide, spec: SlideSpec, idx: number) {
  addHeader(slide);
  addFooter(slide, idx + 1);
  slide.addText(spec.title, {
    x: 0.5,
    y: 0.9,
    w: 12,
    h: 0.8,
    fontFace: FONT_HEAD,
    fontSize: 36,
    bold: true,
    color: BLACK,
  });
  slide.addText(
    (spec.bullets ?? []).map((b) => ({ text: b, options: { bullet: { code: "25CF" } } })),
    {
      x: 0.5,
      y: 2.0,
      w: 12,
      h: 4.5,
      fontFace: FONT_BODY,
      fontSize: 20,
      color: BLACK,
      valign: "top",
      paraSpaceAfter: 14,
    }
  );
}

function renderThankYou(slide: pptxgen.Slide, spec: SlideSpec) {
  slide.addText("Thank you", {
    x: 0.5,
    y: 2.5,
    w: 6,
    h: 2,
    fontFace: FONT_HEAD,
    fontSize: 80,
    bold: true,
    color: BLACK,
  });
  slide.addText("Clear outcomes ahead", {
    x: 0.5,
    y: 4.5,
    w: 6,
    h: 0.5,
    fontFace: FONT_BODY,
    fontSize: 18,
    color: GREEN,
  });
  slide.addText("intellias.com", {
    x: 0.5,
    y: 7.0,
    w: 3,
    h: 0.3,
    fontFace: FONT_BODY,
    fontSize: 12,
    color: GRAY_500,
  });
  slide.addImage({
    path: ARTWORK[spec.artwork_variant ?? "green_purple"],
    x: 7.0,
    y: 0,
    w: 6.33,
    h: 7.5,
  });
}
