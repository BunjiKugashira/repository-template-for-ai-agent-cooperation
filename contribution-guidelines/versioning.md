# Versioning Guideline

This guideline is mandatory for all contributions, whether created by people
or AI agents.

The `version` field in the root `package.json` is the source of truth for the
project version. Other version metadata must remain consistent with it.

If an application displays a version in its user interface, it must display
this project version. Derive the displayed value from the source of truth,
directly or during the build, rather than maintaining a separate version by
hand.
