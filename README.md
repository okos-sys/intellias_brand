# Intellias Brand Tool

AI-powered generator for on-brand business assets — text, presentations, and banners — grounded in the Intellias brand guidelines.

**Stack:** Single-file HTML frontend + Cloudflare Pages Functions backend. One repo, one deployment.

---

## Files in this repo

| File | Purpose |
|---|---|
| `index.html` | The entire frontend in one file. No build step. |
| `functions/api/generate.js` | Cloudflare Pages Function — handles auth, calls Anthropic, returns content. |
| `brand.md` | **The source of truth for brand voice.** Fed to Claude on every generation. Edit this to improve output quality. |
| `palette.json` | Brand colors and typography in structured form (reference only — values are hardcoded where used). |
| `How we describe Intellias.pdf` | Original reference file. |
| `Intellias Brand Design Guidelines.png` | Original reference file. |
| `Intellias tone of voice.pdf` | Original reference file. |
| `Linkedin_personal_profile_cover.png` | Original reference file. |
| `Presentation template.pdf` | Original reference file. |
| `Templates and materials.pdf` | Original reference file. |
| `The Intellias brand.pdf` | Original reference file. |

---

## Deployment to Cloudflare Pages

### Step 1 — Connect Cloudflare Pages to this repo

1. Open the Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**
2. Authorize Cloudflare to access your GitHub if you haven't already, then select `okos-sys/intellias_brand`
3. Build settings:
   - **Framework preset:** `None`
   - **Build command:** *leave empty*
   - **Build output directory:** `/`
4. Click **Save and Deploy**

Cloudflare will publish the site to a URL like `https://intellias-brand.pages.dev` within ~30 seconds.

### Step 2 — Set environment variables

In the Pages project → **Settings** → **Environment variables** → **Production** (also add to **Preview** if you want preview deployments to work):

| Variable | Value | Type |
|---|---|---|
| `ANTHROPIC_API_KEY` | Your Anthropic API key (starts with `sk-ant-...`) | **Encrypted** |
| `SHARED_PASSWORD` | Password(s) for users. Single: `MyPassword123`. Multiple (comma-separated): `alice-pwd,bob-pwd,carol-pwd` | **Encrypted** |
| `BRAND_MD_URL` | `https://raw.githubusercontent.com/okos-sys/intellias_brand/main/brand.md` | Plaintext |

### Step 3 — Retry the deployment

Go to **Deployments** → click the latest deployment → **Retry deployment**. The Function picks up the env vars only on a fresh build.

### Step 4 — Test

Open `https://intellias-brand.pages.dev`, enter the password, and try generating a LinkedIn post.

---

## How it works

```
Browser (index.html)
  │  POST /api/generate  with X-Auth-Password header
  ▼
Pages Function (functions/api/generate.js)
  │  1. Verify password against SHARED_PASSWORD
  │  2. Fetch brand.md from GitHub (cached 1 hour)
  │  3. Build system prompt = brand.md + output-type rules
  │  4. POST to api.anthropic.com with ANTHROPIC_API_KEY
  ▼
Returns content (text string or structured JSON)
  ▼
Browser renders preview, lets user iterate or download
  - Text → .txt file
  - Presentation → .pptx generated client-side via pptxgenjs
  - Banner → .json spec (v1)
```

---

## Updating brand guidelines

The brand.md file is the single point of control over output quality.

**To change wording, tone rules, descriptions, color codes, etc.:**

1. Edit `brand.md` on GitHub (or push a change via git)
2. The Pages Function caches `brand.md` for 1 hour, so changes take effect within an hour
3. For immediate effect: trigger a redeploy (Cloudflare dashboard → Deployments → Retry latest)

No code changes, no rebuilds. Just edit and commit.

---

## Customization

### Change which Claude model to use
In `functions/api/generate.js`, edit the `ANTHROPIC_MODEL` constant at the top.

### Add a new output type
1. Add a new `build<Type>Prompt` function in `functions/api/generate.js`
2. Add a route handler in the `onRequest` switch
3. Add a form in `index.html` (search for `renderTextForm` as a template) and wire it into the type selector

### Per-user passwords
Already supported. Set `SHARED_PASSWORD` to a comma-separated list. To rotate a password, just edit the env var.

### Custom domain
Cloudflare Pages → your project → **Custom domains** → **Set up a custom domain**. Point a subdomain like `brand.intellias.com` at the Pages project.

---

## Local development

```bash
npm install -g wrangler
git clone https://github.com/okos-sys/intellias_brand
cd intellias_brand

# Run locally with secrets via env vars
ANTHROPIC_API_KEY=sk-ant-... \
SHARED_PASSWORD=test123 \
BRAND_MD_URL=https://raw.githubusercontent.com/okos-sys/intellias_brand/main/brand.md \
wrangler pages dev . --compatibility-date=2026-05-01
```

Open `http://localhost:8788` and use password `test123`.

---

## Costs

For ~50 generations/day across 10 users:
- **Anthropic API:** ~$30–80/month depending on output length
- **Cloudflare Pages:** free tier covers everything
- **Cloudflare Pages Functions:** 100k invocations/day free

Set a hard monthly spending cap in the Anthropic console as a backstop in case the password leaks.

---

## Known limitations (v1)

- **Banner output is a JSON spec, not an image.** Claude picks the headline, artwork variant, and layout. Rendering to PNG/SVG with the actual abstract artwork is v2.
- **PPTX uses Helvetica, not Intellias Bold.** The proprietary font isn't embedded. Two ways to fix later: (a) distribute the font via corporate IT and rely on user machines having it, or (b) embed the .ttf in pptxgenjs.
- **PPTX title/thank-you slides use a solid green block where the abstract artwork should be.** To wire in the real artwork: upload the artwork PNGs to this repo and replace the `addShape("rect"...)` calls in `index.html` (search for `renderTitleSlide` and `renderThankYouSlide`) with `addImage` calls pointing to the raw GitHub URLs.
- **No saved history.** Each session is self-contained. Add D1 or R2 storage later if needed.
- **Single shared session per browser tab.** Login persists via sessionStorage but doesn't sync across tabs.

---

## Security

- The Anthropic API key only exists server-side in the Pages Function environment. It's never sent to the browser.
- The shared password ships in the browser's `X-Auth-Password` header — visible to anyone with the URL and devtools. This is "obscurity, not security." Don't share the URL externally, and the Anthropic monthly cap is your real safety net.
- Cloudflare provides per-project rate limiting — enable it in Settings if you want a hard cap per IP.
