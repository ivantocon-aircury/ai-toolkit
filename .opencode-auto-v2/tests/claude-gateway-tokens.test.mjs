import assert from "node:assert/strict"
import { mkdtemp, mkdir, rm, symlink, utimes, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { configPath, createConfigSource, destinationAllowed, parseConfig, setup } from "../plugins/claude-gateway-tokens/gateway.mjs"

const GATEWAY = "https://proxy.gate.aircury.net"
const WHIZZ_TOKEN = "whizz-secret-token-0001"
const MAYPOLE_TOKEN = "maypole-secret-token-0002"

async function sandbox(t) {
  const root = await mkdtemp(join(tmpdir(), "toolkit-claude-gateway-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  return root
}

async function writeConfig(root, value) {
  const path = join(root, "claude-gateway.json")
  await writeFile(path, typeof value === "string" ? value : JSON.stringify(value))
  return path
}

function baseConfig(root, extra = {}) {
  return {
    providerID: "aircury",
    gateway: GATEWAY,
    projects: [
      { path: join(root, "whizz"), tokenEnv: "CLAUDE_TOKEN_WHIZZ" },
      { path: join(root, "maypole"), tokenEnv: "CLAUDE_TOKEN_MAYPOLE" },
    ],
    ...extra,
  }
}

const ENV = { CLAUDE_TOKEN_WHIZZ: WHIZZ_TOKEN, CLAUDE_TOKEN_MAYPOLE: MAYPOLE_TOKEN }

// One plugin instance, like OpenCode creates per location. `sessions` maps session IDs to the project they belong to.
async function load({ path, env = ENV, project, sessions = {}, directory }) {
  const hooks = []
  const warnings = []
  const warn = console.warn
  console.warn = (message) => warnings.push(String(message))
  const ctx = {
    location: { directory: directory ?? project.canonical, project },
    session: {
      hook: async (name, callback, options) => {
        const hook = { name, callback, options, disposed: false }
        hooks.push(hook)
        return { dispose: async () => { hook.disposed = true } }
      },
      get: async ({ sessionID }) => {
        if (!(sessionID in sessions)) throw new Error("not found")
        return { projectID: sessions[sessionID] }
      },
    },
  }
  let cleanup
  try {
    cleanup = await setup(ctx, { env, source: createConfigSource(path) })
  } finally {
    console.warn = warn
  }
  return {
    hooks,
    warnings,
    cleanup,
    async send({ url = `${GATEWAY}/v1/messages`, providerID = "aircury", kind = "primary", sessionID = "ses_1", headers = {} } = {}) {
      const event = {
        sessionID,
        agent: "build",
        kind,
        model: { providerID, id: "claude-sonnet" },
        request: new Request(url, { method: "POST", headers, body: "{}" }),
        response: undefined,
      }
      for (const hook of hooks) {
        if (hook.disposed) continue
        if (hook.options?.providerID !== undefined && hook.options.providerID !== providerID) continue
        await hook.callback(event)
      }
      return event
    },
  }
}

const project = (id, canonical, directory = canonical) => ({ id, canonical, directory })
const bearer = (event) => event.request.headers.get("authorization")

async function refusal(event) {
  assert.ok(event.response, "the request should have been answered locally")
  const body = await event.response.clone().json()
  return { status: event.response.status, message: body.error.message }
}

test("does nothing without a local configuration", async (t) => {
  const root = await sandbox(t)
  const plugin = await load({ path: join(root, "missing.json"), project: project("prj_x", join(root, "whizz")) })
  assert.equal(plugin.hooks.length, 0)
  assert.deepEqual(plugin.warnings, [])
})

test("ignores a file that has no usable provider ID, and says so", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, "{ not json")
  const plugin = await load({ path, project: project("prj_x", join(root, "whizz")) })
  assert.equal(plugin.hooks.length, 0)
  assert.equal(plugin.warnings.length, 1)
  assert.doesNotMatch(plugin.warnings[0], /not json/)
})

test("default configuration path follows the OpenCode config directory", () => {
  assert.match(configPath({ XDG_CONFIG_HOME: "/x/cfg" }), /^\/x\/cfg\/opencode\/claude-gateway\.json$/)
  assert.equal(configPath({ OPENCODE_CLAUDE_GATEWAY_CONFIG: "/y/custom.json" }), "/y/custom.json")
  assert.match(configPath({}), /\/\.config\/opencode\/claude-gateway\.json$/)
})

test("attaches the project's token from its canonical checkout, whichever directory the session started in", async (t) => {
  const root = await sandbox(t)
  const canonical = join(root, "whizz")
  await mkdir(join(canonical, "packages", "api"), { recursive: true })
  const path = await writeConfig(root, baseConfig(root))
  // A session started in the root, a subdirectory, or a worktree resolves to the same project and canonical checkout.
  for (const directory of [canonical, join(canonical, "packages", "api"), join(root, "worktrees", "whizz-task")]) {
    const plugin = await load({
      path,
      project: project("prj_whizz", canonical, directory),
      directory,
      sessions: { ses_1: "prj_whizz" },
    })
    const event = await plugin.send({ headers: { authorization: "Bearer placeholder" } })
    assert.equal(event.response, undefined)
    assert.equal(bearer(event), `Bearer ${WHIZZ_TOKEN}`)
  }
})

test("matches a symlinked path", async (t) => {
  const root = await sandbox(t)
  await mkdir(join(root, "real"))
  await symlink(join(root, "real"), join(root, "whizz"))
  const path = await writeConfig(root, baseConfig(root))
  const plugin = await load({ path, project: project("prj_w", join(root, "real")), sessions: { ses_1: "prj_w" } })
  assert.equal(bearer(await plugin.send()), `Bearer ${WHIZZ_TOKEN}`)
})

test("concurrent sessions from different projects never share a token", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, baseConfig(root))
  const whizz = await load({ path, project: project("prj_whizz", join(root, "whizz")), sessions: { a: "prj_whizz", b: "prj_whizz" } })
  const maypole = await load({ path, project: project("prj_maypole", join(root, "maypole")), sessions: { c: "prj_maypole" } })
  // Compare a serialized snapshot as a boolean so a failure can never print the environment's values.
  const snapshot = () => JSON.stringify(Object.entries(process.env).sort())
  const before = snapshot()
  const events = await Promise.all(
    Array.from({ length: 40 }, (_, index) => {
      const target = index % 3 === 0 ? maypole : whizz
      return target.send({ sessionID: target === maypole ? "c" : index % 2 ? "a" : "b" }).then((event) => ({ target, event }))
    }),
  )
  for (const { target, event } of events) {
    assert.equal(bearer(event), `Bearer ${target === maypole ? MAYPOLE_TOKEN : WHIZZ_TOKEN}`)
  }
  assert.equal(snapshot() === before, true, "the process environment must not change")
})

