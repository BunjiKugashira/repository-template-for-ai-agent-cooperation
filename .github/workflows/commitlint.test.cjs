"use strict";

const assert = require("node:assert/strict");
const { execFileSync, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "../..");
const workflow = fs.readFileSync(path.join(__dirname, "commitlint.yml"), "utf8");
const command = workflow.match(/^        run: \|\n((?: {10}.*\n)+)/m)?.[1];

function mergeWithHooks(message = null, pending = false) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "merge-hook-test-"));
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: "Test",
    GIT_AUTHOR_EMAIL: "test@example.com",
    GIT_COMMITTER_NAME: "Test",
    GIT_COMMITTER_EMAIL: "test@example.com",
  };
  const git = (...args) => execFileSync("git", args, { cwd: directory, encoding: "utf8", env, stdio: "pipe" }).trim();
  try {
    fs.copyFileSync(path.join(root, "commitlint.config.cjs"), path.join(directory, "commitlint.config.cjs"));
    fs.symlinkSync(path.join(root, "node_modules"), path.join(directory, "node_modules"), "dir");
    git("init", "--quiet", "-b", "main");
    git("config", "commit.gpgsign", "false");
    git("-c", "core.hooksPath=/dev/null", "commit", "--allow-empty", "-m", "chore: base");
    git("switch", "-c", "feature/side");
    git("-c", "core.hooksPath=/dev/null", "commit", "--allow-empty", "-m", "feat: side");
    git("switch", "main");
    git("-c", "core.hooksPath=/dev/null", "commit", "--allow-empty", "-m", "fix: main");
    const hooksPath = `core.hooksPath=${path.join(root, ".husky/_")}`;
    if (pending) git("-c", hooksPath, "merge", "--no-commit", "--no-ff", "feature/side");
    const options = message === null ? ["--no-edit"] : ["-m", message];
    const args = pending ? ["commit", ...options] : ["merge", ...options, "feature/side"];
    const result = spawnSync("git", ["-c", hooksPath, ...args], { cwd: directory, encoding: "utf8", env });
    const committed = result.status === 0 ? git("log", "-1", "--format=%B") : "";
    return { result, message: committed };
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

function prepareMessage(message, source) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "prepare-message-test-"));
  try {
    const file = path.join(directory, "message");
    fs.writeFileSync(file, message);
    execFileSync("sh", [path.join(root, ".husky/prepare-commit-msg"), file, source], { stdio: "pipe" });
    return fs.readFileSync(file, "utf8");
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

function checkHistory(sideMessage, mergeMessage) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "commitlint-test-"));
  try {
    fs.copyFileSync(path.join(root, "commitlint.config.cjs"), path.join(directory, "commitlint.config.cjs"));
    fs.symlinkSync(path.join(root, "node_modules"), path.join(directory, "node_modules"), "dir");
    const git = (...args) => execFileSync("git", args, {
      cwd: directory,
      encoding: "utf8",
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: "Test",
        GIT_AUTHOR_EMAIL: "test@example.com",
        GIT_COMMITTER_NAME: "Test",
        GIT_COMMITTER_EMAIL: "test@example.com",
      },
    }).trim();
    git("init", "--quiet");
    const tree = git("mktree");
    const base = git("commit-tree", tree, "-m", "chore: base");
    const main = git("commit-tree", tree, "-p", base, "-m", "feat: main change");
    const side = git("commit-tree", tree, "-p", base, "-m", sideMessage);
    const head = git("commit-tree", tree, "-p", main, "-p", side, "-m", mergeMessage);
    assert.ok(command, "commitlint workflow command must exist");
    return spawnSync("bash", ["-eo", "pipefail", "-c", command], {
      cwd: directory,
      encoding: "utf8",
      env: { ...process.env, BASE_SHA: base, HEAD_SHA: head },
    });
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

test("ignores Git merge commits while checking valid branch commits", () => {
  const result = checkHistory("feat: side change", "Merge pull request #1 from feature");
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /feat: side change/);
  assert.match(result.stdout, /feat: main change/);
});

test("rejects malformed non-merge commits even when they resemble merge messages", () => {
  const result = checkHistory("Merge pull request #2 from feature", "Merge pull request #1 from feature");
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout, /type-empty/);
  assert.match(result.stdout, /Merge pull request #2/);
});

test("rewrites an automatically generated merge header without losing the body", () => {
  const original = "Merge branch 'feature/work'\n\nDetails\n\nSigned-off-by: Example\n";
  assert.equal(prepareMessage(original, "merge"),
    "chore: merge branch 'feature/work'\n\nDetails\n\nSigned-off-by: Example\n");
});

test("leaves explicit and already conventional messages unchanged", () => {
  const explicit = "Merge branch 'feature/work'\n";
  const conventional = "fix: merge remote changes\n\nDetails\n";
  assert.equal(prepareMessage(explicit, "message"), explicit);
  assert.equal(prepareMessage(conventional, "merge"), conventional);
  assert.equal(prepareMessage(explicit, "commit"), explicit);
});

test("allows a real automatic merge through both commit hooks", () => {
  const { result, message } = mergeWithHooks();
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(message, /^chore: merge branch 'feature\/side'/);
});

test("allows a prepared merge to be completed without editing its message", () => {
  const { result, message } = mergeWithHooks(null, true);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(message, /^chore: merge branch 'feature\/side'/);
});

test("keeps conventional merge messages and normalizes Merge-prefixed messages", () => {
  const valid = mergeWithHooks("fix: merge remote changes");
  assert.equal(valid.result.status, 0, valid.result.stdout + valid.result.stderr);
  assert.equal(valid.message, "fix: merge remote changes");
  const formatted = mergeWithHooks("Merge branch 'manual'");
  assert.equal(formatted.result.status, 0, formatted.result.stdout + formatted.result.stderr);
  assert.equal(formatted.message, "chore: merge branch 'manual'");
});
