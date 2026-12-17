import assert from "node:assert/strict"
import { mkdtemp, mkdir, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { SINK, configPath, createConfigSource, decide, parseConfig, setup } from "../plugins/claude-gateway-tokens/gateway.mjs"

const GATEWAY = "https://proxy.gate.aircury.net"
const WHIZZ_TOKEN = "whizz-secret-token-0001"
const MAYPOLE_TOKEN = "maypole-secret-token-0002"
const ENV = { CLAUDE_TOKEN_WHIZZ: WHIZZ_TOKEN, CLAUDE_TOKEN_MAYPOLE: MAYPOLE_TOKEN }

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

const baseConfig = (root, extra = {}) => ({
  gateway: GATEWAY,
  projects: [
    { path: join(root, "whizz"), tokenEnv: "CLAUDE_TOKEN_WHIZZ" },
    { path: join(root, "maypole"), tokenEnv: "CLAUDE_TOKEN_MAYPOLE" },
  ],
  ...extra,
})

const project = (canonical, id = "prj") => ({ id, canonical, directory: canonical })

// A stand-in for one location's model registry, rebuilt from scratch on every resolve like OpenCode does.
function freshWorld(providers = ["claude-agent", "openai"]) {
  return Object.fromEntries(
    providers.map((id) => [id, { provider: { id }, models: ["sonnet", "opus"].map((name) => ({ id: name, enabled: true })) }]),
  )
}

// One plugin instance, like OpenCode creates per location.
async function load({ path, env = ENV, canonical, storage = new Map(), world: template, late, failReload = false }) {
  const callbacks = { model: [], sdk: [], prompt: [] }
  const registrations = []
  let reloads = 0
  const warnings = []
  const warn = console.warn
  console.warn = (message) => warnings.push(String(message))
  const hook = (name) => async (cb) => {
    callbacks[name].push(cb)
    const registration = { disposed: false, dispose: async () => { registration.disposed = true } }
    registrations.push(registration)
    return registration
  }
  const control = { failReload }
  const ctx = {
    location: { project: project(canonical) },
    storage: { get: async (key) => storage.get(key), set: async (key, value) => void storage.set(key, value) },
    model: {
      transform: async (cb) => callbacks.model.push(cb),
      reload: async () => {
        reloads++
        if (control.failReload) throw new Error("reload failed")
      },
    },
    aisdk: { hook: async (name, cb, options) => (assert.equal(options.providerID, "claude-agent"), hook(name)(cb)) },
    session: { hook: async (name, cb) => hook(name)(cb) },
  }
  let cleanup
  try {
    cleanup = await setup(ctx, { env, source: createConfigSource(path) })
  } finally {
    console.warn = warn
  }
  return {
    warnings,
    registrations,
    cleanup,
    control,
    storage,
    get reloads() { return reloads },
    prompt: async () => { for (const cb of callbacks.prompt) await cb({}) },
    // Rebuild the registry the way OpenCode does after any reload. `late` simulates config overlays applied afterwards.
    resolve() {
      const world = structuredClone(template ?? freshWorld())
      const capture = console.warn
      console.warn = (message) => warnings.push(String(message))
      try {
        for (const cb of callbacks.model) {
          cb({
            provider: { get: (id) => world[id] },
            list: (id) => world[id]?.models ?? [],
            update: (id, modelID, fn) => fn(world[id].models.find((model) => model.id === modelID)),
          })
        }
        late?.(world)
      } finally {
        console.warn = capture
      }
      return world
    },
    // What OpenCode hands the Claude Agent SDK hook for one model, and whether the plugin let it through.
    guard(options) {
      const event = { options, sdk: { created: true } }
      const capture = console.warn
      console.warn = (message) => warnings.push(String(message))
      try {
        for (const cb of callbacks.sdk) cb(event)
      } finally {
        console.warn = capture
      }
      return event.sdk !== undefined
    },
  }
}

const enabled = (world, id = "claude-agent") => world[id].models.map((model) => model.enabled)
const settings = (world, index = 0) => world["claude-agent"].models[index].settings

test("applies the project's gateway and token to every Claude Agent model, and only those", async (t) => {
  const root = await sandbox(t)
  const plugin = await load({ path: await writeConfig(root, baseConfig(root)), canonical: join(root, "whizz") })
  const world = plugin.resolve()
  for (const index of [0, 1]) assert.deepEqual(settings(world, index), { baseURL: GATEWAY, authToken: WHIZZ_TOKEN })
  assert.deepEqual(enabled(world), [true, true])
  assert.equal(world["claude-agent"].provider.settings, undefined, "the token is not put in the provider settings")
  assert.deepEqual(world.openai, freshWorld().openai, "unrelated providers are untouched")
})

test("every location of a repository reports one canonical checkout, so they share one token", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, baseConfig(root))
  // The root, a subdirectory and a worktree outside the checkout are separate plugin instances with the same canonical.
  const instances = await Promise.all([1, 2, 3].map(() => load({ path, canonical: join(root, "whizz") })))
  for (const plugin of instances) assert.equal(settings(plugin.resolve()).authToken, WHIZZ_TOKEN)
})

