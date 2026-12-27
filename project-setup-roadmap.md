# Project Setup Roadmap

Use this checklist when creating a project from the template. Follow the
[repository setup guide](repository-setup.md) for GitHub configuration and the
[contribution guidelines](contribution-guidelines/) throughout.
Return to the [project overview](.github/README.md).

## Test framework and pipeline

- [ ] Verify automatic pull request changelogs and their test workflow on
      GitHub as described in the
      [setup guide](repository-setup.md#pull-request-changelogs).
- [ ] For a public repository, configure the narrowly scoped Actions event
      policy required by the pull request changelog workflow.
- [ ] If the project uses .NET, consider the
      [.NET template](templates/dotnet-setup.md) for its API and test setup.
- [ ] If the project uses React, consider the
      [React template](templates/react-setup.md) for its application and test
      setup.
- [ ] Choose and configure a test framework for the project's language.
- [ ] Define application and test areas and their directory descriptions
      following the
      [directory structure guideline](contribution-guidelines/directory-structure.md).
- [ ] Add unit and integration tests following the
      [test-driven development guideline](contribution-guidelines/test-driven-development.md)
      and document how to run them locally.
- [ ] Apply the
      [database migrations guideline](contribution-guidelines/migrations.md)
      when defining and changing application data structures.
- [ ] Configure and verify test discovery and execution in the VS Code Testing
      tab; list any required extensions.
- [ ] Add application tests to `project-tests` before merging them, preserving
      its existing automation tests and the required check.
- [ ] Verify that passing tests pass CI and a failing test blocks a pull
      request from merging.
- [ ] Verify that discovery includes tests in every permitted location, as
      required by the
      [continuous integration guideline](contribution-guidelines/continuous-integration.md).

## Linter and CI

- [ ] Choose and configure a linter for the project's language and document
      how to run it locally.
- [ ] Configure the linter to enforce the
      [code organization guideline](contribution-guidelines/code-organization.md)
      wherever supported, including import and declaration ordering.
- [ ] Configure the linter to enforce a maximum function complexity where
      supported.
- [ ] Add any required VS Code extensions to the project's recommendations.
- [ ] Add a pull request CI check that runs the linter and fails on violations.
- [ ] Require the lint check on protected branches and verify that a lint
      failure blocks merging.
- [ ] Configure and verify linting, type checking where applicable, and builds
      for all relevant application and test code, including code in any
      additional permitted locations. Document the project's commands and
      coverage.

## Build and release pipeline

- [ ] If the project uses Docker, adapt the
      [Docker templates](templates/docker-setup.md), require both build checks,
      and configure production image publication for the selected image host.
- [ ] Create and install a GitHub App for release publication, and configure its
      client ID and private key as described in the
      [repository setup guide](repository-setup.md#configure-develop-versions-and-releases).
- [ ] Explicitly choose the new project's initial version rather than carrying
      forward the template version; update the root package and lockfile.
- [ ] If the application displays a version, derive it from the root package
      version in accordance with the
      [versioning guideline](contribution-guidelines/versioning.md).
- [ ] Protect every release branch in use; verify alpha, beta, and stable
      releases, and that a pull request to a full-release branch with an
      unchanged or already tagged version cannot merge.
- [ ] Replace the template archive with the project's release build. Pass the
      actual release version to the build, and document and verify the
      resulting artifact.
- [ ] Configure a CI build that creates and checks the expected artifacts.
- [ ] Configure a release pipeline for the project's chosen release trigger
      and destination, using appropriate permissions and following the
      [secrets guideline](contribution-guidelines/secrets.md).
- [ ] Verify the build and release process, including failure handling, before
      relying on it for a release.
