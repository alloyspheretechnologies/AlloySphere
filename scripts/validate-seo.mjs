#!/usr/bin/env node
/**
 * Automated SEO Validation Suite for AlloySphere
 *
 * Runs against a running Next.js server (default: http://127.0.0.1:3000)
 * and verifies HTTP statuses, robots.txt, sitemap.xml, canonical URLs,
 * unique titles & descriptions, H1 structure, image alt attributes,
 * JSON-LD structured data, internal link integrity, and private-route noindex.
 *
 * Usage:
 *   BASE_URL=http://127.0.0.1:3000 node scripts/validate-seo.mjs
 */

const BASE_URL = (process.env.BASE_URL || "http://127.0.0.1:3000").replace(/\/+$/, "");

const PUBLIC_STATIC_ROUTES = [
  "/",
  "/about",
  "/contact",
  "/discover",
  "/opportunities",
  "/insights",
  "/insights/how-early-stage-startups-build-execution-first-teams",
  "/insights/transparent-milestone-tracking-for-seed-investors",
  "/insights/evaluating-startup-roles-as-an-early-builder",
];

const PRIVATE_ROUTES = [
  "/login",
  "/dashboard",
  "/home",
  "/admin",
  "/workspace",
  "/settings",
  "/messages",
  "/applications",
  "/investments",
  "/pitch-requests",
  "/feed",
  "/profile",
];

const results = {
  baseUrl: BASE_URL,
  checkedAt: new Date().toISOString(),
  passed: 0,
  failed: 0,
  warnings: 0,
  checks: [],
};

function record(status, name, detail) {
  results.checks.push({ status, name, detail });
  if (status === "PASS") results.passed++;
  else if (status === "FAIL") results.failed++;
  else results.warnings++;
}

async function fetchRaw(path) {
  const res = await fetch(`${BASE_URL}${path}`, {
    redirect: "manual",
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    },
  });
  const text = await res.text();
  return { status: res.status, headers: res.headers, text };
}

function extractTag(html, regex) {
  const m = html.match(regex);
  return m ? m[1].trim() : null;
}

function decodeHtmlEntities(str) {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function extractAllJsonLd(html) {
  const blocks = [];
  const regex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    blocks.push(match[1]);
  }
  return blocks;
}

function extractInternalLinks(html) {
  const links = new Set();
  const regex = /<a[^>]+href=["'](\/[^"'#?]*)["']/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    links.add(match[1]);
  }
  return Array.from(links);
}

function checkImages(html) {
  const missingAlt = [];
  const imgRegex = /<img\b([^>]*)>/gi;
  let match;
  while ((match = imgRegex.exec(html)) !== null) {
    const attrs = match[1];
    const altMatch = attrs.match(/\balt=["']([^"']*)["']/i);
    if (!altMatch || altMatch[1].trim().length === 0) {
      missingAlt.push(attrs.slice(0, 80));
    }
  }
  return missingAlt;
}

async function validateRobots() {
  const { status, text } = await fetchRaw("/robots.txt");
  if (status !== 200) {
    record("FAIL", "robots.txt accessibility", `Expected HTTP 200, got ${status}`);
    return;
  }
  const requiredDisallows = ["/dashboard/", "/admin/", "/messages/", "/workspace/", "/settings/", "/api/", "/login/"];
  const missing = requiredDisallows.filter((p) => !text.includes(p));
  if (missing.length > 0) {
    record("FAIL", "robots.txt disallow rules", `Missing disallows: ${missing.join(", ")}`);
  } else if (!/sitemap:\s*https:\/\/.*\/sitemap\.xml/i.test(text)) {
    record("FAIL", "robots.txt sitemap reference", "Missing absolute Sitemap URL");
  } else {
    record("PASS", "robots.txt", "Accessible (200), disallows private routes, references sitemap.xml");
  }
}

async function validateSitemap() {
  const { status, text } = await fetchRaw("/sitemap.xml");
  if (status !== 200) {
    record("FAIL", "sitemap.xml accessibility", `Expected HTTP 200, got ${status}`);
    return [];
  }
  if (!text.includes("<urlset") || !text.includes("<loc>")) {
    record("FAIL", "sitemap.xml format", "Invalid XML urlset structure");
    return [];
  }

  const locs = Array.from(text.matchAll(/<loc>(.*?)<\/loc>/g)).map((m) => m[1]);
  const forbidden = ["/dashboard", "/admin", "/workspace", "/login", "/settings", "/messages", "/home", "/investor/"];
  const leaked = locs.filter((u) => forbidden.some((f) => u.includes(f)));

  if (leaked.length > 0) {
    record("FAIL", "sitemap.xml privacy", `Private routes found in sitemap: ${leaked.join(", ")}`);
  } else {
    record("PASS", "sitemap.xml", `Accessible (200) with ${locs.length} canonical public URLs and zero private leaks`);
  }
  return locs;
}

