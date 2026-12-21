# Versioning Guideline

This guideline is mandatory for all contributions, whether created by people
or AI agents.

The `version` field in the root `package.json` is the source of truth for the
project version. Every new project must explicitly choose its own initial
version and update the root package and lockfile rather than continuing the
template's version by default. The stored project version must be a stable
SemVer version without build metadata. Other version metadata must remain
consistent with it.

Pull requests into `develop` must increase the version relative to their
current base. Use the highest impact among their non-merge Conventional
Commits: a breaking change requires a major increment, a `feat` requires a
minor increment, and all other changes require a patch increment. The
automation updates same-repository working branches before merging; the
required test check verifies the version and lockfile. A version increment
does not itself create a release. Merges into `alpha`, `alpha/*`, `dev`,
`develop`, or `development` publish alpha versions. Merges into `beta`,
`beta/*`, `stage`, or `staging` publish beta versions. Both are derived from
the project version and merged commit. Merges into `release`, `main`, or
`master` publish the stable project version. Release builds and image tags
must use the actual release version, including its prerelease suffix when
present.

If an application displays a version in its user interface, it must display
this project version. Derive the displayed value from the source of truth,
directly or during the build, rather than maintaining a separate version by
hand.
