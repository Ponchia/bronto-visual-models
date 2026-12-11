import { readFileSync } from "node:fs";
const activeNotice = readFileSync(new URL("./privacy/active.html", import.meta.url), "utf8");
const startMarker = "<!-- audience-notice:start -->";
const endMarker = "<!-- audience-notice:end -->";

export function privacyNotice(html, enabled) {
  if (!enabled) return html;
  const start = html.indexOf(startMarker);
  const end = html.indexOf(endMarker);
  if (start < 0 || end <= start || html.indexOf(startMarker, start + 1) !== -1)
    throw new Error("Privacy template must contain one bounded notice region");
  return html.slice(0, start) + activeNotice + html.slice(end + endMarker.length);
}
