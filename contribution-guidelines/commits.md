# Commit Guideline

This guideline is mandatory for all contributions, whether created by people
or AI agents.

## Working branches

Never create commits directly on `develop`, `master`, or `main`. Create commits
on a working branch with a descriptive name and an appropriate purpose prefix,
such as `feature/`, `bugfix/`, `chore/`, or `docs/`. Integrate changes into
those branches through a pull request.

Automation must also create changes on a separate, appropriately prefixed
branch and use a pull request.

When a pull request fixes an issue, include a GitHub closing keyword for that
issue in the pull request description, for example `Fixes #123`. GitHub closes
the issue automatically after the pull request is merged into the default
branch. A pull request without the closing keyword does not close the issue.

## Commit scope

Each commit should represent one coherent functional change. One commit means
one functional change: if the changes to be committed contain multiple
distinct functional changes, split them into separate commits.

AI agents may interpret a request to commit as permission to create multiple
commits when necessary to follow this rule.

## Commit messages

Every commit message must follow the
[Conventional Commits specification](https://www.conventionalcommits.org/en/).
This includes commits created locally and commits contributed through pull
requests.

GitHub creates an `Initial plan` commit when starting a Copilot coding agent
task. CI permits this GitHub-generated commit only; people and AI agents must
not create commits with that message. Local commit checks remain strict.
