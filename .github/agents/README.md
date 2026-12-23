# Agents

This directory contains the AI agent definitions used by the repository's AI assistant workflows.
Each agent is defined as a Markdown file with YAML front matter that specifies its role, model,
tool access, and invocation rules.

## Directory structure

| File | Agent name | Purpose |
|------|------------|---------|
| `local-director.agent.md` | `1-Director` | Coordinates specialized agents and delivers complete, verified solutions. |
| `local-coder.agent.md` | `2-Coder` | Solves coding tasks directly using the all-round expert model. |
| `sub-coder-typescript.agent.md` | `TypeScriptCoder` | Implements and tests TypeScript changes following repository conventions. |
| `sub-expert.agent.md` | `All-Round Expert` | Advises on complex technical problems, architectural decisions and plan validation. |
| `sub-git.agent.md` | `Git` | Handles Git and GitHub operations, repository state, commits, issues and pull requests. |
| `sub-reader.agent.md` | `Reader` | Locates and analyzes relevant repository files and extracts focused context. |
| `sub-reviewer.agent.md` | `Reviewer` | Independently reviews changes against the original task and repository requirements. |
| `sub-web-reader.agent.md` | `WebReader` | Researches technical problems online and verifies relevant evidence. |

## Usage

Agents are invoked by the AI assistant through the `.agent.md` files.
Each file follows this format:

```yaml
---
name: <agent name>
description: <short description>
model: ["<model>", "optional fallback"]
tools: ["*"]
agents: ["*"]
user-invocable: true | false
disable-model-invocation: true | false
---
<agent instructions>
```

- `name`: The agent's display name.
- `description`: A short description of the agent's purpose.
- `model`: The model(s) used for this agent.
- `tools`: The tool access granted to the agent.
- `agents`: The agents this agent can invoke.
- `user-invocable`: Whether the user can directly invoke this agent.
- `disable-model-invocation`: Whether the agent can invoke other models.

## Rules

All agents follow the repository's contribution guidelines:

- Never merge pull requests.
- Never read or attempt to retrieve secrets.
- Never create commits directly on `develop`, `master`, or `main`.