test("matches a symlinked path", async (t) => {
  const root = await sandbox(t)
  await mkdir(join(root, "real"))
  await symlink(join(root, "real"), join(root, "whizz"))
  const plugin = await load({ path: await writeConfig(root, baseConfig(root)), canonical: join(root, "real") })
  assert.equal(settings(plugin.resolve()).authToken, WHIZZ_TOKEN)
})

test("concurrent projects never share a token or state, and the environment is never written", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, baseConfig(root))
  const whizz = await load({ path, canonical: join(root, "whizz") })
  const maypole = await load({ path, canonical: join(root, "maypole") })
  const snapshot = () => JSON.stringify(Object.entries(process.env).sort())
  const before = snapshot()
  for (let index = 0; index < 20; index++) {
    const odd = index % 2 === 1
    assert.equal(settings((odd ? whizz : maypole).resolve()).authToken, odd ? WHIZZ_TOKEN : MAYPOLE_TOKEN)
  }
  assert.equal(snapshot() === before, true)
})

test("an unmapped project is blocked: models disabled and pointed at an unreachable sink with a dummy token", async (t) => {
  const root = await sandbox(t)
  const plugin = await load({ path: await writeConfig(root, baseConfig(root)), canonical: join(root, "other") })
  const world = plugin.resolve()
  assert.deepEqual(enabled(world), [false, false])
  assert.deepEqual(settings(world), { baseURL: SINK, authToken: "blocked-by-toolkit" })
  assert.deepEqual(enabled(world, "openai"), [true, true])
  assert.match(plugin.warnings.join("\n"), /No Claude gateway token is configured for project/)
  assert.ok(![WHIZZ_TOKEN, MAYPOLE_TOKEN].some((token) => JSON.stringify(world).includes(token)))
})

test('"unmapped": "default" leaves Claude Agent as configured', async (t) => {
  const root = await sandbox(t)
  const plugin = await load({ path: await writeConfig(root, baseConfig(root, { unmapped: "default" })), canonical: join(root, "other") })
  const world = plugin.resolve()
  assert.deepEqual(enabled(world), [true, true])
  assert.equal(settings(world), undefined)
  assert.equal(plugin.guard({ baseURL: "anything", authToken: "anything" }), true)
})

test("a mapped project with a missing, empty or malformed token is blocked, never given another token", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, baseConfig(root, { unmapped: "default" }))
  for (const env of [{ CLAUDE_TOKEN_MAYPOLE: MAYPOLE_TOKEN }, { ...ENV, CLAUDE_TOKEN_WHIZZ: "" }, { ...ENV, CLAUDE_TOKEN_WHIZZ: "a\nb" }]) {
    const plugin = await load({ path, env, canonical: join(root, "whizz") })
    const world = plugin.resolve()
    assert.deepEqual(enabled(world), [false, false])
    assert.deepEqual(settings(world), { baseURL: SINK, authToken: "blocked-by-toolkit" })
    assert.ok(!plugin.warnings.join("\n").includes(MAYPOLE_TOKEN))
  }
})

test("an ANTHROPIC_API_KEY inherited from the service environment blocks the project", async (t) => {
  const root = await sandbox(t)
  const plugin = await load({
    path: await writeConfig(root, baseConfig(root)),
    env: { ...ENV, ANTHROPIC_API_KEY: "inherited-key" },
    canonical: join(root, "whizz"),
  })
  assert.deepEqual(enabled(plugin.resolve()), [false, false])
  assert.match(plugin.warnings.join("\n"), /ANTHROPIC_API_KEY/)
  assert.ok(!plugin.warnings.join("\n").includes("inherited-key"))
})

test("inherited object properties are never read as tokens", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, { gateway: GATEWAY, projects: [{ path: join(root, "p"), tokenEnv: "constructor" }] })
  assert.deepEqual(enabled((await load({ path, canonical: join(root, "p") })).resolve()), [false, false])
})

test("the SDK guard accepts exactly the applied connection and refuses anything else", async (t) => {
  const root = await sandbox(t)
  const plugin = await load({ path: await writeConfig(root, baseConfig(root)), canonical: join(root, "whizz") })
  const good = { baseURL: GATEWAY, authToken: WHIZZ_TOKEN }
  assert.equal(plugin.guard(good), true)
  // Overrides that arrive after this plugin: a model, a variant, a config overlay, a generate.text call.
  assert.equal(plugin.guard({ ...good, baseURL: "https://elsewhere.example" }), false)
  assert.equal(plugin.guard({ ...good, authToken: "someone-else" }), false)
  assert.equal(plugin.guard({ ...good, apiKey: "own-key" }), false)
  assert.equal(plugin.guard({}), false)
  assert.match(plugin.warnings.join("\n"), /override the gateway or token/)
  assert.ok(!plugin.warnings.join("\n").includes(WHIZZ_TOKEN))
})