test("subagents, automations, titles, compaction and generation use the same project token", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, baseConfig(root))
  const plugin = await load({
    path,
    project: project("prj_whizz", join(root, "whizz")),
    sessions: { parent: "prj_whizz", child: "prj_whizz", automation: "prj_whizz" },
  })
  for (const sessionID of ["parent", "child", "automation"]) {
    for (const kind of ["primary", "title", "compaction", "generate"]) {
      assert.equal(bearer(await plugin.send({ sessionID, kind })), `Bearer ${WHIZZ_TOKEN}`, `${sessionID}/${kind}`)
    }
  }
})

test("a session that no longer belongs to the instance's project gets no token", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, baseConfig(root))
  const plugin = await load({
    path,
    project: project("prj_whizz", join(root, "whizz")),
    sessions: { moved: "prj_maypole" },
  })
  const event = await plugin.send({ sessionID: "moved", headers: { authorization: "Bearer placeholder" } })
  assert.equal((await refusal(event)).status, 401)
  assert.equal(event.request.headers.has("authorization"), false)
  const unknown = await plugin.send({ sessionID: "missing" })
  assert.equal((await refusal(unknown)).status, 401)
})

test("an unmapped project is blocked and never receives another project's token", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, baseConfig(root))
  const plugin = await load({ path, project: project("prj_other", join(root, "other")), sessions: { ses_1: "prj_other" } })
  const event = await plugin.send({ headers: { authorization: "Bearer placeholder", "x-api-key": "placeholder" } })
  const { status, message } = await refusal(event)
  assert.equal(status, 401)
  assert.match(message, /No Claude gateway token is configured for project/)
  for (const secret of [WHIZZ_TOKEN, MAYPOLE_TOKEN]) assert.ok(!message.includes(secret))
  assert.equal(event.request.headers.has("authorization"), false)
  assert.equal(event.request.headers.has("x-api-key"), false)
})

