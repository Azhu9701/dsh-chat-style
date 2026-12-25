// Host side is intentionally empty: all reading preferences are Host
// user-settings (ui-chat / ui-theme), written by the Client through
// ctx.remote.settings. There is no plugin-local configuration to seed.
export function apply() {}