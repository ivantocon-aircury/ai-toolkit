import { readFileSync, realpathSync } from "node:fs"
import { homedir } from "node:os"
import { isAbsolute, join, resolve } from "node:path"

// Per-project credentials for one Claude gateway provider.
//
// The plugin hooks `http.request` for the configured provider only. For each request it checks the destination,
// identifies the session's project, reads that project's token from the process environment and sets it on that one
// request. Nothing is written to the environment, configuration, storage, or logs. See docs/claude-gateway-tokens.md.

export const PLUGIN_ID = "toolkit.claude-gateway-tokens"
const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/
// Visible ASCII only. Rejecting anything else keeps a bad value from ever reaching a header error message.
const TOKEN_VALUE = /^[\x21-\x7e]+$/
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"])
const CREDENTIAL_HEADERS = ["authorization", "x-api-key"]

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
  if (typeof value !== "string" || value === "") return { error: '"gateway" must be the gateway URL or origin.' }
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
  return { origin: url.origin, pathPrefix: url.pathname.replace(/\/+$/, "") }
}

// Returns { ok: true, config } or { ok: false, providerID?, error }. Errors never include file contents.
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
  const providerID = typeof raw.providerID === "string" && raw.providerID !== "" ? raw.providerID : undefined
  const fail = (error) => ({ ok: false, providerID, error })
  if (providerID === undefined) return fail('"providerID" must be the gateway provider ID.')
  const gateway = parseGateway(raw.gateway)
  if (gateway.error) return fail(gateway.error)
  const auth = raw.auth ?? "bearer"
  if (auth !== "bearer" && auth !== "x-api-key") return fail('"auth" must be "bearer" or "x-api-key".')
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
    // Paths are resolved again on every request (see tokenEnvFor), so a directory or symlink created after the file was
    // read still matches. This only detects duplicates.
    if (projects.some((other) => normalizePath(other.path) === normalizePath(expanded))) {
      return fail(`${label}.path duplicates another project entry.`)
    }
    projects.push({ path: expanded, tokenEnv: entry.tokenEnv })
  }
  if (raw.defaultTokenEnv !== undefined && projects.some((entry) => entry.tokenEnv === raw.defaultTokenEnv)) {
    return fail('"defaultTokenEnv" must differ from every project tokenEnv, or unmapped projects would use that project\'s token.')
  }
  if (raw.defaultTokenEnv !== undefined && (typeof raw.defaultTokenEnv !== "string" || !ENV_NAME.test(raw.defaultTokenEnv))) {
    return fail('"defaultTokenEnv" must be an environment variable name.')
  }
  if (raw.enabled !== undefined && typeof raw.enabled !== "boolean") return fail('"enabled" must be true or false.')
  return { ok: true, config: { providerID, ...gateway, auth, enabled: raw.enabled !== false, defaultTokenEnv: raw.defaultTokenEnv, projects } }
}

// Re-reads the file only when it changes, so edits apply to the next request without a restart.
export function createConfigSource(path) {
  let cachedText
  let parsed
  return {
    path,
    read() {
      // The file is tiny, so it is read on every request and cached by content. Timestamps are not trusted: a
      // same-size edit within the clock resolution would otherwise keep the old mapping.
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
      return parsed.ok
        ? { state: "ok", config: parsed.config }
        : { state: "invalid", providerID: parsed.providerID, error: parsed.error }
    },
  }
}

export function destinationAllowed(config, requestURL) {
  let url
  try {
    url = new URL(requestURL)
  } catch {
    return false
  }
  if (url.origin !== config.origin) return false
  if (config.pathPrefix === "") return true
  return url.pathname === config.pathPrefix || url.pathname.startsWith(`${config.pathPrefix}/`)
}

export function tokenEnvFor(config, project) {
  // The default applies only to projects with no entry. A mapped project never falls back to it.
  const wanted = normalizePath(project.canonical)
  const entry = config.projects.find((candidate) => normalizePath(candidate.path) === wanted)
  return entry?.tokenEnv ?? config.defaultTokenEnv
}

function refusal(status, type, message) {
  return new Response(JSON.stringify({ type: "error", error: { type, message: `[claude-gateway-tokens] ${message}` } }), {
    status,
    headers: { "content-type": "application/json" },
  })
}

function stripCredentials(headers) {
  for (const name of CREDENTIAL_HEADERS) headers.delete(name)
}

// Answering with a response instead of throwing keeps the failure readable: session hooks have no error channel, and a
// thrown error would surface as an internal defect. The request is never sent.
function block(event, response) {
  stripCredentials(event.request.headers)
  event.response = response
}

export async function setup(ctx, deps = {}) {
  const env = deps.env ?? process.env
  const source = deps.source ?? createConfigSource(configPath(env))
  const initial = source.read()
  if (initial.state === "absent") return
  if (initial.state === "invalid" && initial.providerID === undefined) {
    console.warn(`[${PLUGIN_ID}] ${source.path} is ignored: ${initial.error}`)
    return
  }
  if (initial.state === "invalid") console.warn(`[${PLUGIN_ID}] ${source.path} is invalid; gateway requests are blocked: ${initial.error}`)

  const project = ctx.location.project
  const providerID = initial.state === "ok" ? initial.config.providerID : initial.providerID

  const registration = await ctx.session.hook(
    "http.request",
    async (event) => {
      const current = source.read()
      // Once loaded, a missing file fails closed: the provider's own credential must never be used by accident,
      // for example during an editor save that briefly deletes the file. Pause with "enabled": false instead.
      if (current.state === "absent") {
        return block(event, refusal(401, "authentication_error", `${source.path} is missing, so no credential was attached.`))
      }
      if (current.state === "ok" && current.config.enabled === false) return
      // The hook's provider scope was fixed when the plugin loaded. If the file now names another provider, this one
      // is no longer the gateway and is left alone.
      const named = current.state === "ok" ? current.config.providerID : current.providerID
      if (named !== undefined && named !== event.model.providerID) return
      if (current.state === "invalid") {
        return block(event, refusal(401, "authentication_error", `${source.path} is invalid: ${current.error}`))
      }
      const config = current.config

      if (!destinationAllowed(config, event.request.url)) {
        return block(event, refusal(403, "permission_error", "The request destination is not the configured gateway, so no credential was attached."))
      }

      let session
      try {
        session = await ctx.session.get({ sessionID: event.sessionID })
      } catch {
        return block(event, refusal(401, "authentication_error", "The session's project could not be verified, so no credential was attached."))
      }
      if (session.projectID !== project.id) {
        return block(event, refusal(401, "authentication_error", "The session does not belong to the project this request was prepared for, so no credential was attached."))
      }

      const where = project.canonical
      const tokenEnv = tokenEnvFor(config, project)
      if (tokenEnv === undefined) {
        return block(event, refusal(401, "authentication_error", `No Claude gateway token is configured for project ${where}. Add it to ${source.path}.`))
      }
      const token = Object.hasOwn(env, tokenEnv) ? env[tokenEnv] : undefined
      if (token === undefined || token === "") {
        return block(event, refusal(401, "authentication_error", `${tokenEnv} is not set for project ${where}. Register it with: opencode service set env ${tokenEnv} <token>, then restart the service.`))
      }
      if (!TOKEN_VALUE.test(token)) {
        return block(event, refusal(401, "authentication_error", `${tokenEnv} contains characters that are not valid in a header.`))
      }

      stripCredentials(event.request.headers)
      if (config.auth === "bearer") event.request.headers.set("authorization", `Bearer ${token}`)
      else event.request.headers.set("x-api-key", token)
    },
    { providerID },
  )
  return () => registration.dispose()
}