test("defaultTokenEnv covers unmapped projects only, and a mapped project never falls back to it", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, baseConfig(root, { defaultTokenEnv: "CLAUDE_TOKEN_DEFAULT" }))
  const env = { ...ENV, CLAUDE_TOKEN_DEFAULT: "default-secret-token-0003" }
  const other = await load({ path, env, project: project("prj_o", join(root, "other")), sessions: { ses_1: "prj_o" } })
  assert.equal(bearer(await other.send()), "Bearer default-secret-token-0003")
  const mapped = await load({ path, env, project: project("prj_w", join(root, "whizz")), sessions: { ses_1: "prj_w" } })
  assert.equal(bearer(await mapped.send()), `Bearer ${WHIZZ_TOKEN}`)
  const { CLAUDE_TOKEN_WHIZZ: _, ...withoutWhizz } = env
  const unset = await load({ path, env: withoutWhizz, project: project("prj_w", join(root, "whizz")), sessions: { ses_1: "prj_w" } })
  const event = await unset.send()
  assert.match((await refusal(event)).message, /CLAUDE_TOKEN_WHIZZ is not set/)
  assert.equal(event.request.headers.has("authorization"), false)
  const missingDefault = await load({ path, env: ENV, project: project("prj_o", join(root, "other")), sessions: { ses_1: "prj_o" } })
  assert.match((await refusal(await missingDefault.send())).message, /CLAUDE_TOKEN_DEFAULT is not set/)
})

test("the default token never reaches an unexpected destination, and refusals strip credentials", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, baseConfig(root, { defaultTokenEnv: "CLAUDE_TOKEN_DEFAULT" }))
  const env = { ...ENV, CLAUDE_TOKEN_DEFAULT: "default-secret-token-0003" }
  const other = await load({ path, env, project: project("prj_o", join(root, "other")), sessions: { ses_1: "prj_o" } })
  const foreign = await other.send({ url: "https://evil.example/v1/messages", headers: { authorization: "Bearer placeholder" } })
  assert.equal((await refusal(foreign)).status, 403)
  assert.equal(foreign.request.headers.has("authorization"), false)
  // An empty mapped variable is refused even though a default exists.
  const empty = await load({ path, env: { ...env, CLAUDE_TOKEN_WHIZZ: "" }, project: project("prj_w", join(root, "whizz")), sessions: { ses_1: "prj_w" } })
  assert.match((await refusal(await empty.send())).message, /CLAUDE_TOKEN_WHIZZ is not set/)
  // A missing default is refused with its credential headers stripped.
  const missing = await load({ path, env: ENV, project: project("prj_o", join(root, "other")), sessions: { ses_1: "prj_o" } })
  const event = await missing.send({ headers: { authorization: "Bearer placeholder" } })
  assert.match((await refusal(event)).message, /CLAUDE_TOKEN_DEFAULT is not set/)
  assert.equal(event.request.headers.has("authorization"), false)
})

