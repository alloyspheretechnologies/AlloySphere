# Google Search Console & SEO Operations Guide for AlloySphere

Domain: `https://alloysphere.online`

## 1. Domain Verification

AlloySphere supports the HTML meta tag verification method without hardcoding any verification tokens in source code.

### Option A: HTML Meta Tag Verification (Built-In)

1. Open [Google Search Console](https://search.google.com/search-console) and add a **URL prefix** property for `https://alloysphere.online`.
2. Choose **HTML tag** under verification methods and copy only the `content="..."` token value (not the full `<meta>` tag).
3. In your **Vercel Project Settings -> Environment Variables**, set:
   - `NEXT_PUBLIC_APP_URL` = `https://alloysphere.online`
   - `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` = `<your-token-value>`
   (Or set `GOOGLE_SITE_VERIFICATION` for server-only injection during SSR.)
4. Redeploy the application so `app/layout.tsx` outputs `<meta name="google-site-verification" content="..." />` in the `<head>`.
5. Return to Google Search Console and click **Verify**.

### Option B: DNS TXT Verification (Recommended for Whole-Domain Coverage)

1. In Google Search Console, add a **Domain** property for `alloysphere.online`.
2. Copy the provided `google-site-verification=...` TXT record.
3. Add the TXT record at your DNS provider (e.g., Cloudflare / Vercel DNS / registrar) for `@` (`alloysphere.online`).
4. Wait for DNS propagation and click **Verify**.

## 2. Submitting the Sitemap

1. Confirm `https://alloysphere.online/sitemap.xml` returns HTTP `200` and `https://alloysphere.online/robots.txt` references it.
2. In Google Search Console, open **Indexing -> Sitemaps**.
3. Enter `sitemap.xml` in **Add a new sitemap** and click **Submit**.
4. Verify the status reads **Success** and discovered URLs match your public routes (`/`, `/discover`, `/opportunities`, `/insights`, `/about`, `/contact`, and active public startup/opportunity/opted-in-talent URLs).

## 3. Monitoring Indexing & Crawl Errors

- **Pages Report (Indexing -> Pages)**: Monitor *Indexed* vs. *Not indexed* counts. Confirm private routes (`/home`, `/workspace`, `/admin`, `/login`, `/settings`, `/messages`, `/investor/*`) stay excluded and never appear in *Indexed*.
- **URL Inspection Tool**: Test key public pages (`/`, `/discover`, `/opportunities`, `/startup/<slug>`) using **Test Live URL** to confirm Googlebot sees rendered HTML content, canonical `<link>`, `<h1>`, and valid JSON-LD.
- **Rich Results & Enhancements**: Check **Breadcrumbs**, **Job Postings**, and **Articles** reports in Search Console for structured data warnings.
- **Core Web Vitals Report**: Track field LCP (<= 2.5s), INP (<= 200ms), and CLS (<= 0.1) across mobile and desktop.

## 4. Database Migration Note for Public Discovery

To allow anonymous SSR reads for public active startups, open opportunities, public startup updates, and explicit talent opt-in (`is_public`), apply the additive migration:

- `supabase/migrations/20261202000033_seo_public_access.sql`