test("in a blocked project the SDK guard refuses everything except the sink, so a re-enabled model cannot reach Claude", async (t) => {
  const root = await sandbox(t)
  const plugin = await load({ path: await writeConfig(root, baseConfig(root)), canonical: join(root, "other") })
  assert.equal(plugin.guard({ baseURL: SINK, authToken: "blocked-by-toolkit" }), true)
  assert.equal(plugin.guard({ baseURL: GATEWAY, authToken: WHIZZ_TOKEN }), false)
  assert.equal(plugin.guard({}), false, "inherited service credentials are not an option")
})

test("a later overlay on the models cannot swap the gateway: the guard sees the final settings", async (t) => {
  const root = await sandbox(t)
  const plugin = await load({
    path: await writeConfig(root, baseConfig(root)),
    canonical: join(root, "whizz"),
    late: (world) => { world["claude-agent"].models[0].settings.baseURL = "https://elsewhere.example" },
  })
  const final = settings(plugin.resolve())
  assert.equal(plugin.guard(final), false)
})

test("does nothing when Claude Agent is not installed", async (t) => {
  const root = await sandbox(t)
  const template = freshWorld(["openai"])
  const world = (await load({ path: await writeConfig(root, baseConfig(root)), canonical: join(root, "whizz"), world: template })).resolve()
  assert.deepEqual(world, template)
})

test("no local file: inert, with no warning", async (t) => {
  const root = await sandbox(t)
  const plugin = await load({ path: join(root, "missing.json"), canonical: join(root, "whizz") })
  assert.deepEqual(plugin.resolve(), freshWorld())
  assert.deepEqual(plugin.warnings, [])
  assert.equal(plugin.guard({}), true)
})

test("a file created after startup is picked up on the next prompt, once", async (t) => {
  const root = await sandbox(t)
  const path = join(root, "claude-gateway.json")
  const plugin = await load({ path, canonical: join(root, "whizz") })
  await writeConfig(root, baseConfig(root))
  await plugin.prompt()
  assert.equal(plugin.reloads, 1)
  assert.equal(settings(plugin.resolve()).authToken, WHIZZ_TOKEN)
  await plugin.prompt()
  assert.equal(plugin.reloads, 1, "an unchanged file does not reload again")
})

test("mapping edits apply on the next prompt, including a same-size edit", async (t) => {
  const root = await sandbox(t)
  const cfg = (name) => ({ gateway: GATEWAY, projects: [{ path: join(root, "p"), tokenEnv: name }] })
  const path = await writeConfig(root, cfg("CLAUDE_TOKEN_WHIZZ"))
  const plugin = await load({ path, canonical: join(root, "p") })
  assert.equal(settings(plugin.resolve()).authToken, WHIZZ_TOKEN)
  await writeConfig(root, cfg("CLAUDE_TOKEN_MAYPOLE"))
  await plugin.prompt()
  assert.equal(settings(plugin.resolve()).authToken, MAYPOLE_TOKEN)
})

test("a failed reload is retried by the next prompt instead of being forgotten", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, baseConfig(root))
  const plugin = await load({ path, canonical: join(root, "whizz") })
  await writeConfig(root, baseConfig(root, { projects: [] }))
  plugin.control.failReload = true
  await assert.rejects(plugin.prompt(), /reload failed/)
  assert.equal(settings(plugin.resolve()).authToken, WHIZZ_TOKEN, "the registry still matches the decision in force")
  plugin.control.failReload = false
  await plugin.prompt()
  assert.equal(plugin.reloads, 2)
  assert.deepEqual(enabled(plugin.resolve()), [false, false])
})

test("concurrent prompts share one refresh and all wait for it", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, baseConfig(root))
  const plugin = await load({ path, canonical: join(root, "whizz") })
  await writeConfig(root, baseConfig(root, { projects: [] }))
  await Promise.all([plugin.prompt(), plugin.prompt(), plugin.prompt()])
  assert.equal(plugin.reloads, 1)
})

