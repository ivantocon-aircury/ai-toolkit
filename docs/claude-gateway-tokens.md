# Per-project Claude gateway tokens

The `claude-gateway-tokens` plugin sends each project's requests to the same
Claude gateway with that project's own token. The gateway, provider, and models
are shared; only the token changes. It needs OpenCode v2 and no change in any
project repository.

Requests go only to the gateway you configure. A project with no entry in
`projects` is refused instead of using another project's token, unless you set
an explicit `defaultTokenEnv`. Worktrees, moved
sessions, subagents, titles, and compaction use the token of their project.

## Requirements

- OpenCode v2 (tested with v2.5.1).
- A gateway provider that uses a native Anthropic package, such as
  `@opencode/ai/providers/anthropic-compatible`.
- The `claude-agent` provider is **not** supported: Claude Code makes its own
  API calls, so OpenCode's request hooks do not run for it.

## Install

The plugin is part of the profile. Deploy it with the usual copy:

```sh
cp ~/work/ai-toolkit/.opencode-auto-v2/* ~/.config/opencode -r -a
```

OpenCode loads it from `~/.config/opencode/plugins/`. Without the local file
below, it does nothing.

## Set up

### 1. Gateway provider

Keep your existing native gateway provider, or add one to
`~/.config/opencode/opencode.json`. Do not use `opencode.jsonc`: the copy above
overwrites it. Leave the credential out, because the plugin adds it.

```jsonc
{
  "providers": {
    "aircury": {
      "name": "Aircury Claude Gateway",
      "package": "@opencode/ai/providers/anthropic-compatible",
      "settings": { "baseURL": "https://proxy.gate.aircury.net/v1" },
      "models": {
        "sonnet": { "name": "Claude Sonnet", "modelID": "claude-sonnet-5-5" }
      }
    }
  }
}
```

### 2. Project mapping

Create `~/.config/opencode/claude-gateway.json` (plain JSON). The deploy does
not touch it.

```json
{
  "providerID": "aircury",
  "gateway": "https://proxy.gate.aircury.net",
  "auth": "bearer",
  "projects": [
    { "path": "~/work/whizz", "tokenEnv": "CLAUDE_TOKEN_WHIZZ" },
    { "path": "~/work/maypole", "tokenEnv": "CLAUDE_TOKEN_MAYPOLE" }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `providerID` | The gateway provider's ID. Only its requests are touched. |
| `gateway` | Expected gateway origin, optionally with a path. Must be `https`. |
| `auth` | `bearer` (default) or `x-api-key`. |
| `projects[].path` | The project's main checkout. Its worktrees match it too. |
| `projects[].tokenEnv` | Environment variable that holds the token. |
| `defaultTokenEnv` | Optional. Variable holding a token for projects that have no entry. Without it, unmapped projects are refused. A mapped project whose variable is unset is still refused, never given the default. It must differ from every project's `tokenEnv`. Any project whose path does not match an entry, including a typo or a worktree whose main checkout OpenCode cannot determine, gets this token. |
| `enabled` | Optional. `false` pauses the plugin. |

Changes to the mappings apply to the next request. After creating the file
for the first time, or changing `providerID`, run `/reload`.

### 3. Tokens

```sh
opencode service set env CLAUDE_TOKEN_WHIZZ "<token>"
opencode service set env CLAUDE_TOKEN_MAYPOLE "<token>"
opencode service start
```

To update a token, run the same command with the new value. To remove one, run
`opencode service unset env CLAUDE_TOKEN_WHIZZ`. Restart with
`opencode service start` after either, because the service reads its
environment at start. Switching between projects needs no restart.

Finally, select the gateway models, for example
`opencode service set env OPENCODE_DEFAULT_MODEL aircury/sonnet`.

## Disable

- Pause: set `"enabled": false` in `claude-gateway.json`.
- Turn off completely: add `{ "plugins": ["-toolkit.claude-gateway-tokens"] }`
  to `~/.config/opencode/opencode.json`.

Deleting `claude-gateway.json` while the plugin is loaded refuses gateway
requests rather than falling back to another credential. Use `enabled: false`.

## Troubleshooting

Refused requests return a message that names the problem. It never contains a
token.

| Message | Fix |
| --- | --- |
| No Claude gateway token is configured for project ... | Add the project to `projects`, or set `defaultTokenEnv`. |
| `<VARIABLE>` is not set for project ... | Register the variable (it can be the default's) and run `opencode service start`. |
| The request destination is not the configured gateway | Make the provider's `baseURL` and `gateway` use the same origin and path. |
| ... is invalid: ... | Fix the field named in the message. |

If nothing changes after creating the file, run `/reload`.

## Limitations

- `claude-agent` is not supported.
- One gateway provider per machine.
- Projects match the exact main checkout path, not parent directories.
- Tested against a local mock gateway, not the real Aircury gateway.

Run the tests with
`node --test .opencode-auto-v2/tests/claude-gateway-tokens.test.mjs`.

## Alternative: parent-directory configuration

Without the plugin, put the token in an `opencode.json` in a directory that
holds the project checkouts. OpenCode merges config files from the working
directory up to the filesystem root:

```jsonc
// ~/work/whizz/opencode.json
{
  "providers": {
    "aircury": { "settings": { "authToken": "{env:CLAUDE_TOKEN_WHIZZ}" } }
  }
}
```

Register the variable with `opencode service set env`. This does not cover
worktrees created outside that directory, such as `~/work/worktrees/...`, and
it does not check the destination or refuse when a token is missing.
