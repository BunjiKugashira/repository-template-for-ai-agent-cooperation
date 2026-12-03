# Dependencies and Deprecations Guideline

This guideline is mandatory for all contributions, whether created by people
or AI agents.

Do not use deprecated functions or APIs. When an existing use is discovered,
replace it with an appropriate supported implementation.

Prefer official packages over writing equivalent functionality yourself when
suitable packages are available. When a suitable package exists for an API,
use it instead of implementing direct API calls; prefer the official package
when one is available. Keep API access inside a facade as required by the
[API architecture guideline](api-architecture.md).

Use the latest compatible versions of packages whenever possible. Do not keep
an older version unnecessarily. When compatibility requires an older version,
comment on the constraint at or near the version declaration and document
which compatibility issue requires it. Reassess the constraint when the
relevant dependencies or runtimes change.
