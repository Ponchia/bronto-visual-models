import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import test from "node:test";
import { privacyNotice } from "../../demo/privacy-notice.mjs";

const html = readFileSync(new URL("../../demo/index.html", import.meta.url), "utf8");
const sitemap = readFileSync(new URL("../../demo/public/sitemap.xml", import.meta.url), "utf8");
const canonical = "https://docs.zeno.observer/bronto-visual-models/";

test("GitHub Pages demo has one canonical, social sharing identity, and matching sitemap", () => {
  const matches = [...html.matchAll(/rel="canonical" href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(matches, [canonical]);
  assert.match(html, /<meta name="description"/);
  assert.match(html, /<html lang="en">/);
  assert.match(
    html,
    /<meta property="og:url" content="https:\/\/docs.zeno.observer\/bronto-visual-models\/"/,
  );
  assert.match(html, /<meta name="robots" content="index, follow"/);
  assert.match(
    html,
    /<link rel="sitemap" type="application\/xml" href="\/bronto-visual-models\/sitemap.xml"/,
  );
  assert.match(sitemap, /<urlset\b/);
  assert.deepEqual(
    [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]),
    [canonical, canonical + "architecture/", canonical + "timeline/", canonical + "privacy/"],
  );
  const privacy = readFileSync(new URL("../../demo/privacy/index.html", import.meta.url), "utf8");
  assert.deepEqual(
    [...privacy.matchAll(/rel="canonical" href="([^\"]+)"/g)].map((m) => m[1]),
    [canonical + "privacy/"],
  );
});

test("worked examples have independent URLs and lead back to the corresponding editor", () => {
  const app = readFileSync(new URL("../../demo/main.tsx", import.meta.url), "utf8");
  for (const slug of ["architecture", "timeline"]) {
    const page = readFileSync(new URL(`../../demo/${slug}/index.html`, import.meta.url), "utf8");
    for (const home of [html, app]) assert.ok(home.includes(`href="./${slug}/"`));
    assert.deepEqual(
      [...page.matchAll(/rel="canonical" href="([^"]+)"/g)].map((m) => m[1]),
      [canonical + slug + "/"],
    );
    assert.match(page, /<h1>[^<]+<\/h1>/);
    assert.match(page, /<meta name="description" content="[^"]+"/);
    assert.ok(page.includes(`href="../#${slug}"`));
    assert.ok(app.includes(`id="${slug}"`));
    assert.doesNotMatch(page, /<script\b/);
  }
});

test("structured data identifies open source, not a host-only integration claim", () => {
  const block = html.match(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/);
  assert.ok(block);
  const schema = JSON.parse(block[1]);
  assert.equal(schema["@type"], "SoftwareSourceCode");
  assert.equal(schema.codeRepository, "https://github.com/Ponchia/bronto-visual-models");
  assert.equal(schema.url, canonical);
  assert.equal(schema.programmingLanguage, "TypeScript");
  assert.match(schema.license, /MIT/);
});

test("demo/public is the sole portable source for sitemap build assets", () => {
  assert.equal(existsSync(new URL("../../demo/public/sitemap.xml", import.meta.url)), true);
});

test("the initial privacy HTML matches the same activation flag as the collector", () => {
  const template = readFileSync(new URL("../../demo/privacy/index.html", import.meta.url), "utf8");
  const inactive = privacyNotice(template, false);
  const active = privacyNotice(template, true);
  assert.equal(inactive, template);
  assert.match(inactive, /does not currently collect visitor statistics/);
  assert.doesNotMatch(active, /does not currently collect visitor statistics/);
  assert.match(active, /Intermediate observations are removed after daily aggregation/);
  assert.match(active, /preceding 23 months/);
  assert.match(active, /21 additional days/);
  assert.match(active, /id="audience-preference"/);
  assert.match(active, /script type="module" src="\.\/privacy\.ts"/);
  assert.throws(() => privacyNotice("<main>unqualified template</main>", true));
});

test("initial HTML contains the visible product overview before JavaScript runs", () => {
  const body = html.match(/<body>([\s\S]*?)<\/body>/)?.[1];
  assert.ok(body);
  assert.match(body, /<div id="root">\s*<main>/);
  assert.match(
    body,
    /<h1>[\s\S]*?Visual tools with depth\.[\s\S]*?Built for their subject\.[\s\S]*?<\/h1>/,
  );
  assert.match(body, /Explore architecture, work with timelines and inspect data/);
  assert.match(body, /Typed models and guarded operations/);
  assert.match(body, /href="https:\/\/github\.com\/Ponchia\/bronto-visual-models#readme"/);
  assert.match(body, /href="\.\/privacy\/"/);
});