test("a mapped directory created or re-linked after the file was read still matches, instead of using the default", async (t) => {
  const root = await sandbox(t)
  await mkdir(join(root, "real"))
  const path = await writeConfig(root, {
    providerID: "aircury",
    gateway: GATEWAY,
    defaultTokenEnv: "CLAUDE_TOKEN_DEFAULT",
    projects: [{ path: join(root, "link", "whizz"), tokenEnv: "CLAUDE_TOKEN_WHIZZ" }],
  })
  const env = { ...ENV, CLAUDE_TOKEN_DEFAULT: "default-secret-token-0003" }
  const plugin = await load({ path, env, project: project("prj_w", join(root, "real", "whizz")), sessions: { ses_1: "prj_w" } })
  assert.equal(bearer(await plugin.send()), "Bearer default-secret-token-0003", "nothing exists yet")
  await symlink(join(root, "real"), join(root, "link"))
  await mkdir(join(root, "real", "whizz"))
  assert.equal(bearer(await plugin.send()), `Bearer ${WHIZZ_TOKEN}`)
})

test("a missing or malformed token is blocked with a message that names only the variable", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, baseConfig(root))
  const sessions = { ses_1: "prj_whizz" }
  const target = project("prj_whizz", join(root, "whizz"))
  for (const env of [{}, { CLAUDE_TOKEN_WHIZZ: "" }]) {
    const { status, message } = await refusal(await (await load({ path, env, project: target, sessions })).send())
    assert.equal(status, 401)
    assert.match(message, /CLAUDE_TOKEN_WHIZZ is not set/)
  }
  const bad = "line1\nsecret-line2"
  const { message } = await refusal(await (await load({ path, env: { CLAUDE_TOKEN_WHIZZ: bad }, project: target, sessions })).send())
  assert.match(message, /not valid in a header/)
  assert.ok(!message.includes("secret-line2"))
})

test("unexpected gateway destinations never receive a credential", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, baseConfig(root))
  const plugin = await load({ path, project: project("prj_whizz", join(root, "whizz")), sessions: { ses_1: "prj_whizz" } })
  const urls = [
    "https://api.anthropic.com/v1/messages",
    "http://proxy.gate.aircury.net/v1/messages",
    "https://proxy.gate.aircury.net:8443/v1/messages",
    "https://proxy.gate.aircury.net.evil.example/v1/messages",
  ]
  for (const url of urls) {
    const event = await plugin.send({ url, headers: { authorization: "Bearer placeholder" } })
    assert.equal((await refusal(event)).status, 403, url)
    assert.equal(event.request.headers.has("authorization"), false, url)
  }
})

test("a gateway path prefix is matched on segment boundaries", () => {
  const parsed = parseConfig(JSON.stringify({ providerID: "a", gateway: `${GATEWAY}/anthropic/`, projects: [] }))
  assert.ok(parsed.ok)
  assert.equal(destinationAllowed(parsed.config, `${GATEWAY}/anthropic/v1/messages`), true)
  assert.equal(destinationAllowed(parsed.config, `${GATEWAY}/anthropic`), true)
  assert.equal(destinationAllowed(parsed.config, `${GATEWAY}/anthropic-evil/v1/messages`), false)
  assert.equal(destinationAllowed(parsed.config, `${GATEWAY}/other`), false)
  // A userinfo trick resolves to the attacker's host, and unparsable URLs are refused.
  assert.equal(destinationAllowed(parsed.config, "https://proxy.gate.aircury.net@evil.example/anthropic/v1"), false)
  assert.equal(destinationAllowed(parsed.config, "not a url"), false)
})