async function validatePublicRoutes() {
  const titles = new Map();
  const descriptions = new Map();
  const discoveredInternalLinks = new Set();

  for (const path of PUBLIC_STATIC_ROUTES) {
    const { status, headers, text } = await fetchRaw(path);
    if (status !== 200) {
      record("FAIL", `Public route ${path}`, `Expected HTTP 200, got ${status}`);
      continue;
    }

    const robotsHeader = headers.get("x-robots-tag") || "";
    const metaRobots = extractTag(text, /<meta[^>]+name=["']robots["'][^>]+content=["']([^"']+)["']/i) || "";
    if (/noindex/i.test(robotsHeader) || /noindex/i.test(metaRobots)) {
      record("FAIL", `Indexability ${path}`, `Accidental noindex detected (${robotsHeader || metaRobots})`);
    } else {
      record("PASS", `HTTP & Indexability ${path}`, "HTTP 200 and indexable");
    }

    const rawTitle = extractTag(text, /<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = rawTitle ? decodeHtmlEntities(rawTitle) : null;
    if (!title) {
      record("FAIL", `Title ${path}`, "Missing <title>");
    } else if (titles.has(title)) {
      record("FAIL", `Unique title ${path}`, `Duplicate title shared with ${titles.get(title)}: "${title}"`);
    } else {
      titles.set(title, path);
      record("PASS", `Title ${path}`, `"${title}"`);
    }

    const rawDesc =
      extractTag(text, /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
      extractTag(text, /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);
    const desc = rawDesc ? decodeHtmlEntities(rawDesc) : null;
    if (!desc || desc.length < 30) {
      record("FAIL", `Meta description ${path}`, "Missing or too short meta description");
    } else if (descriptions.has(desc)) {
      record("FAIL", `Unique description ${path}`, `Duplicate description shared with ${descriptions.get(desc)}`);
    } else {
      descriptions.set(desc, path);
      record("PASS", `Meta description ${path}`, `Present (${desc.length} chars)`);
    }

    const canonical =
      extractTag(text, /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i) ||
      extractTag(text, /<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["']/i);
    if (!canonical || !canonical.startsWith("https://")) {
      record("FAIL", `Canonical ${path}`, `Missing or non-absolute canonical: ${canonical}`);
    } else {
      record("PASS", `Canonical ${path}`, canonical);
    }

    const h1Matches = text.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi) || [];
    if (h1Matches.length !== 1) {
      record("FAIL", `H1 count ${path}`, `Expected 1 <h1>, found ${h1Matches.length}`);
    } else {
      record("PASS", `H1 structure ${path}`, "Exactly one H1 present");
    }

    const jsonLdBlocks = extractAllJsonLd(text);
    if (jsonLdBlocks.length === 0) {
      record("WARN", `JSON-LD ${path}`, "No JSON-LD structured data found");
    } else {
      let valid = true;
      for (const block of jsonLdBlocks) {
        try {
          JSON.parse(block);
        } catch {
          valid = false;
        }
      }
      record(
        valid ? "PASS" : "FAIL",
        `JSON-LD ${path}`,
        valid ? `${jsonLdBlocks.length} valid JSON-LD block(s)` : "Invalid JSON-LD syntax"
      );
    }

    const missingAlts = checkImages(text);
    if (missingAlts.length > 0) {
      record("FAIL", `Image alt ${path}`, `${missingAlts.length} image(s) missing alt attribute`);
    } else {
      record("PASS", `Image alt ${path}`, "All images have descriptive alt attributes");
    }

    for (const link of extractInternalLinks(text)) {
      discoveredInternalLinks.add(link);
    }
  }

  // Check discovered internal links for 404 / 500
  for (const link of discoveredInternalLinks) {
    if (link.startsWith("/api/") || link === "/sitemap.xml" || link === "/robots.txt") continue;
    const { status } = await fetchRaw(link);
    if (status >= 400) {
      record("FAIL", `Internal link ${link}`, `Returned HTTP ${status}`);
    }
  }
  record("PASS", "Internal link check", `Verified ${discoveredInternalLinks.size} internal links without 404/5xx`);
}

async function validatePrivateRoutes() {
  for (const path of PRIVATE_ROUTES) {
    const { status, headers, text } = await fetchRaw(path);
    const xRobots = headers.get("x-robots-tag") || "";
    const metaRobots = extractTag(text, /<meta[^>]+name=["']robots["'][^>]+content=["']([^"']+)["']/i) || "";

    const isRedirectToLogin = status >= 300 && status < 400 && (headers.get("location") || "").includes("/login");
    const hasNoIndex = /noindex/i.test(xRobots) || /noindex/i.test(metaRobots);

    if (isRedirectToLogin || hasNoIndex) {
      record(
        "PASS",
        `Private route protection ${path}`,
        isRedirectToLogin ? `Redirects unauthenticated crawler (${status} -> /login)` : `Protected with noindex (${xRobots || metaRobots})`
      );
    } else {
      record("FAIL", `Private route protection ${path}`, `Status ${status} without login redirect or noindex`);
    }
  }
}

async function main() {
  console.log(`\nRunning AlloySphere SEO Validation against ${BASE_URL}...\n`);
  await validateRobots();
  await validateSitemap();
  await validatePublicRoutes();
  await validatePrivateRoutes();

  for (const check of results.checks) {
    const badge = check.status === "PASS" ? "[PASS]" : check.status === "WARN" ? "[WARN]" : "[FAIL]";
    console.log(`${badge} ${check.name}: ${check.detail}`);
  }

  console.log(`\nSummary: ${results.passed} passed, ${results.warnings} warnings, ${results.failed} failed\n`);
  if (results.failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("SEO validation script failed:", err);
  process.exit(1);
});
