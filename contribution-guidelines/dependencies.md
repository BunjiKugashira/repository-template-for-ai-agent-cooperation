# Dependencies and Deprecations Guideline

This guideline is mandatory for all contributions, whether created by people
or AI agents.

Do not use deprecated functions or APIs. When an existing use is discovered,
replace it with an appropriate supported implementation.

Use the latest compatible versions of packages whenever possible. Do not keep
an older version unnecessarily. When compatibility requires an older version,
comment on the constraint at or near the version declaration and document
which compatibility issue requires it. Reassess the constraint when the
relevant dependencies or runtimes change.
