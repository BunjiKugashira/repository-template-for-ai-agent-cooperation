# React Template

This area contains an optional full-stack application starting point.

## What belongs here?

Reusable application, database, test, CI, and shared editor starting points.

## What does not belong here?

Project-specific business features or personal editor preferences.

## When is a subdirectory needed?

When a distinct responsibility needs to be separated from other content.

## Vitest setup

Vitest is needed for the React template's tests, not the repository's Node.js
automation tests. Follow the [React setup guide](../react-setup.md), which
installs Vitest along with the other dependencies. If Vitest is missing from
an existing React project, install it in the project root:

```sh
npm install --save-dev vitest
```

## Navigation

- [Parent directory](../README.md)
- [Project README](../../.github/README.md)
- [Application area](src/), including the [user interface and server functionality](src/app/)
  and [shared application logic](src/lib/)
- [Database area](prisma/)
- [GitHub integration](.github/), including [workflow templates](.github/workflows/)
- [Visual Studio Code integration](.vscode/)
