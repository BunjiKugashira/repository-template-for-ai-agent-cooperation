"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const rulesets = [
  { file: "prerelease", ruleset: require("../../github/rulesets/develop.json"), branches: [
    "refs/heads/alpha", "refs/heads/alpha/*", "refs/heads/dev", "refs/heads/develop", "refs/heads/development",
    "refs/heads/beta", "refs/heads/beta/*", "refs/heads/stage", "refs/heads/staging",
  ] },
  { file: "full release", ruleset: require("../../github/rulesets/master-and-main.json"), branches: [
    "refs/heads/release", "refs/heads/master", "refs/heads/main",
  ] },
];

test("keeps importable rulesets in the visible GitHub setup directory", () => {
  const root = path.resolve(__dirname, "../..");
  for (const name of ["develop.json", "master-and-main.json"]) {
    assert.ok(fs.existsSync(path.join(root, "github", "rulesets", name)), name);
    assert.equal(fs.existsSync(path.join(root, ".github", "rulesets", name)), false, name);
  }
});

test("protects only the intended branches without bypass", () => {
  for (const { file, ruleset, branches } of rulesets) {
    assert.equal(ruleset.target, "branch", file);
    assert.equal(ruleset.enforcement, "active", file);
    assert.deepEqual(ruleset.conditions.ref_name, { include: branches, exclude: [] }, file);
    assert.deepEqual(ruleset.bypass_actors, [], file);
  }
});

test("requires pull requests without blocking their merge", () => {
  for (const { file, ruleset } of rulesets) {
    assert.ok(Array.isArray(ruleset.rules), file);
    const pullRequest = ruleset.rules.find((rule) => rule.type === "pull_request");
    assert.ok(pullRequest, file);
    assert.equal(ruleset.rules.some((rule) => rule.type === "update"), false, file);
  }
});

test("allows merge commits and rebases into prerelease branches", () => {
  const pullRequest = rulesets[0].ruleset.rules.find((rule) => rule.type === "pull_request");
  assert.ok(pullRequest);
  assert.deepEqual(pullRequest.parameters.allowed_merge_methods, ["merge", "rebase"]);
});

test("requires merge commits into full-release branches", () => {
  const pullRequest = rulesets[1].ruleset.rules.find((rule) => rule.type === "pull_request");
  assert.ok(pullRequest);
  assert.deepEqual(pullRequest.parameters.allowed_merge_methods, ["merge"]);
});

test("protects every branch pattern that triggers the release workflow", () => {
  const workflow = fs.readFileSync(path.join(__dirname, "release.yml"), "utf8");
  const patterns = workflow.match(/^\s+branches: \[(.*)\]$/m)?.[1];
  assert.ok(patterns, "release branch filters must exist");
  const releaseBranches = patterns.split(",").map((branch) => `refs/heads/${branch.trim().replace(/^['"]|['"]$/g, "")}`);
  const protectedBranches = rulesets.flatMap(({ ruleset }) => ruleset.conditions.ref_name.include);
  assert.deepEqual(protectedBranches.sort(), releaseBranches.sort());
});

test("requires the current GitHub Actions checks", () => {
  for (const { file, ruleset } of rulesets) {
    assert.ok(Array.isArray(ruleset.rules), file);
    const checks = ruleset.rules.find((rule) => rule.type === "required_status_checks");
    assert.ok(checks, file);
    assert.equal(checks.parameters.strict_required_status_checks_policy, true, file);
    assert.deepEqual(checks.parameters.required_status_checks, [
      { context: "commitlint", integration_id: 15368 },
      { context: "project-tests", integration_id: 15368 },
    ], file);
  }
});

test("blocks force pushes and branch deletion", () => {
  for (const { file, ruleset } of rulesets) {
    assert.ok(Array.isArray(ruleset.rules), file);
    assert.ok(ruleset.rules.some((rule) => rule.type === "non_fast_forward"), file);
    assert.ok(ruleset.rules.some((rule) => rule.type === "deletion"), file);
  }
});
