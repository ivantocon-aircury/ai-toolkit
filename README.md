# OpenCode Development Toolkit

This repository contains reusable global defaults for software development with
OpenCode. It uses OpenCode's native configuration, instructions, agents, skills,
permissions, and MCP support without adding an installation framework.

## Precedence

Behavior is resolved from most specific to most general:

1. The current user request.
2. Instructions and conventions in the active project.
3. Global instructions from this toolkit.
4. Defaults in a relevant reusable skill.

Skills are fallback procedures. They do not override a project's architecture,
commands, versions, issue-reference format, or demonstrated conventions.

## Profiles

Copy `.opencode-auto-v2` into `~/.config/opencode` and this repository's
`.agents/skills` into `~/.agents/skills`; OpenCode discovers those locations
natively. See [Installation](#installation). This repository intentionally does
not ship an installation script.

- `.opencode-auto-v2` is intended for isolated development environments. It
  reads the planner's model from `OPENCODE_PLAN_MODEL`, the model of Build and
  the researcher from `OPENCODE_DEFAULT_MODEL`, the executor's model from
  `OPENCODE_FAST_MODEL`, and the reviewer's model from
  `OPENCODE_REVIEW_MODEL` (see [Per-machine models](#per-machine-models)), and
  uses the native
  worktree adapter described below. It allows normal repository edits, commands,
  delegation, verification, and task worktrees under `~/work/worktrees`. It denies
  common destructive command forms and native access to credential directories,
  but it is not an OS sandbox: broad Bash access can bypass path-based rules.
  Use this profile only in an isolated environment.
  Install the complete profile, including `plugins/` and `instructions/`.

OpenCode reloads configuration, agents, commands, skills, plugins, and MCP
servers after a profile change. Use `/reload` to force a full reload when needed.
The profile's `cli.json` enables terminal-title updates, so session-title changes
can also appear in a supporting terminal window or terminal-emulator tab, and
system notifications and sounds when a session finishes or needs attention.
OpenCode V2 no longer reads `tui.json`; delete it from an existing installation.
The profile also enables built-in language servers (`"lsp": true`), so agents
see type and lint diagnostics right after each edit.

## Installation

### 1. This toolkit

```sh
git clone https://github.com/ivantocon-aircury/ai-toolkit.git ~/work/ai-toolkit
mkdir -p ~/.config/opencode
cp -r ~/work/ai-toolkit/.opencode-auto-v2/. ~/.config/opencode/
```

Copy rather than link: OpenCode writes machine-specific files into
`~/.config/opencode` (such as `service.json`, which stores the secrets set with
`opencode service set env`), and a link would put them inside this repository's
working tree. The copy merges into the directory and leaves those files alone.
To update, run `git pull` in the clone and repeat the `cp`. Files deleted from
the repository are not removed from the copy; delete them by hand.

Install skills with the [`skills` CLI](https://www.npmjs.com/package/skills)
(Node.js 22.20 or newer). Select the OpenCode target when prompted. These
examples use this repository's GitHub source so the CLI can track updates:

```sh
npx skills add ivantocon-aircury/ai-toolkit --list  # preview available skills
```

#### Global workflow skills

Install the reusable interaction, Git, worktree, and card workflows once for
your user. The worktree skills require this toolkit's native worktree plugin.

```sh
npx skills add ivantocon-aircury/ai-toolkit -g --skill \
  ask-question create-card refine-card work-on extract-rule skill-auditor \
  inspect-git-state verify-changes commit-changes push-branch \
  create-pull-request development-lifecycle worktree-workflow \
  create-worktree clean-worktree audit-worktrees
```

These are installed outside the project. This selection does not remove skills
already installed globally; inspect `npx skills list -g` before deciding
whether to remove any. The CLI's update command operates on its tracked installs:

```sh
npx skills update -g --source ivantocon-aircury/ai-toolkit
```

#### Project-specific skills

Run the relevant commands from the **target project's root**, without `-g`.
Choose only skills that fit the project's dependencies and conventions.

```sh
# PHP and Symfony
npx skills add ivantocon-aircury/ai-toolkit --skill php-code-style 'symfony-*'

# React
npx skills add ivantocon-aircury/ai-toolkit --skill \
  react-components frontend-styling frontend-testing

# Next.js App Router, when used
npx skills add ivantocon-aircury/ai-toolkit --skill nextjs-app-router

# Add only the libraries actually used by the project
npx skills add ivantocon-aircury/ai-toolkit --skill \
  react-controlled-form-widgets react-hook-form-yup react-query-api \
  react-tanstack-table react-toastify tailwindcss next-auth-app-router
```

For an Expo project, the Expo team's skills can also be installed separately:

```sh
npx skills add expo/skills --skill '*'
```

Project installs modify the target project and may create or update
`skills-lock.json` and agent skill directories. Review those changes and agree
with the team whether to track them. The CLI defaults to project scope, but a
local or global Skills CLI configuration can change that default; check it
before installation. After reviewing upstream changes, update this toolkit's
tracked project skills from the project root:

```sh
npx skills update -p --source ivantocon-aircury/ai-toolkit
```

Use `npx skills update -p --source expo/skills` for Expo skills installed from
that source. These commands do not update a plain-copy installation; avoid
mixing installation methods for the same skill. Updates are not automatic.

### 2. Skills from other repositories

The same CLI installs skills from any GitHub repository, so toolkit and external
skills live side by side:

```sh
npx skills add <owner>/<repo> --list                  # see what it offers
npx skills add <owner>/<repo> -s <skill> -g
npx skills update -g                                  # update installed skills
npx skills remove <skill> -g
```

Review a third-party skill before installing it: skills are instructions your
agent follows, and `-y` skips the confirmation prompt.

#### Recommended external skills

These optional skills stay managed by their upstream projects, not copied into
this toolkit. Review their instructions and upstream changes before installing
or updating.

**Caveman** provides a concise response style. Install only the
[upstream skill](https://github.com/JuliusBrussee/caveman) globally:

```sh
npx skills add JuliusBrussee/caveman --skill caveman -g  # install
npx skills update caveman -g                             # update
```

This installs the skill only, not Caveman's optional CLI or proxy. The Skills
CLI requires Node.js 22.20 or newer.

**Playwright CLI** provides browser automation skills. Install or update its
CLI and bundled skills together:

```sh
npm install -g @playwright/cli@latest
playwright-cli install --skills=agents --global
```

Re-run both commands to update. See [Playwright](#3-playwright-cli-and-skills)
for requirements and alternatives; use only one installation method for its
skills. Updates for either skill are not automatic.

### 3. Playwright (CLI and skills)

Playwright's skills ship with its CLI, which is token-efficient for coding agents
compared with Playwright MCP. Requires Node.js 20 or newer.

```sh
npm install -g @playwright/cli@latest
playwright-cli install --skills=agents --global       # into ~/.agents/skills
```

`--skills` defaults to `claude` (`.claude/skills`); `agents` targets the
`.agents/skills` location OpenCode reads, and `--global` uses the home directory
instead of the current project. The same skill can come from the `skills` CLI:
`npx skills add microsoft/playwright-cli -g`. Use one method, not both.
Update by re-running the install after upgrading the package.

**Browsers.** A browser must exist wherever `playwright-cli` runs, and the agent's
shell runs on the host. Because projects run Playwright in containers, the
toolkit does not install browsers on the host by default; the CLI and skills are
small, and the skills are what make the agent reach for Playwright.
Decide per project where the agent drives a browser, and document it in that
project's instructions:

- **In the project's container**: install the CLI and browsers there and have the
  agent run the commands in it, as the project's execution environment prescribes.
  The host needs only the skill files.
- **On the host**: only on machines where the agent should browse ad hoc outside a
  project's container (exploratory checks, screenshots, debugging a UI it just
  changed), run `playwright-cli install-browser chromium`, adding `--with-deps`
  on Linux for the system libraries.
- **Attach to an existing browser**: `playwright-cli attach --endpoint=<url>` or
  `--cdp=<url>` connects to a browser that is already running. Reaching one in a
  container needs a published port, so avoid it unless the project accepts that.

### 4. MCP servers

The profile's `mcp.servers` entry configures these:

| Server | Needs | Notes |
| --- | --- | --- |
| `context7` | Node.js (`npx`); `CONTEXT7_API_KEY` recommended | Current library documentation. The profile passes `CONTEXT7_API_KEY` to the server as its API key; without it the server runs keyless with lower rate limits. |
| `maestro` | [Maestro CLI](https://docs.maestro.dev/maestro-cli/how-to-install-maestro-cli) on `PATH` | Mobile and web UI test authoring and execution. The server is bundled in the CLI (`maestro mcp`); upgrading the CLI upgrades it. Cloud tools need `maestro login` or `MAESTRO_CLOUD_API_KEY`. |
| `next-devtools` | Node.js 20.19+, Next.js 16+ dev server running | Runtime errors, routes, and logs from `/_next/mcp`. Pinned version; telemetry disabled with `NEXT_TELEMETRY_DISABLED=1`. |

Install the Maestro CLI before starting OpenCode; without it that one server
fails to start. Run `/reload` after changing the profile.

#### Maestro CLI

The CLI needs Java 17 or higher, with `JAVA_HOME` pointing to it; check with
`java -version`. Install it with the
[official installer](https://docs.maestro.dev/maestro-cli/how-to-install-maestro-cli)
on Linux or macOS:

```sh
curl -fsSL "https://get.maestro.mobile.dev" | bash
```

On macOS, Homebrew works too:

```sh
brew tap mobile-dev-inc/tap
brew trust --formula mobile-dev-inc/tap/maestro
brew install mobile-dev-inc/tap/maestro
```

The installer places the CLI in `~/.maestro/bin`. If `maestro` is not found in a
new shell, add it to `PATH` in `~/.zshrc` (or `~/.bashrc`):

```sh
export PATH="$PATH:$HOME/.maestro/bin"
```

Verify the installation with `maestro --help`, then start OpenCode again so it
spawns `maestro mcp`. On machines that don't need Maestro, skip the
installation; only that server fails to start.

#### Context7 API key

Create a free key at [context7.com/dashboard](https://context7.com/dashboard)
and set it once per machine on the background service, replacing `<key>`:

```sh
opencode service set env CONTEXT7_API_KEY <key>
opencode service start
```

The profile reads it with `{env:CONTEXT7_API_KEY}`, so the secret never lives in the
repository. Setting service configuration stops the service, so start it again
(see [Background Service](#background-service)). Without the variable, Context7
still works but with lower rate limits.

### 5. WakaTime

The profile loads the `opencode-wakatime` plugin, which sends heartbeats through
`wakatime-cli` (the plugin downloads it on first use). `wakatime-cli` reads its
API key from `WAKATIME_API_KEY`, and the plugin passes the service environment on,
so no `~/.wakatime.cfg` is needed. Copy your key from
[wakatime.com/api-key](https://wakatime.com/api-key) and set it on the service:

```sh
opencode service set env WAKATIME_API_KEY <key>
opencode service start
```

The key never lives in the repository. Without it, and without an `api_key` in
`~/.wakatime.cfg`, no time is tracked. To read it from another location, set
`WAKATIME_HOME` the same way; it relocates the config and logs.

## Background Service

Run OpenCode as the background service. Configure it once per machine; the
settings persist in `~/.config/opencode/service.json`, which is machine-specific:
do not overwrite or delete it when installing or syncing the profile.

```sh
# Listen address and port. 127.0.0.1 accepts local connections only;
# 0.0.0.0 accepts connections from other hosts on the network.
opencode service set hostname 127.0.0.1   # or: opencode service set hostname 0.0.0.0
opencode service set port 4096

# Plan, default, fast, and review models: pick the GPT or Claude set
# from "Per-machine models" below.
opencode service set env OPENCODE_PLAN_MODEL <provider/model>
opencode service set env OPENCODE_DEFAULT_MODEL <provider/model>
opencode service set env OPENCODE_FAST_MODEL <provider/model>
opencode service set env OPENCODE_REVIEW_MODEL <provider/model>

# Temporary files (see below)
opencode service set env CLAUDE_CODE_TMPDIR /tmp/opencode

# Optional: route Claude Agent through the Aircury gateway (see below)
opencode service set env ANTHROPIC_BASE_URL https://proxy.gate.aircury.net
opencode service set env ANTHROPIC_AUTH_TOKEN <token>

# Context7 API key (see "MCP servers" above)
opencode service set env CONTEXT7_API_KEY <key>

# WakaTime API key (see "WakaTime" above)
opencode service set env WAKATIME_API_KEY <key>

# Start the service
opencode service start
```

Setting service configuration stops the service, so run `opencode service start`
after any change. `opencode service status` shows whether it is running.
Use `0.0.0.0` only on a trusted network or behind a firewall: it exposes the
server, including its shell and file access, to every host that can reach the port.

### Per-machine models

The profile reads four models from the service environment, so the same files
work on machines with different providers. Plan with the strongest model, then
build with a cheaper one:

| Variable | Used by |
| --- | --- |
| `OPENCODE_PLAN_MODEL` | `plan` agent: the strongest model, used to plan (`agents.plan.model`). |
| `OPENCODE_DEFAULT_MODEL` | Build and normal tasks (root `model`), and the `researcher`. |
| `OPENCODE_FAST_MODEL` | The `executor` command runner (`agents.executor.model`). |
| `OPENCODE_REVIEW_MODEL` | The `reviewer` (`agents.reviewer.model`). |

```sh
# GPT (personal machine)
opencode service set env OPENCODE_PLAN_MODEL openai/gpt-6.2-sol
opencode service set env OPENCODE_DEFAULT_MODEL openai/gpt-6.1-terra
opencode service set env OPENCODE_FAST_MODEL openai/gpt-6-luna-fast#low
opencode service set env OPENCODE_REVIEW_MODEL openai/gpt-6.2-sol#high

# Claude (work machine, via the Claude Code integration)
opencode service set env OPENCODE_PLAN_MODEL claude-agent/opus
opencode service set env OPENCODE_DEFAULT_MODEL claude-agent/sonnet
opencode service set env OPENCODE_FAST_MODEL claude-agent/haiku
opencode service set env OPENCODE_REVIEW_MODEL claude-agent/opus#high
```

Run `opencode service start` afterwards.

Values use `provider/model` with an optional `#variant`. The root default
should keep no `#variant`, so the model's default reasoning effort applies;
agent models may carry one. The researcher reads `OPENCODE_DEFAULT_MODEL`
through `agents.researcher.model`, which keeps no variant either. If a variable
is unset, OpenCode falls back to the newest available supported model (default)
or the session's or parent's model (agents).

A model already selected for a session (for example through `/models`) may take
precedence over an agent's model: OpenCode stores the session's model separately
and selecting a primary agent does not change it. If switching to `plan` keeps
the build model, start a fresh session, or run planning through a command that
sets `agent: plan` (a command's agent model overrides the session model).

Upgrading from `OPENCODE_MODEL`: set `OPENCODE_DEFAULT_MODEL` to the same value;
the old variable is no longer read. Set the new `OPENCODE_PLAN_MODEL` too.

### Claude Agent through the Aircury gateway

The `claude-agent` provider runs Claude Code from the OpenCode service, so it
reads Claude Code's connection variables from the service environment, not from
your shell profile. Set them on the service to send Claude Agent through the
Aircury gateway, replacing `<token>` with your gateway token:

```sh
opencode service set env ANTHROPIC_BASE_URL https://proxy.gate.aircury.net
opencode service set env ANTHROPIC_AUTH_TOKEN <token>
opencode service start
```

- Leave `/v1` off the URL: Claude Code appends `/v1/messages` itself. The
  gateway only serves `/v1/messages`.
- With these variables set, Claude Agent uses the gateway instead of your
  Claude subscription login, and OpenCode shows no cost for a custom base URL.
  Unset them to return to the subscription:

  ```sh
  opencode service unset env ANTHROPIC_BASE_URL
  opencode service unset env ANTHROPIC_AUTH_TOKEN
  opencode service start
  ```

- Exporting the variables in `~/.zshrc` only affects new shells. It does not
  change a service that is already running, so use `service set env`.
- The token is stored in `~/.config/opencode/service.json`; do not commit or
  share that file.
- To limit the gateway to one model instead, set `settings.baseURL` and
  `settings.authToken` on that model under `providers.claude-agent.models` in
  `opencode.jsonc`; model settings override the provider's. Do not combine this
  with the per-project plugin below.

The service environment holds one token for every project. To use a different
gateway token for each project, see
[Per-project Claude gateway tokens](docs/claude-gateway-tokens.md).

### Temporary files

Agent temporary files belong under `/tmp/opencode`. The profile allows that
directory as an external directory, so files there don't trigger permission prompts.

- OpenCode uses `/tmp/opencode` as its temporary directory by default and
  directs agents to it; no setting is required. Check it with
  `opencode debug paths tmp`.
- Claude Code (the `claude-agent` provider) keeps its session scratchpad and
  attached images under `/tmp/claude-<uid>/` by default. Point it at the shared
  root with `opencode service set env CLAUDE_CODE_TMPDIR /tmp/opencode`; it then
  uses `/tmp/opencode/claude-<uid>/`. Claude Code ignores this variable in
  project settings, so set it on the service.
- Files an agent creates itself, such as a pull-request body passed to
  `gh pr create --body-file`, use whatever path the model chooses.
  `CLAUDE_CODE_TMPDIR` does not affect them, and the `claude-agent` provider
  replaces OpenCode's system prompt, so Claude models don't see OpenCode's
  hint about `/tmp/opencode`. The `instructions/development.md` rule tells
  every model to write such files under `/tmp/opencode`.

Other paths in `/tmp` still require approval.

### Timeline detail

The web and app clients store the session timeline settings themselves, not in
the profile, so set them once per client under **Settings → Timeline detail →
Advanced** (the preset slider then shows **Custom**):

| Item | Group | Collapse |
| --- | --- | --- |
| Shell | On | On |
| Edits | Off | On |
| Thinking | On | On |
| Subagents | Off | — |
| Notices | On | — |
| Other tools | On | — |
| Commentary | Off | — |

Keep every item visible (eye icon on). The settings collapse routine noise
(shell output, reasoning, tool calls, notices) while keeping each edited file,
subagent delegation, and the agent's progress commentary visible individually.

## Global Instructions

- `instructions/language.md` selects the default user-facing language.
- `instructions/development.md` defines precedence, focused implementation,
  autonomous completion, native-tool preference, verification principles, and
  naming the session `<card ref> - <card title>` whenever a task centers on a
  card, even without the `work-on` skill.
- `instructions/subagent-delegation.md` defines when to use the small subagent
  set without moving implementation decisions away from the main agent.
- `instructions/shareable-messages.md` delivers text meant to be posted
  elsewhere (comments, PR descriptions, chat messages) as lightly formatted
  Markdown inside a single code block for easy copying.

## Agents

- `build` is the default primary agent and owns implementation, verification,
  and the final answer for each task.
- `executor` runs clearly defined commands and analyzes output using the project's
  documented execution environment. It does not author code edits, although an
  explicitly requested formatter, generator, or Git command may change files.
- `researcher` performs substantial read-only codebase, Git history, or external
  investigation.
- `reviewer` independently reviews completed work for defects, regressions,
  missed requirements, security issues, convention drift, and missing tests.
  Findings about the change under review come first; issues noticed in
  untouched code are listed in a separate, lower-priority section and never
  affect the verdict. Severity and confidence are shown as text badges such as
  `[HIGH] [confidence: medium]`.

Subagents are bounded specialists with fresh context. The profile adds no
`subagent` permission rules, so OpenCode's defaults apply: two levels of
subagents, meaning a subagent may delegate to its own subagent, and any visible
subagent (including the built-in `general` and `explore`) may be launched. Results
return to the parent, and Build owns the final answer. One active child at a time
and delegating further only for clearly independent work are guidance in
`instructions/subagent-delegation.md`, not OpenCode settings. Build implements
directly and delegates on concrete triggers defined in
`instructions/subagent-delegation.md`: a `reviewer` pass after non-trivial
changes, `researcher` for cross-cutting investigation, and `executor` for slow
or noisy commands. Each specialist runs on the model its environment variable
selects, with fresh context, rather than adding an orchestration layer for
ordinary implementation work.

Subagents also have guardrails beyond their prompts:

- A `steps` cap stops a background child from looping indefinitely: 40 for the
  executor, 60 for the researcher and reviewer.
- The executor asks before `git commit` and `git push`, including forms with
  Git global options such as `-C`, `-c`, or `--no-pager`. Git aliases, wrapper
  scripts, or `sh -c` can still bypass glob rules, so treat this as a guardrail,
  not a security boundary.
- The researcher and reviewer get an allowlist of read-only Git commands. Git
  options that write files (`--output`) or run configured programs
  (`--ext-diff`) are denied, including abbreviated spellings. Pipes and
  redirects are denied even inside quoted arguments, so their prompts direct
  them to Git's `%xNN` format escapes instead.
- The reviewer cannot run tests or linters; it lists the checks Build should
  run to confirm each suspected defect.

| Agent | Model | Reasoning effort |
| --- | --- | --- |
| Plan | `OPENCODE_PLAN_MODEL`, e.g. Claude Opus 5.5 via Claude Code (`claude-agent/opus`) or GPT-6.2 Sol (`openai/gpt-6.2-sol`) | From the variant in the value, else model default |
| Build | `OPENCODE_DEFAULT_MODEL`, e.g. Claude Sonnet 5.5 via Claude Code (`claude-agent/sonnet`) or GPT-6.1 Terra (`openai/gpt-6.1-terra`) | Model default |
| Executor | `OPENCODE_FAST_MODEL`, e.g. GPT-6 Luna Fast | From the variant in the value, else model default |
| Researcher | `OPENCODE_DEFAULT_MODEL`, same as Build | Model default |
| Reviewer | `OPENCODE_REVIEW_MODEL`, e.g. GPT-6.2 Sol | From the variant in the value, e.g. High |

These are the profile's configured choices, not an automatic complexity router.
Use `/models` to select an available session model and the session controls to
select a supported reasoning variant:
prefer a fast capable choice for routine work and a stronger choice for difficult
or high-risk work. Escalate on evidence of stalled progress rather than repeatedly
switching. Session selections and provider availability take precedence; do not
assume an agent can change its own model. The catalog may not expose pricing.

OpenCode discovers `.agents/skills` in a project and `~/.agents/skills` globally;
the global profile's agents and instructions load from `~/.config/opencode`.
Installing copies means later repository edits require updating those copies;
reload only after installation. Built-in commands such as `/goal` are not defined
by this repository. Automatic compaction is enabled; for long tasks, a concise
checkpoint of the worktree, decisions, progress, checks, and next action helps
recovery without inventing a separate mandatory tracking system.

## Skills

Skills live under `.agents/skills/<area>/<name>/SKILL.md`. Keep each skill focused,
load related skills only when the task includes their concern, and avoid creating
a project skill with the same name merely to customize a global default. Project
instructions should provide those overrides.

### Git Workflows

- `inspect-git-state`: read-only repository and publication inspection.
- `worktree-workflow`: isolates every modifying task, first checking for related
  existing worktrees to reuse.
- `create-worktree`: prepares or selects a native task worktree under
  `~/work/worktrees/<project>/<branch-or-task>` and verifies session handoff.
  For new branches it fetches origin, reviews the remote branches, and picks the
  base, preferring a branch recommended in the project documentation.
- `clean-worktree`: explicitly removes one registered task worktree folder,
  its verified Docker containers, volumes, networks, built images, folder-scoped
  dev routing (such as Symfony proxy domains), and eligible local branch.
  It first stops host services started from the folder (processes running
  there, Symfony CLI servers, pm2 apps, user systemd units), never the agent,
  OpenCode, or its language servers.
  Explicit invocation discards all target files, including ignored files, and
  fixes ownership of container-created root files before removal.
  It lists unpublished branch commits and the tip SHA for recovery.
  Shared or unverifiable Docker resources, `/etc/hosts` entries, and other
  sessions on the folder are preserved and reported.
- `audit-worktrees`: checks every project under `~/work/worktrees` against
  main, master, preview, and staging; delegates explicitly approved cleanup.
- `verify-changes`: reviews the complete diff and runs discovered project checks.
- `commit-changes`: creates coherent commits using project message conventions.
- `push-branch`: safely publishes an intended branch without implicit force push.
- `create-pull-request`: verifies and creates or locates a GitHub pull request.
- `development-lifecycle`: composes the requested Git endpoint from atomic skills.

After verified work, the agent may offer a commit, push, and PR handoff with the
intended scope and destinations; it waits for approval before acting. An explicit
request to create a PR also authorizes the ordinary task-owned commits and push
needed for it, subject to project and tool-permission gates. PR lookup is
read-only. Force-push, merge, and worktree cleanup remain separate decisions.

The agent initiates native worktree creation when isolation is required.
The user does not need to create a worktree manually.
The adapter uses
`~/work/worktrees/<project>/<branch-with-slashes-as-hyphens>`,
attaches the task branch after native detached creation, copies dependencies
for new worktrees, and requests native session movement.
Direct UI/API creation without the adapter uses the configured shared parent
without the per-project adapter conventions.

For cleanup, explicitly select `clean-worktree` or mention it as
`@clean-worktree` in the UI.
Cleanup first moves the active session outside the target and verifies handoff,
stops the target's services, then performs the runtime and consent checks and
Docker cleanup before native removal.
The profile requests permission for native removal, with the target and force
flag shown; other native worktree operations retain their automatic flow.
It deletes the verified local branch only after folder and registrations are gone.
When native removal deregisters a worktree but leaves ignored residue (such as
`.idea/`, `node_modules/`, or build output), the adapter can remove that exact
folder only after revalidating its path, mounts, nested repositories/worktrees,
and a pre-removal authorized snapshot (all files when discard is approved).
It never exposes generic recursive
deletion or uses `rm -rf`. Unregistered leftover folders or damaged Git metadata
still require reported, targeted recovery outside the adapter.
No implementation, commit, or PR completion implicitly authorizes cleanup.

Run adapter checks with
`node --test .opencode-auto-v2/tests/task-worktrees.test.mjs`. The gateway token
plugin has its own checks:
`node --test .opencode-auto-v2/tests/claude-gateway-tokens.test.mjs`.

### Project Knowledge

- `extract-rule`: turns evidence from changes or review corrections into a
  confirmed, discoverable project rule without imposing a global taxonomy.

### Kanban

Use the active project's configured tracker integration and board conventions.

- `@create-card <notes>`: refines the request against project and board context,
  checks for duplicates, and creates a ready-to-work card with a clear title,
  a description that follows the board's template for the card type (or
  structured context, goal, scope, and acceptance criteria sections), and
  matching existing labels. It carries confirmed workflow decisions and useful
  planning context into an implementation handoff and attaches approved
  generated workflow files. It shows the complete draft and attachments for
  confirmation before creating. For board-backed workflows it proposes a
  column, defaulting to the one you name, then the repository's documented
  column, then `Backlog`; issue-only trackers do not require a board.
- `@refine-card <reference or link>`: reviews an existing card written by a
  person against the repository and related cards, and proposes a rewrite
  with a clear title, structured description, acceptance criteria, and open
  questions. Keeps the author's original text, doesn't move the card, and
  updates the board only after you approve the proposed changes.
- `@work-on [reference or link]`: picks the card you reference, otherwise
  a card created earlier in the session, otherwise the top card in the
  "to work on" column (the one you name, the repository's documented column,
  or `Backlog`; if none exists, it lists the board's columns and asks).
  Renames the active session to `<card ref> - <card title>`, works in a
  dedicated worktree on a branch named with the card reference, and follows
  the project's workflow, reusing a confirmed choice and relevant card
  attachments where project rules permit. The repository's rules and processes
  always take priority over the skill's defaults. For each card move it reads
  the board's columns and proposes the next one, recommending the best fit.
  Every board action (moves, comments, field changes) requires your approval first. When
  the work is done, a single approval covers the commit, push, pull request,
  and move to review where applicable, each listed with its details. An
  identified issue can also be handled without a board; non-code work follows
  the project's completion flow without an empty pull request.

### Interaction

- `ask-question`: gathers decisions or confirmations through the host's
  permitted question interface, without requesting secrets in answers.
- `skill-auditor`: audits individual skills or collections for correctness,
  activation, safety, context efficiency, and benchmarkable improvements.
  Audits are read-only by default.

### PHP And Symfony

- `php-code-style`: PHP syntax, native types, PHPDoc, and version-aware style.
- `symfony-controllers`: HTTP boundaries, request mapping, authorization, and
  responses.
- `symfony-doctrine-migrations`: schema diffs, data migrations, and validation.
- `symfony-entities`: Doctrine mapping, relationships, state, and invariants.
- `symfony-repositories`: queries, filters, ordering, pagination, and persistence.
- `symfony-services`: multi-step application workflows and transaction boundaries.
- `symfony-voters`: authorization attributes, subjects, roles, and ownership.
- `symfony-external-integrations`: third-party clients and normalization boundaries.
- `symfony-test-data-generators`: deterministic fixtures, factories, and builders.
- `symfony-phpunit-functional-tests`: behavior-focused Symfony functional tests.

### React And Next.js

- `react-components`: component boundaries, props, rendering, and accessibility.
- `frontend-styling`: visual-system, responsive, and interaction-state guidance.
- `frontend-testing`: behavior-focused React and Next.js automated tests.
- `react-controlled-form-widgets`: non-native form control adapters.
- `react-hook-form-yup`: forms using the confirmed React Hook Form and Yup stack.
- `react-query-api`: TanStack Query transport, keys, mutations, and cache behavior.
- `react-tanstack-table`: TanStack Table grids and explicit client/server state.
- `react-toastify`: React Toastify container and notification behavior.
- `tailwindcss`: version-aware Tailwind utilities, tokens, and source detection.
- `nextjs-app-router`: version-aware App Router routes and server/client boundaries.
- `next-auth-app-router`: Auth.js or NextAuth.js App Router authentication.

## Maintenance

- Keep global instructions small and move detailed procedures into skills.
- Keep the installed profile and skill copies aligned with the intended revision.
- Validate configuration against `https://opencode.ai/config.json`.
- Keep agent names and skill frontmatter names unique and discoverable.
- Store evals beside the skill they exercise; do not create aggregate skill names
  that OpenCode cannot discover.
- Review the complete diff and run relevant validation after toolkit changes.
