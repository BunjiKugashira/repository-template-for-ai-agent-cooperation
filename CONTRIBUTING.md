# Contributing

The [Contribution Guidelines](contribution-guidelines/) are mandatory for all
contributions. Follow the guidelines there for every change.

## Commit message checks

Install Node.js 24.15 or later and run `npm ci` after cloning to install the local
commit-message hook. Commitlint checks each commit message against the
Conventional Commits specification. Pull requests also check every commit in
the proposed changes.

Local hooks can be bypassed. Require the GitHub "Commit messages / commitlint"
check in branch protection or a ruleset to prevent merging pull requests that
fail the check.
