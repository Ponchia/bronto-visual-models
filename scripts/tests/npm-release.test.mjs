import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ci = readFileSync(new URL("../../.github/workflows/ci.yml", import.meta.url), "utf8");
const docs = readFileSync(new URL("../../docs/releasing.md", import.meta.url), "utf8");
const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
const job = (name, next) =>
  ci.slice(ci.indexOf(`  ${name}:\n`), next ? ci.indexOf(`  ${next}:\n`) : undefined);
const readiness = job("npm-publisher-readiness", "npm-publish");
const publish = job("npm-publish", "npm-verify-registry");
const verify = job("npm-verify-registry", "npm-sync-dist-tags");
const sync = job("npm-sync-dist-tags");
const sparse = (block) =>
  [...block.matchAll(/sparse-checkout: \|\n((?: {12}\S[^\n]*\n)+)/g)].map((m) =>
    m[1].trim().split(/\s+/),
  );
const publisherFiles = [
  "/scripts/source-publisher.mjs",
  "/scripts/extract-publisher-source.py",
  "/scripts/audit-publishing-tooling.mjs",
  "/tooling/publisher/",
];
const gate =
  "if: github.repository == 'Ponchia/bronto-visual-models' && github.event_name == 'push' && startsWith(github.ref, 'refs/tags/v') && vars.ENABLE_BETA_RELEASES == 'true'";

test("npm jobs run only on opted-in beta tags, after the verified GitHub release", () => {
  for (const block of [publish, verify, sync]) assert.ok(block.includes(gate));
  // The read-only audit runs on every change so publisher drift fails early.
  assert.doesNotMatch(readiness, /\n {4}if:/);
  assert.match(publish, /needs: \[package, release-archive, npm-publisher-readiness\]/);
  assert.match(verify, /needs: \[package, npm-publish\]/);
  assert.match(publish, /\^v0\\\.1\\\.0-beta\\\.\(0\|\[1-9\]\[0-9\]\*\)\$/);
  assert.doesNotMatch(publish, /continue-on-error:|always\(\)/);
});

