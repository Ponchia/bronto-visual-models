import { resolve } from "node:path";
import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { privacyNotice } from "./privacy-notice.mjs";

const root = import.meta.dirname;
const privacyEntry = resolve(root, "privacy/index.html");
const audienceConfig = JSON.parse(readFileSync(resolve(root, "audience-config.json"), "utf8"));

export default defineConfig({
  input: {
    main: resolve(root, "index.html"),
    architecture: resolve(root, "architecture/index.html"),
    timeline: resolve(root, "timeline/index.html"),
    privacy: privacyEntry,
  },
  plugins: [
    {
      name: "audience-privacy-notice",
      transformIndexHtml(html, context) {
        return context.filename === privacyEntry
          ? privacyNotice(html, audienceConfig.enabled)
          : html;
      },
    },
  ],
});
