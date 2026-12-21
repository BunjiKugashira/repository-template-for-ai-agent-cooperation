# Contributing

The [Contribution Guidelines](contribution-guidelines/) are mandatory for all
contributions. Follow the guidelines there for every change.

Pull requests must reference every issue they fix with a GitHub closing
keyword, such as `Fixes #123`, so GitHub closes the issue when the pull request
is merged. Remove the placeholder or replace it with the issue number in the
pull request description.

## Commit message checks

Follow the [Node.js setup instructions](repository-setup.md#nodejs-setup) and
run `npm ci` after cloning to install the local commit-message hook.
Commitlint checks each commit message against the Conventional Commits
specification. Pull requests also check every commit in the proposed changes.

Local hooks can be bypassed. Require the GitHub "Commit messages / commitlint"
check in branch protection or a ruleset to prevent merging pull requests that
fail the check.
