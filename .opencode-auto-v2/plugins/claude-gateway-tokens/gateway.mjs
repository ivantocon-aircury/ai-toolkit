import { readFileSync, realpathSync } from "node:fs"
import { homedir } from "node:os"
import { isAbsolute, join, resolve } from "node:path"

// Per-project gateway credentials for the Claude Agent provider.
//
// Claude Code makes the API calls, so OpenCode's request hooks never see them. Instead, each location (a project
// directory or one of its worktrees) gets its own provider settings, and OpenCode passes `settings.baseURL` and
// `settings.authToken` to Claude Code as ANTHROPIC_BASE_URL and ANTHROPIC_AUTH_TOKEN for that location only.
// The token is read from the process environment and never written back to it. See docs/claude-gateway-tokens.md.

export const PLUGIN_ID = "toolkit.claude-gateway-tokens"
export const PROVIDER_ID = "claude-agent"
const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/
// Visible ASCII only: the token ends up in an HTTP header inside Claude Code.
const TOKEN_VALUE = /^[\x21-\x7e]+$/
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"])

export function configPath(env = process.env) {
  if (env.OPENCODE_CLAUDE_GATEWAY_CONFIG) return resolve(env.OPENCODE_CLAUDE_GATEWAY_CONFIG)
  const base = env.XDG_CONFIG_HOME ? resolve(env.XDG_CONFIG_HOME) : join(homedir(), ".config")
  return join(base, "opencode", "claude-gateway.json")
}

function expandHome(path) {
  if (path === "~") return homedir()
  return path.startsWith("~/") ? join(homedir(), path.slice(2)) : path
}

// Compare real paths so a symlinked or differently spelled checkout still matches.
export function normalizePath(path) {
  const absolute = resolve(expandHome(path))
  try {
    return realpathSync(absolute)
  } catch {
    return absolute
  }
}

function parseGateway(value) {
  if (typeof value !== "string" || value === "") return { error: '"gateway" must be the gateway URL.' }
  let url
  try {
    url = new URL(value)
  } catch {
    return { error: '"gateway" is not a valid URL.' }
  }
  if (url.username || url.password) return { error: '"gateway" must not contain credentials.' }
  if (url.search || url.hash) return { error: '"gateway" must not contain a query or fragment.' }
  const secure = url.protocol === "https:"
  const loopback = url.protocol === "http:" && LOOPBACK.has(url.hostname)
  if (!secure && !loopback) return { error: '"gateway" must use https (http is allowed only for localhost).' }
  return { baseURL: `${url.origin}${url.pathname.replace(/\/+$/, "")}` }
}

// Returns { ok: true, config } or { ok: false, error }. Errors never include file contents.
export function parseConfig(text) {
  let raw
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: "The file is not valid JSON." }
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, error: "The file must contain a JSON object." }
  }
  const fail = (error) => ({ ok: false, error })
  const gateway = parseGateway(raw.gateway)
  if (gateway.error) return fail(gateway.error)
  const unmapped = raw.unmapped ?? "block"
  if (unmapped !== "block" && unmapped !== "default") return fail('"unmapped" must be "block" or "default".')
  if (raw.enabled !== undefined && typeof raw.enabled !== "boolean") return fail('"enabled" must be true or false.')
  if (!Array.isArray(raw.projects)) return fail('"projects" must be a list.')

  const projects = []
  for (const [index, entry] of raw.projects.entries()) {
    const label = `projects[${index}]`
    if (typeof entry !== "object" || entry === null) return fail(`${label} must be an object.`)
    for (const key of Object.keys(entry)) {
      if (key !== "path" && key !== "tokenEnv") return fail(`${label} has an unknown field "${key}".`)
    }
    if (typeof entry.tokenEnv !== "string" || !ENV_NAME.test(entry.tokenEnv)) {
      return fail(`${label}.tokenEnv must be an environment variable name.`)
    }
    if (typeof entry.path !== "string" || entry.path === "") return fail(`${label}.path must be a directory path.`)
    const expanded = expandHome(entry.path)
    if (!isAbsolute(expanded)) return fail(`${label}.path must be absolute or start with ~/.`)
    if (projects.some((other) => normalizePath(other.path) === normalizePath(expanded))) {
      return fail(`${label}.path duplicates another project entry.`)
    }
    projects.push({ path: expanded, tokenEnv: entry.tokenEnv })
  }
  return { ok: true, config: { baseURL: gateway.baseURL, unmapped, enabled: raw.enabled !== false, projects } }
}

// The file is tiny, so it is read whenever the plugin asks and cached by content.
export function createConfigSource(path) {
  let cachedText
  let parsed
  return {
    path,
    read() {
      let text
      try {
        text = readFileSync(path, "utf8")
      } catch (error) {
        cachedText = undefined
        parsed = undefined
        return error.code === "ENOENT" ? { state: "absent" } : { state: "invalid", error: "The file cannot be read." }
      }
      if (text !== cachedText || parsed === undefined) {
        parsed = parseConfig(text)
        cachedText = text
      }
      return parsed.ok ? { state: "ok", config: parsed.config } : { state: "invalid", error: parsed.error }
    },
  }
}