test("only the configured provider is hooked or touched", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, baseConfig(root))
  const plugin = await load({ path, project: project("prj_whizz", join(root, "whizz")), sessions: { ses_1: "prj_whizz" } })
  assert.equal(plugin.hooks.length, 1)
  assert.equal(plugin.hooks[0].name, "http.request")
  assert.deepEqual(plugin.hooks[0].options, { providerID: "aircury" })
  const codex = await plugin.send({ providerID: "openai", url: "https://api.openai.com/v1/responses", headers: { authorization: "Bearer openai-key" } })
  assert.equal(codex.response, undefined)
  assert.equal(bearer(codex), "Bearer openai-key")
  // Even if the registration scope were bypassed, the callback ignores other providers.
  const direct = { sessionID: "ses_1", model: { providerID: "openai" }, request: new Request("https://api.openai.com/v1/responses", { headers: { authorization: "Bearer openai-key" } }) }
  await plugin.hooks[0].callback(direct)
  assert.equal(direct.response, undefined)
  assert.equal(bearer(direct), "Bearer openai-key")
})

test("x-api-key authentication replaces both credential headers", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, baseConfig(root, { auth: "x-api-key" }))
  const plugin = await load({ path, project: project("prj_whizz", join(root, "whizz")), sessions: { ses_1: "prj_whizz" } })
  const event = await plugin.send({ headers: { authorization: "Bearer placeholder" } })
  assert.equal(event.request.headers.get("x-api-key"), WHIZZ_TOKEN)
  assert.equal(event.request.headers.has("authorization"), false)
})

test("mapping edits apply to the next request without reloading, and deleting the file blocks requests", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, baseConfig(root))
  const target = project("prj_new", join(root, "new"))
  const plugin = await load({ path, project: target, sessions: { ses_1: "prj_new" } })
  assert.equal((await refusal(await plugin.send())).status, 401)

  await writeConfig(root, baseConfig(root, { projects: [{ path: join(root, "new"), tokenEnv: "CLAUDE_TOKEN_MAYPOLE" }] }))
  await utimes(path, new Date(), new Date(Date.now() + 5_000))
  assert.equal(bearer(await plugin.send()), `Bearer ${MAYPOLE_TOKEN}`)

  await writeConfig(root, "{ broken")
  await utimes(path, new Date(), new Date(Date.now() + 10_000))
  const broken = await plugin.send()
  assert.match((await refusal(broken)).message, /invalid/)

  // A deleted file fails closed: the provider's own credential is never used by accident.
  await rm(path)
  const removed = await plugin.send({ headers: { authorization: "Bearer provider-own" } })
  assert.match((await refusal(removed)).message, /missing/)
  assert.equal(removed.request.headers.has("authorization"), false)

  // Pausing is explicit.
  await writeConfig(root, baseConfig(root, { enabled: false }))
  const paused = await plugin.send({ headers: { authorization: "Bearer provider-own" } })
  assert.equal(paused.response, undefined)
  assert.equal(bearer(paused), "Bearer provider-own")
})

test("a same-size edit with an unchanged timestamp is still picked up", async (t) => {
  const root = await sandbox(t)
  const cfg = (env) => ({ providerID: "aircury", gateway: GATEWAY, projects: [{ path: join(root, "p"), tokenEnv: env }] })
  const path = await writeConfig(root, cfg("CLAUDE_TOKEN_AAAA"))
  const plugin = await load({ path, env: { CLAUDE_TOKEN_AAAA: "token-a-0001", CLAUDE_TOKEN_BBBB: "token-b-0002" }, project: project("prj_p", join(root, "p")), sessions: { ses_1: "prj_p" } })
  assert.equal(bearer(await plugin.send()), "Bearer token-a-0001")
  await writeConfig(root, cfg("CLAUDE_TOKEN_BBBB"))
  await utimes(path, new Date(0), new Date(0))
  assert.equal(bearer(await plugin.send()), "Bearer token-b-0002")
})

test("inherited object properties are never read as tokens", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, { providerID: "aircury", gateway: GATEWAY, projects: [{ path: join(root, "p"), tokenEnv: "constructor" }] })
  const plugin = await load({ path, project: project("prj_p", join(root, "p")), sessions: { ses_1: "prj_p" } })
  assert.match((await refusal(await plugin.send())).message, /constructor is not set/)
})

