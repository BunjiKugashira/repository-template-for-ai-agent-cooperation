"use strict";

const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { assertTagUnused, checkVersions, imageVersion, publishRelease, readBasePackage, releaseVersion } = require("./release.cjs");

const current = { version: "1.2.0" };
const lock = { version: "1.2.0", packages: { "": { version: "1.2.0" } } };
const notFound = () => Object.assign(new Error("Not found"), { status: 404 });
const artifactDigest = `sha256:${createHash("sha256").update("artifact").digest("hex")}`;

test("derives the specified alpha, beta, and full versions for release branches", () => {
  const sha = "0123456789abcdef0123456789abcdef01234567";
  for (const branch of ["alpha", "alpha/test", "dev", "develop", "development"]) {
    assert.equal(releaseVersion(branch, "1.2.0", sha), `1.2.0-alpha.g${sha}`, branch);
  }
  for (const branch of ["beta", "beta/test", "stage", "staging"]) {
    assert.equal(releaseVersion(branch, "1.2.0", sha), `1.2.0-beta.g${sha}`, branch);
  }
  for (const branch of ["release", "main", "master"]) {
    assert.equal(releaseVersion(branch, "1.2.0", sha), "1.2.0", branch);
  }
  for (const branch of ["feature/test", "alpha/", "alpha/a/b", "beta/a/b"]) {
    assert.throws(() => releaseVersion(branch, "1.2.0", sha), /branch/i, branch);
  }
  assert.throws(() => releaseVersion("develop", "1.2.0", "invalid"), /sha/i);
});