// What to do for one project: apply a token, leave Claude Agent as configured, or disable its models.
export function decide({ read, seen, project, env }) {
  if (read.state === "absent") {
    // A file that was there once and vanished (for example during an editor save) must not silently change who pays.
    return seen ? { action: "block", reason: "claude-gateway.json is missing." } : { action: "leave" }
  }
  if (read.state === "invalid") return { action: "block", reason: `claude-gateway.json is invalid: ${read.error}` }
  const { config } = read
  if (!config.enabled) return { action: "leave" }
  const wanted = normalizePath(project.canonical)
  const entry = config.projects.find((candidate) => normalizePath(candidate.path) === wanted)
  if (entry === undefined) {
    return config.unmapped === "default"
      ? { action: "leave" }
      : { action: "block", reason: `No Claude gateway token is configured for project ${project.canonical}.` }
  }
  const token = Object.hasOwn(env, entry.tokenEnv) ? env[entry.tokenEnv] : undefined
  if (token === undefined || token === "") {
    return { action: "block", reason: `${entry.tokenEnv} is not set for project ${project.canonical}.` }
  }
  if (!TOKEN_VALUE.test(token)) {
    return { action: "block", reason: `${entry.tokenEnv} contains characters that are not valid in a header.` }
  }
  // Claude Code receives the service environment too. An inherited API key would be sent next to the project's token.
  if (env.ANTHROPIC_API_KEY) {
    return { action: "block", reason: "ANTHROPIC_API_KEY is set in the service environment and would be sent with the project token. Unset it." }
  }
  return { action: "apply", baseURL: config.baseURL, token }
}

// A loopback port nothing listens on. A blocked project's models point here with a dummy token, so every path that
// reaches Claude Code fails closed, including ones that never look at whether the model is enabled.
export const SINK = "http://127.0.0.1:9"

// What the plugin writes into every Claude Agent model's settings.
export function connectionFor(state) {
  if (state.action === "apply") return { baseURL: state.baseURL, authToken: state.token }
  return { baseURL: SINK, authToken: "blocked-by-toolkit" }
}

// The settings OpenCode will really give Claude Code, after every config overlay, variant and model override.
function matches(options, state) {
  const expected = connectionFor(state)
  // A configured apiKey would travel next to the token as ANTHROPIC_API_KEY.
  return options?.baseURL === expected.baseURL && options?.authToken === expected.authToken && options?.apiKey === undefined
}

export async function setup(ctx, deps = {}) {
  const env = deps.env ?? process.env
  const source = deps.source ?? createConfigSource(configPath(env))
  const project = ctx.location.project
  const warned = new Set()
  // A non-secret marker that a mapping file has existed, kept across restarts and new locations, so that a deleted file
  // blocks instead of silently using the service's own credentials.
  let seen = (await ctx.storage.get("configured")) === true

  const evaluate = () => {
    const read = source.read()
    if (read.state !== "absent" && !seen) {
      seen = true
      void Promise.resolve(ctx.storage.set("configured", true)).catch(() => {})
    }
    return decide({ read, seen, project, env })
  }
  const same = (a, b) => a.action === b.action && a.reason === b.reason && a.baseURL === b.baseURL && a.token === b.token
  let state = evaluate()

  const warn = (reason) => {
    if (warned.has(reason)) return
    warned.add(reason)
    console.warn(`[${PLUGIN_ID}] Claude Agent is unavailable in this project. ${reason}`)
  }

  // The token goes into each model's settings, not the provider's: model settings are merged over the provider's, and
  // the provider-level paths that start Claude Code on their own (login check, web search) never see a project token.
  await ctx.model.transform((editor) => {
    if (state.action === "leave" || !editor.provider.get(PROVIDER_ID)) return
    if (state.action === "block") warn(state.reason)
    const connection = connectionFor(state)
    for (const id of editor.list(PROVIDER_ID).map((model) => model.id)) {
      editor.update(PROVIDER_ID, id, (model) => {
        model.settings = { ...model.settings, ...connection }
        // Disabled, not removed: a later config overlay would re-create a removed model, and a disabled model gives the
        // clear "Model unavailable" message.
        if (state.action === "block") model.enabled = false
      })
    }
  })

  // The last line of defense, and the one that sees the final merged options. A later overlay, a variant, a model
  // override, a re-enabled model or a plain `generate.text` call cannot send the token elsewhere or use another one.
  const guard = await ctx.aisdk.hook(
    "sdk",
    (event) => {
      if (state.action === "leave" || matches(event.options, state)) return
      warn("Claude Agent settings from another config override the gateway or token for this project.")
      event.sdk = undefined
    },
    { providerID: PROVIDER_ID },
  )

  // Edits to the mapping apply on the next prompt, without a restart. One refresh at a time, and the decision is only
  // kept once the registry has been rebuilt, so a failed reload is retried by the next prompt.
  let pending
  const refresh = async () => {
    const next = evaluate()
    if (same(state, next)) return
    const previous = state
    state = next
    try {
      await ctx.model.reload()
    } catch (error) {
      state = previous
      throw error
    }
  }
  const prompt = await ctx.session.hook("prompt", async () => {
    pending ??= refresh().finally(() => {
      pending = undefined
    })
    await pending
  })
  return async () => {
    await prompt.dispose()
    await guard.dispose()
  }
}
