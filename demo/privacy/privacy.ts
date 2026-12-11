import { createAudienceMeasurement, AUDIENCE_LABELS } from "../audience-client.js";
import config from "../audience-config.json";

const audience = createAudienceMeasurement(config);
const host = document.getElementById("audience-preference");
if (host) audience.attachControl(host, AUDIENCE_LABELS);
// This notice is deliberately outside the pageview allowlist.
window.addEventListener("pagehide", () => audience.destroy(), { once: true });