test("the release workflow subscribes to every specified branch and no others", () => {
  const workflow = fs.readFileSync(path.join(__dirname, "../workflows/release.yml"), "utf8");
  const branches = workflow.match(/^\s+branches: \[(.*)\]$/m)?.[1];
  assert.ok(branches, "release branch filters must exist");
  assert.deepEqual(branches.split(",").map((branch) => branch.trim().replace(/^['"]|['"]$/g, "")).sort(),
    ["alpha", "alpha/*", "dev", "develop", "development", "beta", "beta/*", "stage", "staging",
      "release", "main", "master"].sort());
});

test("the required test job validates versions for each full-release branch", () => {
  const workflow = fs.readFileSync(path.join(__dirname, "../workflows/tests.yml"), "utf8");
  const condition = workflow.match(/- name: Validate release version\n\s+if: ([^\n]+)/)?.[1];
  assert.ok(condition, "full-release version check must exist");
  const branches = [...condition.matchAll(/github\.base_ref == '([^']+)'/g)].map((match) => match[1]);
  assert.deepEqual(branches.sort(), ["main", "master", "release"]);
});

test("the release workflow builds a repeatable archive of the exact commit", () => {
  const workflow = fs.readFileSync(path.join(__dirname, "../workflows/release.yml"), "utf8");
  const command = workflow.match(/      - name: Build release artifact\n(?:.*\n)*?        run: \|\n((?: {10}.*\n)+)/)?.[1];
  assert.ok(command, "release build command must exist");
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "release-build-"));
  try {
    const sha = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    const env = { PATH: process.env.PATH, GITHUB_SHA: sha, RUNNER_TEMP: directory, RELEASE_VERSION: "1.2.0-beta.g123" };
    const archive = path.join(directory, "release-build.tar.gz");
    execFileSync("bash", ["-eo", "pipefail", "-c", command], { env });
    const first = fs.readFileSync(archive);
    execFileSync("bash", ["-eo", "pipefail", "-c", command], { env });
    assert.deepEqual(fs.readFileSync(archive), first);
    const contents = execFileSync("tar", ["-tzf", archive], { encoding: "utf8" });
    assert.match(contents, /^package\.json$/m);
    const packageText = execFileSync("tar", ["-xOzf", archive, "package.json"], { encoding: "utf8" });
    const committed = execFileSync("git", ["show", `${sha}:package.json`], { encoding: "utf8" });
    assert.equal(packageText, committed);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("rejects prerelease and build metadata in the project version", () => {
  for (const version of ["1.2.0-beta.1", "1.2.0+build.1"]) {
    const metadata = { version, packages: { "": { version } } };
    assert.throws(() => checkVersions(null, { version }, metadata), /version/i);
  }
});

test("uses the actual release version for stable, alpha, and beta Docker images", () => {
  const sha = "0123456789abcdef0123456789abcdef01234567";
  assert.equal(imageVersion("v1.2.0", "1.2.0"), "1.2.0");
  assert.equal(imageVersion(`v1.2.0-alpha.g${sha}`, "1.2.0"), `1.2.0-alpha.g${sha}`);
  assert.equal(imageVersion(`v1.2.0-beta.g${sha}`, "1.2.0"), `1.2.0-beta.g${sha}`);
  assert.throws(() => imageVersion("v1.3.0", "1.2.0"), /version/i);
  assert.throws(() => imageVersion("v1.2.0-alpha.ginvalid", "1.2.0"), /sha/i);
});

test("uploads the release artifact to a draft before publishing a beta release", async () => {
  const calls = [];
  const github = { rest: {
    git: {
      getRef: async () => { throw notFound(); },
      createRef: async (request) => { calls.push(["tag", request]); },
    },
    repos: {
      getReleaseByTag: async () => { throw notFound(); },
      listReleases: async () => ({ data: [] }),
      createRelease: async (request) => {
        calls.push(["draft", request]);
        return { data: { id: 7, draft: true, prerelease: true, assets: [] } };
      },
      uploadReleaseAsset: async (request) => { calls.push(["upload", request]); },
      updateRelease: async (request) => { calls.push(["publish", request]); },
    },
  } };
  const artifact = Buffer.from("release build");
  await publishRelease(github, "owner", "repo", "commit-sha", "1.2.0-beta.g123", artifact);
  assert.deepEqual(calls.map(([name]) => name), ["tag", "draft", "upload", "publish"]);
  assert.equal(calls[1][1].draft, true);
  assert.equal(calls[1][1].prerelease, true);
  assert.equal(calls[2][1].name, "release-build.tar.gz");
  assert.deepEqual(calls[2][1].data, artifact);
  assert.equal(calls[3][1].draft, false);
});

test("accepts a new release version and a consistent lockfile", () => {
  assert.equal(checkVersions({ version: "1.1.0" }, current, lock), "1.2.0");
  assert.equal(checkVersions(null, current, lock), "1.2.0");
});

test("rejects unchanged, invalid, and inconsistent release versions", () => {
  assert.throws(() => checkVersions(current, current, lock), /change/i);
  assert.throws(() => checkVersions(null, { version: "invalid" }, lock), /version/i);
  assert.throws(() => checkVersions(null, current, { packages: { "": { version: "1.1.0" } } }), /lock/i);
  assert.throws(() => checkVersions(null, current, { ...lock, version: "1.1.0" }), /lock/i);
});

test("accepts an unused release tag before merging", async () => {
  const github = { rest: { git: { getRef: async () => { throw notFound(); } } } };
  await assertTagUnused(github, "owner", "repo", "1.2.0");
});

test("rejects an already used release tag before merging", async () => {
  const github = { rest: { git: { getRef: async () => ({ data: { object: { type: "commit", sha: "sha" } } }) } } };
  await assert.rejects(assertTagUnused(github, "owner", "repo", "1.2.0"), /tag/i);
});

test("reads the package from an actual base commit and rejects invalid revisions", () => {
  const sha = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  const expected = JSON.parse(execFileSync("git", ["show", `${sha}:package.json`], { encoding: "utf8" }));
  assert.deepEqual(readBasePackage(sha), expected);
  assert.throws(() => readBasePackage("invalid"), /SHA/i);
});

test("creates a tag at the merged commit and publishes generated notes", async () => {
  const calls = [];
  const github = {
    rest: {
      git: {
        getRef: async () => { throw notFound(); },
        createRef: async (request) => { calls.push(["tag", request]); },
      },
      repos: {
        getReleaseByTag: async () => { throw notFound(); },
        listReleases: async () => ({ data: [] }),
        createRelease: async (request) => {
          calls.push(["release", request]);
          return { data: { id: 7, draft: true, prerelease: false, assets: [] } };
        },
        uploadReleaseAsset: async () => {},
        updateRelease: async () => {},
      },
    },
  };
  await publishRelease(github, "owner", "repo", "commit-sha", "1.2.0", Buffer.from("artifact"));
  assert.deepEqual(calls, [
    ["tag", { owner: "owner", repo: "repo", ref: "refs/tags/v1.2.0", sha: "commit-sha" }],
    ["release", {
      owner: "owner", repo: "repo", tag_name: "v1.2.0", target_commitish: "commit-sha",
      name: "v1.2.0", generate_release_notes: true, prerelease: false, draft: true,
    }],
  ]);
});

test("retries an existing tag at the same commit and marks prereleases", async () => {
  const calls = [];
  const github = {
    rest: {
      git: { getRef: async () => ({ data: { object: { type: "commit", sha: "commit-sha" } } }) },
      repos: {
        getReleaseByTag: async () => { throw notFound(); },
        listReleases: async () => ({ data: [] }),
        createRelease: async (request) => {
          calls.push(request);
          return { data: { id: 7, draft: true, prerelease: true, assets: [] } };
        },
        uploadReleaseAsset: async () => {},
        updateRelease: async () => {},
      },
    },
  };
  await publishRelease(github, "owner", "repo", "commit-sha", "1.2.0-rc.1", Buffer.from("artifact"));
  assert.equal(calls[0].prerelease, true);
  assert.equal(calls[0].tag_name, "v1.2.0-rc.1");
});

test("does not republish a release already created for the same commit", async () => {
  const github = {
    rest: {
      git: { getRef: async () => ({ data: { object: { type: "commit", sha: "commit-sha" } } }) },
      repos: { getReleaseByTag: async () => ({ data: {
        id: 7, draft: false, prerelease: false,
        assets: [{ name: "release-build.tar.gz", state: "uploaded", size: 8, digest: artifactDigest }],
      } }) },
    },
  };
  assert.equal(await publishRelease(github, "owner", "repo", "commit-sha", "1.2.0", Buffer.from("artifact")), "already published");
});

test("resumes a draft with an uploaded artifact without uploading it twice", async () => {
  const calls = [];
  const github = { rest: {
    git: { getRef: async () => ({ data: { object: { type: "commit", sha: "commit-sha" } } }) },
    repos: {
      getReleaseByTag: async () => ({ data: {
        id: 7, draft: true, prerelease: false,
        assets: [{ name: "release-build.tar.gz", state: "uploaded", size: 8, digest: artifactDigest }],
      } }),
      updateRelease: async () => { calls.push("publish"); },
    },
  } };
  await publishRelease(github, "owner", "repo", "commit-sha", "1.2.0", Buffer.from("artifact"));
  assert.deepEqual(calls, ["publish"]);
});

test("finds an unpublished draft through the releases listing when the tag endpoint returns 404", async () => {
  const calls = [];
  const github = { rest: {
    git: { getRef: async () => ({ data: { object: { type: "commit", sha: "commit-sha" } } }) },
    repos: {
      getReleaseByTag: async () => { throw notFound(); },
      listReleases: async () => ({ data: [{
        id: 7, tag_name: "v1.2.0", draft: true, prerelease: false,
        assets: [{ name: "release-build.tar.gz", state: "uploaded", size: 8, digest: artifactDigest }],
      }] }),
      updateRelease: async () => { calls.push("publish"); },
    },
  } };
  await publishRelease(github, "owner", "repo", "commit-sha", "1.2.0", Buffer.from("artifact"));
  assert.deepEqual(calls, ["publish"]);
});

test("does not publish when the artifact upload fails", async () => {
  let published = false;
  const github = { rest: {
    git: { getRef: async () => ({ data: { object: { type: "commit", sha: "commit-sha" } } }) },
    repos: {
      getReleaseByTag: async () => ({ data: { id: 7, draft: true, prerelease: false, assets: [] } }),
      uploadReleaseAsset: async () => { throw new Error("upload failed"); },
      updateRelease: async () => { published = true; },
    },
  } };
  await assert.rejects(publishRelease(github, "owner", "repo", "commit-sha", "1.2.0", Buffer.from("artifact")), /upload failed/);
  assert.equal(published, false);
});

test("rejects a draft artifact with different contents even when its size matches", async () => {
  const github = { rest: {
    git: { getRef: async () => ({ data: { object: { type: "commit", sha: "commit-sha" } } }) },
    repos: {
      getReleaseByTag: async () => ({ data: {
        id: 7, draft: true, prerelease: false,
        assets: [{ name: "release-build.tar.gz", state: "uploaded", size: 8, digest: "sha256:incorrect" }],
      } }),
      updateRelease: async () => {},
    },
  } };
  await assert.rejects(publishRelease(github, "owner", "repo", "commit-sha", "1.2.0", Buffer.from("artifact")), /artifact/i);
});

test("rejects an existing tag targeting a different commit", async () => {
  const github = {
    rest: { git: { getRef: async () => ({ data: { object: { type: "commit", sha: "other" } } }) } },
  };
  await assert.rejects(publishRelease(github, "owner", "repo", "commit-sha", "1.2.0", Buffer.from("artifact")), /tag/i);
});

test("propagates GitHub API errors rather than treating them as missing", async () => {
  const github = { rest: { git: { getRef: async () => { throw new Error("API unavailable"); } } } };
  await assert.rejects(publishRelease(github, "owner", "repo", "commit-sha", "1.2.0", Buffer.from("artifact")), /API unavailable/);
});

test("rejects malformed tag responses instead of assuming a tag is unused", async () => {
  const malformedTag = { rest: { git: { getRef: async () => ({ data: null }) } } };
  await assert.rejects(assertTagUnused(malformedTag, "owner", "repo", "1.2.0"), /invalid.*tag/i);
});

test("rejects malformed release responses instead of assuming publication", async () => {
  const malformedRelease = {
    rest: {
      git: { getRef: async () => ({ data: { object: { type: "commit", sha: "commit-sha" } } }) },
      repos: { getReleaseByTag: async () => ({ data: {} }) },
    },
  };
  await assert.rejects(publishRelease(malformedRelease, "owner", "repo", "commit-sha", "1.2.0", Buffer.from("artifact")), /invalid.*release/i);
});