test("a configuration with a provider ID but a mistake blocks instead of sending a stray credential", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, baseConfig(root, { gateway: "http://proxy.gate.aircury.net" }))
  const plugin = await load({ path, project: project("prj_whizz", join(root, "whizz")), sessions: { ses_1: "prj_whizz" } })
  assert.equal(plugin.warnings.length, 1)
  const event = await plugin.send({ headers: { authorization: "Bearer placeholder" } })
  assert.match((await refusal(event)).message, /https/)
  assert.equal(event.request.headers.has("authorization"), false)
})

test("configuration validation", () => {
  const ok = (value) => parseConfig(JSON.stringify(value))
  const project = { path: "/work/a", tokenEnv: "TOKEN_A" }
  assert.ok(ok({ providerID: "p", gateway: GATEWAY, projects: [project] }).ok)
  assert.ok(ok({ providerID: "p", gateway: "http://127.0.0.1:9999", projects: [] }).ok)
  const bad = [
    { gateway: GATEWAY, projects: [] },
    { providerID: "p", gateway: "ftp://x", projects: [] },
    { providerID: "p", gateway: "https://user:pass@proxy.example", projects: [] },
    { providerID: "p", gateway: `${GATEWAY}?x=1`, projects: [] },
    { providerID: "p", gateway: GATEWAY, auth: "basic", projects: [] },
    { providerID: "p", gateway: GATEWAY },
    { providerID: "p", gateway: GATEWAY, projects: [{ path: "relative/dir", tokenEnv: "TOKEN_A" }] },
    { providerID: "p", gateway: GATEWAY, projects: [{ projectID: "x", tokenEnv: "TOKEN_A" }] },
    { providerID: "p", gateway: GATEWAY, projects: [{ path: "/work/a", projectID: "x", tokenEnv: "TOKEN_A" }] },
    { providerID: "p", gateway: GATEWAY, defaultTokenEnv: "TOKEN_A", projects: [{ path: "/work/a", tokenEnv: "TOKEN_A" }] },
    { providerID: "p", gateway: GATEWAY, projects: [{ path: "/work/a", tokenEnv: "not a name" }] },
    { providerID: "p", gateway: GATEWAY, projects: [{ path: "/work/a", tokenEnv: "A" }, { path: "/work/a/", tokenEnv: "B" }] },
  ]
  bad.push({ providerID: "p", gateway: GATEWAY, projects: [], defaultTokenEnv: "not a name" })
  assert.ok(ok({ providerID: "p", gateway: GATEWAY, projects: [], defaultTokenEnv: "TOKEN_D" }).ok)
  for (const value of bad) assert.equal(ok(value).ok, false, JSON.stringify(value))
  assert.equal(parseConfig("[]").ok, false)
})

test("the plugin never writes tokens to the logs or the error text of any refusal", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, baseConfig(root))
  const logged = []
  const originals = ["log", "warn", "error", "info", "debug"].map((name) => [name, console[name]])
  for (const [name] of originals) console[name] = (...args) => logged.push(args.join(" "))
  t.after(() => originals.forEach(([name, original]) => { console[name] = original }))
  const plugin = await load({ path, project: project("prj_other", join(root, "other")), sessions: { ses_1: "prj_other" } })
  await plugin.send()
  const forbidden = await plugin.send({ url: "https://evil.example/v1/messages" })
  assert.ok(!(await forbidden.response.clone().text()).includes(WHIZZ_TOKEN))
  assert.ok(logged.every((line) => !line.includes(WHIZZ_TOKEN) && !line.includes(MAYPOLE_TOKEN)))
})

test("cleanup disposes the registration", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, baseConfig(root))
  const plugin = await load({ path, project: project("prj_whizz", join(root, "whizz")), sessions: { ses_1: "prj_whizz" } })
  await plugin.cleanup()
  assert.equal(plugin.hooks[0].disposed, true)
})
