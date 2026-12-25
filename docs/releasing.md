# Releasing

## GitHub archive beta

Each beta is a GitHub Release containing the installable npm archive, and the
same bytes on npm as `latest` (see [npm registry](#npm-registry)).
Publishing a repository and publishing an npm registry version are separate
actions. Users need no npm login or token for either. The committed package lock records the archive's integrity.

1. Update `package.json` and `CHANGELOG.md` together. Never replace a released
   archive with different contents under the same version.
2. Qualify that commit with CI: Node 22/24, packed headless consumer, packed React
   consumer and desktop/mobile browser checks. Inspect retained screenshots.
3. Download `npm-package` from that exact successful run. Check its embedded
   `package.json` version and record the archive's SHA-256 and npm integrity.
4. Tag the qualified commit, create a prerelease, and attach the archive plus
   checksums. The release notes identify the source commit, CI run and limits.
5. Pin that archive in consumers, run their integration gates, and only then merge
   or deploy those consumers. A package release does not deploy Spatial.

The demo follows verified `main` and may include documented unreleased features.
The README labels these explicitly; never claim they exist in a previously
published immutable archive just because they work on the demo.

CI publishes the demo only after both package and browser jobs pass. The site is
built using the archive installed into an independent consumer, not workspace
aliases or direct imports back into Spatial.

## Opt-in automated archive releases

The `CI` workflow builds one `npm-package` artifact. Both Node versions and all
three packed browser lanes consume that archive and verify its SHA-256.
Local commands still pack the source by default. Setting `BVM_PACKAGE_DIRECTORY`
selects an existing archive directory. Missing, ambiguous, or mismatched input
fails instead of silently packing a replacement.

Automation stays off until a maintainer completes these prerequisites:

1. Merge the reviewed workflows onto `main`; retain the Node 22/24, Chromium,
   Firefox, WebKit and Published archive identity checks. Dependency Review
   rejects new dependencies with known high or critical vulnerabilities.
   CodeQL uses GitHub's configured default setup; there is no second scan workflow.
2. Create an active repository tag `ruleset` covering `refs/tags/v*` (or all tags),
   with update and deletion restrictions, no exclusions and no bypass actors.
   The publisher checks this through the API and refuses absent or unreadable rules.
3. Create the `github-release` environment with a required reviewer, disable
   administrator bypass, and select custom deployment policies with exactly one tag policy
   named `v0.1.0-beta.*`. The publisher verifies these protections. Self-review
   is allowed so a sole maintainer can approve their own tag run. Reviewers must
   check the source SHA, qualified run and package version before approving.
   Enable GitHub immutable releases in repository settings to lock published
   assets as well as tags. These settings are maintainer actions, not workflow actions.
4. Confirm GitHub artifact attestations are available for the public repository.
   Set the repository variable `ENABLE_BETA_RELEASES` to exactly `true` only after
   the environment and rules are ready. No registry login, secret, or npm account
   binding is used by this archive channel.

To release, update `package.json`, the root lockfile version and `CHANGELOG.md`
in a reviewed PR. After it reaches `main`, create a new tag exactly matching the
package, such as `v0.1.0-beta.6`. Only `v0.1.0-beta.N` tags qualify: development
suffixes, stable versions, branch events, forks, moved tags and commits outside
`main` cannot publish. Creating a tag is a separate maintainer action.

The tag run executes the complete CI matrix, including the existing public
distribution check. The release job requires every lane to succeed; skipped or
cancelled qualification does not pass. Tag runs never deploy Pages. After
environment approval, a fresh publisher downloads the tested artifact from the
same run, verifies the source/tag/version/checksum again, and signs provenance
using GitHub OIDC. It has no checkout, build, dependency installation, npm token
or package lifecycle script execution.

A sole maintainer approves their own tag runs: the maintainer decided on 30
October 2026 that `github-release` and `npm-publish` require Ponchia's review
without self-review prevention, as Bronto UI, Annotations and Layout do. The
approval stays a deliberate human step: check the source SHA, the qualified run
and the version before approving.

The publisher creates a draft, uploads the archive, `SHA256SUMS`,
`release-evidence.json` (source, run, SHA-256 and npm SHA-512 integrity), and
`provenance.sigstore.json`, then publishes a prerelease without changing `latest`.
It rechecks the tag before publication and verifies the anonymous public archive
download afterward. The publication response must also confirm immutable assets.
Reading the repository immutability setting requires administrative permission,
so it remains a maintainer setup check, not an added publisher token capability. The run summary and `beta-release-evidence` artifact retain
the result. Verify the signature independently after downloading the archive:

```sh
gh attestation verify ponchia-visual-models-0.1.0-beta.6.tgz --repo Ponchia/bronto-visual-models
```

`publication-receipt.json` records the accepted draft ID, acknowledged uploads
and publication response, including partial failures. The receipt is written
before checking the response, so a failed immutability check cannot hide an
already-published release. It does not prove that an unacknowledged API request
had no effect. Inspect the identified release and original tag before recovery.

Publication has several steps and no automatic rollback. An upload failure leaves a draft
for inspection; a public-download failure can occur after publication. Inspect
the run, release, and retained evidence before taking further action. Existing
releases are refused, including drafts: retries do not replace assets or blindly
resume. Keep published versions immutable; correct a bad beta in a new version.
Turning off `ENABLE_BETA_RELEASES` prevents future automated releases.

## Configuration verified on 24 October 2026

The repository now has an active `Protect release tags` rule for `refs/tags/v*`,
with update/deletion restrictions and no bypass actors. The `github-release`
environment requires Ponchia's review, prevents self-review, disallows
administrator bypass and permits only the `v0.1.0-beta.*` tag policy. Immutable
releases are enabled for future publications. Existing releases were not changed.

`ENABLE_BETA_RELEASES` remains explicitly `false`. Ponchia is currently the only
repository collaborator, so a tag run initiated by Ponchia cannot also be
approved by Ponchia. A separately authorized initiation/review path must be
settled before activation. No collaborator was added, tag created, approval
granted, archive signed or release published during this configuration work.
Until that path exists, betas use the manual GitHub archive steps above: an
independently reviewed version PR, CI on the exact merged commit, then a
maintainer-created tag and prerelease carrying that run's archive and checksums.

### Changed on 30 October 2026

The maintainer chose sole-maintainer self-approval. `github-release` still
requires Ponchia's review and disallows administrator bypass but no longer
prevents self-review, and the publisher guard no longer demands it. The new
`npm-publish` environment has the same reviewer, no administrator bypass and the
`v0.1.0-beta.*` tag policy. `ENABLE_BETA_RELEASES` is set to `true` once this
guard change is on `main`, so the next beta tag publishes the GitHub prerelease
and then npm, each after its environment approval.

## npm registry

Since 30 October 2026, CI publishes each automated beta archive to npm as
`@ponchia/visual-models`, since 25 December 2026 directly as `latest`. A
separate job then moves the other tags (see [dist-tags](#dist-tags)).

- `npm-publish` runs only after `release-archive` has published and verified the
  GitHub prerelease, under the same opt-in gate. It receives the same
  `npm-package` artifact, checks its SHA-256, package identity and that the
  version is new and may become `latest`, and publishes it with npm OIDC trusted publishing and provenance.
  It never checks out package source, installs dependencies or runs scripts.
- The publisher is the source-locked npm that Bronto UI, Annotations and Layout
  use: the unchanged npm 11.21.1 source pinned in `tooling/publisher/source.json`,
  its dependencies from `tooling/publisher/package-lock.json` (pinning patched
  `undici` and `ip-address`, plus `glob` 14.0.2 and `minimatch` 11.0.1
  through GHSA-referenced exact compatibility replacements), and a complete audit in the read-only
  `npm-publisher-readiness` job, which runs on every push and pull request, and
  again before publishing. Registry npm 11.21.1
  and 12.2.1 bundle Undici 6.29.0 with a high-severity advisory
  ([Bronto UI issue 234](https://github.com/Ponchia/bronto-ui/issues/234)), so the
  runner's npm never publishes. `npm run publisher:readiness` runs the same
  preparation locally and packs this package with it.
- `npm-verify-registry` has no publishing authority. It compares the registry's
  integrity and downloaded bytes with the archive and checks the `latest` tag and
  provenance attestation. It waits up to 20 minutes, because npm scans a new
  version before serving it. Rerun only that job after propagation delays; never
  publish a version twice.

Because these jobs follow `release-archive`, they run only while
`ENABLE_BETA_RELEASES` is `true`. The approval-path decision above therefore also
decides automated npm releases.

### npm prerequisites (maintainer actions)

1. Create the `npm-publish` environment with required reviewers and custom
   deployment policies limited to the `v0.1.0-beta.*` tag policy, matching
   `github-release`.
2. Bootstrap the first version (below). npm only trusts OIDC for an existing package.
3. Configure the trusted publisher with normal interactive account authentication:

| Setting           | Value                                 |
| ----------------- | ------------------------------------- |
| Provider          | GitHub Actions                        |
| Organization/user | `Ponchia`                             |
| Repository        | `bronto-visual-models`                |
| Workflow          | `ci.yml`                              |
| Environment       | `npm-publish`                         |
| Allowed actions   | Allow npm publish, Allow npm dist-tag |

The jobs live in `ci.yml` because npm matches the top-level workflow that runs
the publish, not a reusable workflow it calls. npm expires a new trusted
publisher 48 hours after creation unless a publish succeeds through it, so
recreate it only when a beta can be tagged within that window. The 30 October
entry expired unused (0.1.0-beta.8 reached npm by bootstrap) and was recreated
on 6 November 2026.

### Dist-tags

The release publishes a beta directly as `latest`, because npm appears to take a
package's README and description only from a publish that sets `latest` itself. npm
does not document this. Riscontro's betas had no README on npm while they were
published under `beta`, and 0.2.0-beta.8, published as `latest`, had one. The
maintainer decided this on 25 December 2026. The price: people can install a version while
`npm-verify-registry` still checks it. `npm-publish` refuses a beta once a stable
version exists, and any version that is not newer than all published ones.

The maintainer decided on 6 November 2026 that the release workflow owns the
dist-tags, so nobody moves them by hand. After `npm-verify-registry`, the
separately approved `npm-sync-dist-tags` job runs `scripts/sync-dist-tags.mjs`
with the same audited publisher, authenticated by the trusted publisher's
**Allow npm dist-tag** permission. It applies one policy:

- While the package has no stable version, `latest` follows the newest beta, so
  `npm install @ponchia/visual-models` receives it.
- `latest` never moves backwards, and never to a prerelease once a stable
  version exists.
- `beta` follows `latest` while that is a beta. Any other prerelease channel tag
  (`next`, `rc`, `alpha`, `canary`) below `latest` is removed. Other tags are
  never touched.

The job refuses a registry read that does not yet include the released version
and confirms the resulting tags before it succeeds. It never publishes. Rerun it
alone to reapply the policy; with nothing to change it is a no-op. `--dry-run`
prints the plan without changing anything.

### First publication

Done on 30 October 2026: 0.1.0-beta.7 was published this way from its GitHub
release archive (SHA-256 `8f5079f3…`). It has no provenance, and npm also pointed
`latest` at it because a new package needs one; the beta workflow never moves
`latest`. 0.1.0-beta.8, released on GitHub before automated releases were
enabled, reached npm the same way. The procedure also serves a fork or a newly
scoped package.

Publish an already released archive: it is qualified, attested and listed in its
release's `SHA256SUMS`, so npm and GitHub serve the same bytes. Use the
source-locked publisher, not a locally installed npm, and keep its login in a
throwaway config:

```sh
VERSION=0.1.0-beta.8   # an existing GitHub prerelease
TARBALL="$PWD/ponchia-visual-models-$VERSION.tgz"
gh release download "v$VERSION" -R Ponchia/bronto-visual-models \
  -p "ponchia-visual-models-$VERSION.tgz" -p SHA256SUMS
sha256sum -c SHA256SUMS
gh release verify-asset "v$VERSION" "$TARBALL" -R Ponchia/bronto-visual-models
PUBLISHER="$(mktemp -d)"
node scripts/source-publisher.mjs prepare "$PUBLISHER/npm"
node scripts/source-publisher.mjs audit "$PUBLISHER/npm" "$PUBLISHER/audit.json"
NPM_CLI="$PUBLISHER/npm/source/bin/npm-cli.js"
export npm_config_userconfig="$PUBLISHER/npmrc"
node "$NPM_CLI" login --auth-type=web --registry=https://registry.npmjs.org
node "$NPM_CLI" whoami --registry=https://registry.npmjs.org
node "$NPM_CLI" publish "$TARBALL" --ignore-scripts --access public --tag latest \
  --provenance=false --registry=https://registry.npmjs.org
node "$NPM_CLI" logout --registry=https://registry.npmjs.org
rm -rf "$PUBLISHER"
```

Complete browser and 2FA challenges interactively; never paste a password or token
into an issue, transcript or repository. A local bootstrap has no hosted
provenance; do not claim it does. Check `npm view @ponchia/visual-models dist-tags`
afterwards. Do not move dist-tags by hand to hide an unexpected state.

Changing a release channel must not create two independently edited source trees.
The public repository remains the sole owner of extracted algorithms.

## Development dependency exceptions

The documentation gate runs the markdownlint library directly against root,
`docs/` and `.github/` Markdown, including new untracked files, with
`.markdownlint.json` as its one configuration. This avoids the CLI's globbing
stack while retaining the existing rules and diagnostic format.

The development-only KaTeX 0.18.2 override applies under
`micromark-extension-math`. Revisit the override when the parent dependency
selects a fixed version itself. CI runs the documentation gate; none of these
packages is a core runtime dependency.

## Published distribution contract

`docs/distribution.json` identifies the last verified GitHub archive independently
of `package.json`. Keep the README and first-run guide on that version while a
new source candidate is in development. After publication, verify the exact
public bytes, update the manifest and run `node scripts/check-distribution.mjs --online`.
CI checks the public archive before publishing the demo. Release creation is confined
to the opt-in beta tag path. CI never silently substitutes source for an unavailable package.

`@types/node` stays on the reviewed 24.x development line while CI qualifies
Node 22 and 24. A types-only major update does not prove that Node 26 APIs work
on the supported runtime floor. Dependabot major bumps for this dependency are
deferred until the type/runtime support policy is deliberately reviewed.
