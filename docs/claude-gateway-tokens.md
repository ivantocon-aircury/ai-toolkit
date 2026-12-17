# Per-project Claude gateway tokens

The `claude-gateway-tokens` plugin makes Claude Agent (Claude Code in OpenCode)
use a different Aircury gateway token for each project. The gateway and the
models stay the same; only the token changes. It needs OpenCode v2 and no change
in any project repository.

## How it works

Claude Code reads `ANTHROPIC_BASE_URL` and `ANTHROPIC_AUTH_TOKEN` from its
environment, and the service has only one environment. OpenCode can also pass
`settings.baseURL` and `settings.authToken` of a `claude-agent` model to Claude
Code for one location. Each project directory, and each of its worktrees, is
its own location. The plugin sets those two settings on the Claude Agent models
of each project, from a local mapping, with the token read from an environment
variable.

Worktrees use the token of their main checkout. A session moved to another
project uses that project's token from its next turn. Subagents, titles, and
compaction use the token of their session's project.

## Requirements

- OpenCode v2 and Claude Code installed for the `claude-agent` provider.
- The gateway must accept your tokens as `ANTHROPIC_AUTH_TOKEN` (a bearer token).

Tested with OpenCode 2.6.0 and Claude Code 2.1.318 against a local mock gateway,
not the real Aircury gateway.

## Install

The plugin is part of the profile. Deploy it with the usual copy:

```sh
cp ~/work/ai-toolkit/.opencode-auto-v2/* ~/.config/opencode -r -a
```

OpenCode loads it from `~/.config/opencode/plugins/`. Without the local file
below, it does nothing.

## Set up

### 1. Project mapping

Create `~/.config/opencode/claude-gateway.json` (plain JSON). The deploy does
not touch it.

```json
{
  "gateway": "https://proxy.gate.aircury.net",
  "unmapped": "block",
  "projects": [
    { "path": "~/work/numberclub", "tokenEnv": "ANTHROPIC_AUTH_TOKEN_NUMBERCLUB" },
    { "path": "~/work/smartgrade", "tokenEnv": "ANTHROPIC_AUTH_TOKEN_SMARTGRADE" }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `gateway` | Gateway URL, without `/v1`: Claude Code adds `/v1/messages`. Must be `https` (`http` only for localhost). |
| `unmapped` | What to do in a project with no entry. `block` (default) disables Claude Agent there. `default` leaves Claude Agent as configured, which uses the service's own `ANTHROPIC_*` variables. |
| `projects[].path` | The project's main checkout. Its worktrees match it too. |
| `projects[].tokenEnv` | Environment variable that holds the token. |
| `enabled` | Optional. `false` pauses the plugin. |

Edits to this file, including creating it, apply on a project's next prompt. No
reload or restart is needed. To use another path, set
`OPENCODE_CLAUDE_GATEWAY_CONFIG` in the service environment.

### 2. Tokens

```sh
opencode service set env ANTHROPIC_AUTH_TOKEN_NUMBERCLUB "<token>"
opencode service set env ANTHROPIC_AUTH_TOKEN_SMARTGRADE "<token>"
opencode service start
```

To update a token, run the same command with the new value. To remove one, run
`opencode service unset env ANTHROPIC_AUTH_TOKEN_NUMBERCLUB`. Restart with
`opencode service start` after either, because the service reads its
environment at start. Switching between projects needs no restart.

Keep the `ANTHROPIC_BASE_URL` and `ANTHROPIC_AUTH_TOKEN` you already have in the
service only if you want a fallback for `"unmapped": "default"`.

Claude Code also receives the rest of the service environment. Other
`ANTHROPIC_*` variables, such as `ANTHROPIC_CUSTOM_HEADERS`, still apply, so do
not put an `Authorization` header in them. `ANTHROPIC_API_KEY` must not be set
in the service: it would be sent next to the project token, so the plugin
blocks every mapped project while it is set.

## When something is wrong

Claude Agent is disabled for that project instead of using another token. The
models show as unavailable ("Model unavailable: claude-agent/..."), and the
reason is written once to the server output. They are also pointed at an
unreachable local address with a dummy token, so no other path can reach
Claude Code with a real credential. This happens when:

- the project has no entry and `unmapped` is `block`
- the entry's variable is unset, empty, or not a valid header value
- `ANTHROPIC_API_KEY` is set in the service environment
- the file is invalid, or was deleted after it had been loaded once (use
  `enabled: false` to pause). This is remembered across restarts.

Separately, OpenCode checks the settings Claude Code will really get. If a
model, a variant, or another config file sets its own `baseURL`, `authToken`, or
`apiKey` for a Claude Agent model, that model fails with "Cannot initialize
claude-agent/..." and a warning in the server output, instead of sending the
project token somewhere else.

Other providers are never touched.

## Disable

- Pause: set `"enabled": false` in `claude-gateway.json`.
- Turn off completely: add `{ "plugins": ["-toolkit.claude-gateway-tokens"] }`
  to `~/.config/opencode/opencode.json`. Do not edit `opencode.jsonc`, because
  the deploy overwrites it.

## Security and limitations

- The token is part of the model settings of that project, so OpenCode's model
  API (`GET /api/model`) returns it to anyone who can call the server. They need
  the server password, and tokens are already stored in `service.json`. The
  provider API and the config API do not return it.
- The plugin does not write tokens to the process environment, configuration,
  or logs.
- Claude Code's own login check and web search start Claude Code with the
  provider-level settings, not the project's. They use the service's
  `ANTHROPIC_*` variables, never a project token.
- A session with no model chosen can fall back to another provider when Claude
  Agent is disabled in its project.
- Projects match the exact main checkout path, not parent directories.
- Without a mapping file, or with `"unmapped": "default"`, Claude Agent keeps
  using the service's `ANTHROPIC_*` variables.
- Do not set `settings.baseURL` or `settings.authToken` on individual
  `claude-agent` models (as the README's single-model gateway option does)
  in a project that is mapped. The plugin detects it and disables that model.

Run the tests with
`node --test .opencode-auto-v2/tests/claude-gateway-tokens.test.mjs`.