test("once configured, a deleted or broken file blocks, even for a new plugin instance; enabled:false pauses", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, baseConfig(root))
  const storage = new Map()
  const plugin = await load({ path, canonical: join(root, "whizz"), storage })
  assert.equal(settings(plugin.resolve()).authToken, WHIZZ_TOKEN)

  await writeConfig(root, "{ broken")
  await plugin.prompt()
  assert.deepEqual(enabled(plugin.resolve()), [false, false])

  await rm(path)
  await plugin.prompt()
  assert.deepEqual(enabled(plugin.resolve()), [false, false])
  // A worktree opened, or the server restarted, after the deletion still knows a file used to exist.
  const later = await load({ path, canonical: join(root, "whizz"), storage })
  assert.deepEqual(enabled(later.resolve()), [false, false])
  assert.equal(storage.get("configured"), true)

  await writeConfig(root, baseConfig(root, { enabled: false }))
  await plugin.prompt()
  const paused = plugin.resolve()
  assert.deepEqual(enabled(paused), [true, true])
  assert.equal(settings(paused), undefined)
})

test("a broken file at startup blocks Claude Agent with a warning that never shows the file", async (t) => {
  const root = await sandbox(t)
  const path = await writeConfig(root, `{ "gateway": "${GATEWAY}", "secret-looking": }`)
  const plugin = await load({ path, canonical: join(root, "whizz") })
  assert.deepEqual(enabled(plugin.resolve()), [false, false])
  assert.match(plugin.warnings.join("\n"), /not valid JSON/)
  assert.ok(!plugin.warnings.join("\n").includes("secret-looking"))
})

test("cleanup disposes both hooks", async (t) => {
  const root = await sandbox(t)
  const plugin = await load({ path: await writeConfig(root, baseConfig(root)), canonical: join(root, "whizz") })
  await plugin.cleanup()
  assert.deepEqual(plugin.registrations.map((registration) => registration.disposed), [true, true])
})

test("default configuration path follows the OpenCode config directory", () => {
  assert.equal(configPath({ XDG_CONFIG_HOME: "/x/cfg" }), "/x/cfg/opencode/claude-gateway.json")
  assert.equal(configPath({ OPENCODE_CLAUDE_GATEWAY_CONFIG: "/y/custom.json" }), "/y/custom.json")
  assert.match(configPath({}), /\/\.config\/opencode\/claude-gateway\.json$/)
})

test("configuration validation", () => {
  const ok = (value) => parseConfig(JSON.stringify(value))
  const entry = { path: "/work/a", tokenEnv: "TOKEN_A" }
  assert.ok(ok({ gateway: GATEWAY, projects: [entry] }).ok)
  assert.ok(ok({ gateway: "http://127.0.0.1:9999", projects: [] }).ok)
  assert.ok(ok({ gateway: "http://[::1]:9999", projects: [] }).ok)
  assert.equal(ok({ gateway: `${GATEWAY}/anthropic/`, projects: [] }).config.baseURL, `${GATEWAY}/anthropic`)
  const bad = [
    { projects: [] },
    { gateway: "ftp://x", projects: [] },
    { gateway: "http://proxy.gate.aircury.net", projects: [] },
    { gateway: "https://user:pass@proxy.example", projects: [] },
    { gateway: `${GATEWAY}?x=1`, projects: [] },
    { gateway: GATEWAY },
    { gateway: GATEWAY, unmapped: "ask", projects: [] },
    { gateway: GATEWAY, enabled: "yes", projects: [] },
    { gateway: GATEWAY, projects: [{ path: "relative/dir", tokenEnv: "TOKEN_A" }] },
    { gateway: GATEWAY, projects: [{ tokenEnv: "TOKEN_A" }] },
    { gateway: GATEWAY, projects: [{ path: "/work/a", projectID: "x", tokenEnv: "TOKEN_A" }] },
    { gateway: GATEWAY, projects: [{ path: "/work/a", tokenEnv: "not a name" }] },
    { gateway: GATEWAY, projects: [{ path: "/work/a", tokenEnv: "A" }, { path: "/work/a/", tokenEnv: "B" }] },
  ]
  for (const value of bad) assert.equal(ok(value).ok, false, JSON.stringify(value))
  assert.equal(parseConfig("[]").ok, false)
  assert.equal(parseConfig("nope").ok, false)
})

test("decide: leaves, applies or blocks without exposing the token in the reason", () => {
  const read = { state: "ok", config: { baseURL: GATEWAY, unmapped: "block", enabled: true, projects: [{ path: "/work/a", tokenEnv: "TOKEN_A" }] } }
  const target = project("/work/a")
  assert.deepEqual(decide({ read, seen: true, project: target, env: { TOKEN_A: "tok-1234" } }), { action: "apply", baseURL: GATEWAY, token: "tok-1234" })
  const blocked = decide({ read, seen: true, project: target, env: {} })
  assert.equal(blocked.action, "block")
  assert.ok(!JSON.stringify(blocked).includes("tok-1234"))
  assert.deepEqual(decide({ read: { state: "absent" }, seen: false, project: target, env: {} }), { action: "leave" })
  assert.equal(decide({ read: { state: "absent" }, seen: true, project: target, env: {} }).action, "block")
})
