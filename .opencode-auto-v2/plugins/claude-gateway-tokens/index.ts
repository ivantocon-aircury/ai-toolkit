import { Plugin } from "@opencode/plugin"
import { PLUGIN_ID, setup } from "./gateway.mjs"

export default Plugin.define({
  id: PLUGIN_ID,
  setup: (ctx) => setup(ctx),
})