test("only the audited source-locked publisher reaches OIDC, never the runner npm", () => {
  assert.match(readiness, /permissions:\n\s+contents: read\n/);
  assert.doesNotMatch(
    readiness,
    /id-token:|: write|environment:|secrets\.|\bnpm (?:install|ci|publish)\b/,
  );
  assert.match(
    readiness,
    /node scripts\/source-publisher\.mjs prepare "\$RUNNER_TEMP\/vm-publisher"/,
  );
  assert.match(
    readiness,
    /node scripts\/source-publisher\.mjs audit "\$RUNNER_TEMP\/vm-publisher"/,
  );
  assert.deepEqual(sparse(readiness), [publisherFiles]);
  assert.match(publish, /environment: npm-publish\n/);
  assert.match(publish, /permissions:\n\s+contents: read\n\s+id-token: write\n/);
  assert.deepEqual(
    sparse(publish),
    [[...publisherFiles, "/scripts/sync-dist-tags.mjs"]],
    "The OIDC job checks out publisher tooling and the tag policy only",
  );
  assert.equal(publish.match(/actions\/checkout@/g)?.length, 1);
  assert.match(publish, /source-publisher\.mjs compatibility/);
  assert.ok(
    publish.indexOf("source-publisher.mjs compatibility") <
      publish.indexOf('publisher-cli.cjs" publish'),
  );
  assert.match(publish, /path: publisher\n/);
  assert.ok(
    publish.indexOf("source-publisher.mjs audit") < publish.indexOf('publisher-cli.cjs" publish'),
    "audit before publish",
  );
  assert.match(
    publish,
    /node "\$RUNNER_TEMP\/vm-publisher\/publisher-cli\.cjs" publish "\.\/\$ARCHIVE" --ignore-scripts --provenance --access public --tag latest/,
  );
  assert.doesNotMatch(publish, /^\s*npm (?:publish|ci|install)\b|node scripts\//m);
  assert.doesNotMatch(ci, /NODE_AUTH_TOKEN|NPM_TOKEN|--tag beta/);
  assert.equal(pkg.scripts["publisher:readiness"], "node scripts/source-publisher.mjs readiness");
});

test("npm receives exactly the archive the release verified, then a read-only check", () => {
  assert.match(publish, /name: npm-package\n\s+path: candidate/);
  assert.match(publish, /EXPECTED_SHA256: \$\{\{ needs\.package\.outputs\.sha256 \}\}/);
  assert.match(
    publish,
    /test "\$\(sha256sum "\$archive" \| cut -d' ' -f1\)" = "\$EXPECTED_SHA256"/,
  );
  assert.match(publish, /is not bootstrapped on npm/);
  assert.match(publish, /This version already exists in npm/);
  assert.match(verify, /permissions:\n\s+contents: read\n/);
  assert.doesNotMatch(verify, /id-token:|environment:|npm-cli\.js|npm publish/);
  assert.match(verify, /dist\?\.integrity !== integrity/);
  assert.match(verify, /\["dist-tags"\]\?\.latest !== version/);
  assert.match(verify, /dist\?\.attestations\?\.provenance/);
});

test("the publish job refuses a beta that must not become latest", (t) => {
  const guard = publish.match(/ +VERSIONS="[\s\S]*?\n +'\n/)?.[0];
  assert.ok(guard);
  const directory = mkdtempSync(join(tmpdir(), "visual-models-latest-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  // The job runs inside candidate/, beside the checked-out publisher/.
  mkdirSync(join(directory, "candidate"));
  symlinkSync(fileURLToPath(new URL("../..", import.meta.url)), join(directory, "publisher"));
  const run = (versions) => {
    writeFileSync(join(directory, "npm-versions.json"), JSON.stringify(versions));
    return spawnSync("bash", ["-c", `set -euo pipefail\n${guard}`], {
      cwd: join(directory, "candidate"),
      env: { PATH: process.env.PATH, RUNNER_TEMP: directory, version: "0.1.0-beta.9" },
      encoding: "utf8",
    });
  };
  for (const versions of ["0.1.0-beta.8", ["0.0.0-stage", "0.1.0-beta.8"]]) {
    const allowed = run(versions);
    assert.equal(allowed.status, 0, allowed.stderr);
  }
  assert.match(run(["0.0.9", "0.1.0-beta.8"]).stderr, /stable version exists/);
  assert.match(run(["0.1.0-beta.10"]).stderr, /already published/);
});

test("the registry check waits for a scanned version and its archive, not for real faults", (t) => {
  const reads = verify.match(/ +deadline=\$\(\(SECONDS[\s\S]*?\n {10}done\n/)?.[0];
  assert.ok(reads);
  const directory = mkdtempSync(join(tmpdir(), "visual-models-registry-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  mkdirSync(join(directory, "registry"));
  const run = (failure) =>
    spawnSync(
      "bash",
      [
        "-c",
        `set -euo pipefail
        exec 3>&1
        attempt=0
        sleep() { attempt=$((attempt + 1)); }
        npm() {
          echo "$1" >&3
          case "$1:$attempt" in
            view:0) echo "npm error code E404" >&2; return 1 ;;
            view:*) echo "{}" ;;
            pack:1) echo "npm error code $FAILURE" >&2; return 1 ;;
            pack:2) return 0 ;;
          esac
        }
        ${reads}`,
      ],
      {
        env: {
          PATH: process.env.PATH,
          RUNNER_TEMP: directory,
          VERSION: "0.1.0-beta.9",
          FAILURE: failure,
        },
        encoding: "utf8",
        timeout: 5000,
      },
    );
  for (const failure of ["E404", "ETARGET"]) {
    const delayed = run(failure);
    assert.equal(delayed.status, 0, delayed.stderr);
    assert.deepEqual(delayed.stdout.match(/^(view|pack)$/gm), [
      "view",
      "view",
      "pack",
      "view",
      "pack",
    ]);
  }
  const broken = run("EINTEGRITY");
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, /EINTEGRITY/);
});

test("the bootstrap and trusted publisher are documented with the source-locked npm", () => {
  assert.match(docs, /## npm registry/);
  assert.match(docs, /node scripts\/source-publisher\.mjs prepare/);
  assert.match(
    docs,
    /"\$NPM_CLI" publish "\$TARBALL" --ignore-scripts --access public --tag latest/,
  );
  assert.match(docs, /--provenance=false/);
  assert.match(docs, /\|\s*Workflow\s*\|\s*`ci\.yml`\s*\|/);
  assert.match(docs, /\|\s*Environment\s*\|\s*`npm-publish`\s*\|/);
});

test("dist-tags follow the policy in a separately approved OIDC job that never publishes", () => {
  assert.match(sync, /needs: \[npm-publish, npm-verify-registry\]/);
  assert.match(sync, /environment: npm-publish\n/);
  assert.match(sync, /permissions:\n\s+contents: read\n\s+id-token: write\n/);
  assert.match(sync, /group: npm-beta-release\n/);
  assert.deepEqual(
    sparse(sync),
    [[...publisherFiles, "/scripts/sync-dist-tags.mjs"]],
    "Publisher tooling and the tag policy only",
  );
  assert.equal(sync.match(/actions\/checkout@/g)?.length, 1);
  assert.match(
    sync,
    /node publisher\/scripts\/source-publisher\.mjs prepare "\$RUNNER_TEMP\/vm-publisher"/,
  );
  assert.match(
    sync,
    /node publisher\/scripts\/source-publisher\.mjs audit "\$RUNNER_TEMP\/vm-publisher"/,
  );
  const audit = sync.indexOf("source-publisher.mjs audit");
  assert.ok(
    audit >= 0 && audit < sync.indexOf("sync-dist-tags.mjs --package"),
    "audit before OIDC",
  );
  assert.match(
    sync,
    /node publisher\/scripts\/sync-dist-tags\.mjs --package @ponchia\/visual-models --version "\$VERSION"/,
  );
  assert.match(sync, /--npm-cli "\$RUNNER_TEMP\/vm-publisher\/source\/bin\/npm-cli\.js"/);
  assert.doesNotMatch(
    sync,
    /npm-cli\.js" publish|\bnpm (?:publish|install|ci)\b|continue-on-error:|always\(\)|secrets\.|contents: write/,
  );
  assert.match(docs, /Allow npm dist-tag/);
});
