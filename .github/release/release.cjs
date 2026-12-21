"use strict";

const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");

const PROJECT_VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
/** Pattern for complete semantic versions, including optional prerelease and build metadata. */
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;
const ARTIFACT_NAME = "release-build.tar.gz";

/**
 * Reject a version whose release tag already exists.
 * @param {object} github Authenticated GitHub client.
 * @param {string} owner Repository owner.
 * @param {string} repo Repository name.
 * @param {string} version Valid release version.
 * @returns {Promise<void>} Resolves when the tag is available.
 * @throws {Error} If the tag exists or the API request fails.
 */
async function assertTagUnused(github, owner, repo, version) {
  const ref = await findTag(github, owner, repo, version);
  if (ref !== null) throw new Error(`Release tag v${version} already exists.`);
}

/**
 * Validate the release version and the lockfile against the base branch.
 * @param {object|null} base Base package, or null when it does not yet exist.
 * @param {object} current Current package.
 * @param {object} lock Current package lock.
 * @returns {string} The validated project version.
 * @throws {Error} If the version is invalid, unchanged, or inconsistent.
 */
function checkVersions(base, current, lock) {
  const version = current?.version;
  if (typeof version !== "string" || !PROJECT_VERSION.test(version)) {
    throw new Error("The project version must be a stable semantic version without build metadata.");
  }
  if (base !== null && (typeof base?.version !== "string" || !PROJECT_VERSION.test(base.version))) {
    throw new Error("The base project version must be a stable semantic version without build metadata.");
  }
  if (base?.version === version) {
    throw new Error("Change the project version before merging into a full-release branch.");
  }
  if (lock?.packages?.[""]?.version !== version ||
      (lock.version !== undefined && lock.version !== version)) {
    throw new Error("The package lock version must match the project version.");
  }
  return version;
}

/**
 * Validate and return a Docker image version for a release tag.
 * @param {string} tag GitHub release tag.
 * @param {string} version Stable project version.
 * @returns {string} Release version without the tag prefix.
 * @throws {Error} If the tag does not match the project version.
 */
function imageVersion(tag, version) {
  if (typeof version !== "string" || !PROJECT_VERSION.test(version) || typeof tag !== "string") {
    throw new Error("Invalid release or project version.");
  }
  if (tag === `v${version}`) return version;
  const prefix = `v${version}-`;
  if (!tag.startsWith(prefix)) throw new Error("Release version does not match the project version.");
  const match = /^(alpha|beta)\.g(.*)$/.exec(tag.slice(prefix.length));
  if (match === null || releaseVersion(match[1], version, match[2]) !== tag.slice(1)) {
    throw new Error("Release version does not match the project version.");
  }
  return tag.slice(1);
}

/**
 * Publish a release for the exact merged commit, or resume a failed attempt.
 * @param {object} github Authenticated GitHub client.
 * @param {string} owner Repository owner.
 * @param {string} repo Repository name.
 * @param {string} sha The merged commit SHA.
 * @param {string} version Valid release version.
 * @param {Buffer} artifact The release build to attach before publication.
 * @returns {Promise<string>} The publication outcome.
 * @throws {Error} If the version, artifact, existing release, or GitHub operation is invalid.
 */
async function publishRelease(github, owner, repo, sha, version, artifact) {
  if (!SEMVER.test(version)) throw new Error("Invalid release version.");
  if (!Buffer.isBuffer(artifact) || artifact.length === 0) throw new Error("A nonempty release artifact is required.");
  const tag = `v${version}`;
  const ref = await findTag(github, owner, repo, version);
  if (ref === null) {
    await github.rest.git.createRef({ owner, repo, ref: `refs/tags/${tag}`, sha });
  } else if (ref.object?.type !== "commit" || ref.object.sha !== sha) {
    throw new Error(`Release tag ${tag} does not point to the merged commit.`);
  }

  const prerelease = version.split("+")[0].includes("-");
  let release = await findRelease(github, owner, repo, tag);
  if (release === null) {
    release = (await github.rest.repos.createRelease({
      owner, repo, tag_name: tag, target_commitish: sha, name: tag,
      generate_release_notes: true, prerelease, draft: true,
    })).data;
  }
  validateRelease(release, prerelease);
  const assets = release.assets.filter((asset) => asset.name === ARTIFACT_NAME);
  const digest = `sha256:${createHash("sha256").update(artifact).digest("hex")}`;
  if (assets.length > 1 || (assets.length === 1 &&
      (assets[0].state !== "uploaded" || assets[0].size !== artifact.length || assets[0].digest !== digest))) {
    throw new Error(`Release ${tag} has an invalid or conflicting build artifact.`);
  }
  if (!release.draft) {
    if (assets.length !== 1) throw new Error(`Published release ${tag} has no build artifact.`);
    return "already published";
  }
  if (assets.length === 0) {
    await github.rest.repos.uploadReleaseAsset({
      owner, repo, release_id: release.id, name: ARTIFACT_NAME, data: artifact,
      headers: { "content-type": "application/gzip", "content-length": artifact.length },
    });
  }
  await github.rest.repos.updateRelease({ owner, repo, release_id: release.id, draft: false });
  return "published";
}

