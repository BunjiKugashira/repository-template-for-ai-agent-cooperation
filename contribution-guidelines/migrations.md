# Database Migrations Guideline

This guideline is mandatory for all contributions, whether created by people
or AI agents.

Feature, bugfix, chore, and other working branches are not production
branches. A database migration represents a final, mergeable state, not an
intermediate state of a working branch.

Before changing a data structure, compare the branch with `develop`:

- For every data structure that already exists on `develop` and is changed on
  the working branch, create exactly one migration that changes it directly
  from its `develop` state to its final state. Do not create separate
  migrations for intermediate states in the same branch.
- For every data structure that exists only on the working branch, create no
  migration. Schema changes in later commits must remain in the working
  branch until the data structure reaches its final state.

Remove or replace intermediate migrations before opening a pull request when
they would migrate one working state to another instead of the state recorded
on `develop` to the final state. Preserve the migration history of `develop`
and verify the migration against a database initialized from `develop`.
