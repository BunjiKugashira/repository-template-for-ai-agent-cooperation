# Continuous Integration Guideline

This guideline is mandatory for all contributions, whether created by people
or AI agents.

## Required test check

Every pull request targeting a protected branch must pass the project's tests
before it can be merged. When introducing a test framework, replace the
placeholder steps in the `project-tests` GitHub Actions job with steps that
run the project's test suite. Keep that job required on every protected target
branch. Do this before merging the change that introduces the tests.

The workflow must install the project's required dependencies and run the
tests in a clean environment. A test failure, setup failure, or failure to
discover the expected tests must make the check fail. Once tests exist, do not
use a success-shaped placeholder or ignore failures. Do not skip the required
test job based on changed paths or pull request content. Keep its name stable
and unique so branch protection identifies the intended check.

Keep the workflow and required check current as the test suite or protected
branches change. Use the least permissions needed by the workflow.

## Initial template

This template does not yet select a programming language or test framework.
The `project-tests` job is a temporary placeholder that succeeds without
running tests and emits a warning. It allows branch protection to be configured
in advance, but provides no evidence that tests passed. Replace it with the
real test steps as soon as tests are introduced, before merging them. The
existing commit message check does not substitute for tests.