/**
 * Identify the release channel for a branch.
 * @param {string} branch Git branch name.
 * @returns {"alpha"|"beta"|"full"|null} The channel, or null for other branches.
 */
function releaseChannel(branch) {
  if (typeof branch !== "string") return null;
  if (["release", "main", "master"].includes(branch)) return "full";
  if (["alpha", "dev", "develop", "development"].includes(branch) || /^alpha\/[^/]+$/.test(branch)) {
    return "alpha";
  }
  if (["beta", "stage", "staging"].includes(branch) || /^beta\/[^/]+$/.test(branch)) {
    return "beta";
  }
  return null;
}

/**
 * Derive a stable release or a unique alpha or beta release.
 * @param {string} branch The release branch.
 * @param {string} version Stable project version.
 * @param {string} sha The merged commit SHA.
 * @returns {string} The semantic release version.
 * @throws {Error} If the branch, version, or SHA is invalid.
 */
function releaseVersion(branch, version, sha) {
  if (typeof version !== "string" || !PROJECT_VERSION.test(version)) throw new Error("Invalid project version.");
  if (typeof sha !== "string" || !/^[0-9a-f]{40}(?:[0-9a-f]{24})?$/.test(sha)) {
    throw new Error("A valid commit SHA is required.");
  }
  const channel = releaseChannel(branch);
  if (channel === null) throw new Error("Unsupported release branch.");
  return channel === "full" ? version : `${version}-${channel}.g${sha}`;
}

/**
 * Read the package at a pull request's base commit.
 * @param {string} sha The base commit SHA.
 * @returns {object|null} The package, or null when the base has no package.
 * @throws {Error} If the SHA, Git operation, or JSON is invalid.
 */
function readBasePackage(sha) {
  if (typeof sha !== "string" || !/^[0-9a-f]{40,64}$/i.test(sha)) {
    throw new Error("A valid base commit SHA is required.");
  }
  const paths = execFileSync("git", ["ls-tree", "--name-only", sha, "--", "package.json"], { encoding: "utf8" });
  if (!paths.trim()) return null;
  return JSON.parse(execFileSync("git", ["show", `${sha}:package.json`], { encoding: "utf8" }));
}

async function findRelease(github, owner, repo, tag) {
  try {
    const release = (await github.rest.repos.getReleaseByTag({ owner, repo, tag })).data;
    return release;
  } catch (error) {
    if (error.status !== 404) throw error;
  }
  for (let page = 1; ; page += 1) {
    const releases = (await github.rest.repos.listReleases({ owner, repo, per_page: 100, page })).data;
    if (!Array.isArray(releases) || releases.some((release) =>
      typeof release?.tag_name !== "string" || typeof release.draft !== "boolean")) {
      throw new Error("Invalid GitHub release listing.");
    }
    const matches = releases.filter((release) => release.draft && release.tag_name === tag);
    if (matches.length > 1) throw new Error(`Multiple draft releases exist for ${tag}.`);
    if (matches.length === 1) return matches[0];
    if (releases.length < 100) return null;
  }
}

async function findTag(github, owner, repo, version) {
  try {
    const ref = (await github.rest.git.getRef({ owner, repo, ref: `tags/v${version}` })).data;
    if (typeof ref?.object?.type !== "string" || typeof ref.object.sha !== "string") {
      throw new Error("Invalid GitHub tag response.");
    }
    return ref;
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }
}

function validateRelease(release, prerelease) {
  if (!Number.isSafeInteger(release?.id) || typeof release.draft !== "boolean" ||
      typeof release.prerelease !== "boolean" || !Array.isArray(release.assets) ||
      release.assets.some((asset) => typeof asset?.name !== "string" ||
        typeof asset.state !== "string" || !Number.isSafeInteger(asset.size))) {
    throw new Error("Invalid GitHub release response.");
  }
  if (release.prerelease !== prerelease) throw new Error("Existing release has the wrong prerelease status.");
}

module.exports = { PROJECT_VERSION, SEMVER, assertTagUnused, checkVersions, imageVersion, publishRelease, readBasePackage, releaseChannel, releaseVersion };
