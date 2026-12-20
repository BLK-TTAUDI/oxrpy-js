/**
 * Builders for command text, so `api.ban("user", "RDM", "7d")` sends `ban user RDM 7d`.
 *
 * Each checks its arguments and throws a `RangeError`/`TypeError` before anything is sent, so a
 * bad duration or team fails straight away. The client's methods (`api.kick` …) send them.
 */

import type { GroupFields, MapItemStyle, MovedMapItem, NewMapItem, RankFields } from "./types.js";

export const TEAMS = ["Civilian", "Police", "Ambulance", "Highways", "Fire"] as const;
/** Dispatch can be sent announcements, but players can't be put on it. */
export const ANNOUNCE_TEAMS = [...TEAMS, "Dispatch"] as const;
export const EMERGENCY_TEAMS = ["Police", "Ambulance", "Fire", "Highways"] as const;
export const WEATHER = ["Clear", "Rain", "Snow", "Thunderstorm"] as const;
export const TOOLS = ["megaphone", "firestarter", "lectern", "flag", "staffcuffs"] as const;
/** The most items `map place`, `map move` and `map remove` take at once. */
export const MAX_MAP_ITEMS = 500;
export const ALERT_STYLES = { normal: "alert", yellow: "yellowalert", red: "redalert" } as const;
/** What `restrictItem` and `unrestrictItem` work on: the game's own items. */
export const RESTRICT_KINDS = ["vehicle", "weapon", "uniform", "sign", "loadable", "trailer"] as const;
/** Your own lists that `listCustom`, `addCustom` and the rest change an item at a time. */
export const CUSTOM_LISTS = ["vehicles", "signs", "cards", "uniforms", "channels", "tags", "thumbnails"] as const;
/** The lists whose items are plain text or a number rather than an object: they can't be edited. */
export const PLAIN_LISTS = ["tags", "thumbnails"] as const;
/** Custom items that can be shared with another server. */
export const SHARE_KINDS = ["vehicle", "uniform", "sign"] as const;
/** The most settings `setSettings` changes at once. */
export const MAX_SETTINGS = 40;

export type Team = (typeof TEAMS)[number];
export type RestrictKind = (typeof RESTRICT_KINDS)[number];
export type CustomList = (typeof CUSTOM_LISTS)[number];
export type ShareKind = (typeof SHARE_KINDS)[number];
export type Target = string | number;
/** `"30m"`, `"12h"`, `"7d"`, `"1d12h"`, `"permanent"`, or a number of seconds. */
export type Duration = string | number;

const MAX_BAN_MINUTES = 3653 * 24 * 60; // "up to 10 years"; the server has the final say

/** A single name, user ID or keyword like `all` / `team:Police`: no spaces. */
export function target(value: Target, what = "player"): string {
  let text = String(value).trim();
  if (text.startsWith("@")) text = text.slice(1);
  if (!text || /\s/.test(text)) throw new TypeError(`${what} must be one username, display name or user ID, got ${JSON.stringify(value)}`);
  return text;
}

/** Free text: the rest of the line. Newlines and runs of spaces become one space. */
export function text(value: unknown, what: string, maxLength?: number): string {
  // An options object in the wrong place would be sent as "[object Object]".
  if (typeof value === "object" && value !== null) {
    throw new TypeError(`${what} must be text, got ${JSON.stringify(value)} (options like { check: false } go last, after every other argument)`);
  }
  const out = String(value ?? "").split(/\s+/).filter(Boolean).join(" ");
  if (!out) throw new TypeError(`${what} can't be empty`);
  if (maxLength !== undefined && out.length > maxLength) {
    throw new RangeError(`${what} is ${out.length} characters; the most is ${maxLength}`);
  }
  return out;
}

export function choice<T extends string>(value: string, options: readonly T[], what: string): T {
  const wanted = String(value).trim().toLowerCase();
  const found = options.find((o) => o.toLowerCase() === wanted);
  if (!found) throw new RangeError(`${what} must be one of ${options.join(", ")}, got ${JSON.stringify(value)}`);
  return found;
}

export function intRange(value: unknown, low: number, high: number, what: string): number {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isInteger(n)) throw new TypeError(`${what} must be a whole number, got ${JSON.stringify(value)}`);
  if (n < low || n > high) throw new RangeError(`${what} must be from ${low} to ${high}, got ${n}`);
  return n;
}

function num(value: unknown, what: string): string {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new TypeError(`${what} must be a number, got ${JSON.stringify(value)}`);
  return String(n);
}

/** A map save: its number in the list, its Id, or its name (quoted if it has spaces). */
function slotText(value: Target): string {
  const out = text(value, "slot");
  if (!out.includes(" ")) return out;
  if (out.includes('"')) throw new TypeError(`A name with quotes in it can't be sent; use the save's Id instead: ${out}`);
  return `"${out}"`;
}

/** An object, sent as JSON. */
function object(value: unknown, what: string): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError(`${what} must be an object, got ${JSON.stringify(value)}`);
  return JSON.stringify(value);
}

/** An object that must have a `Name`, sent as JSON. */
function named(value: unknown, what: string): string {
  const name = (value as { Name?: unknown } | null)?.Name;
  if (!value || typeof value !== "object" || Array.isArray(value) || !String(name ?? "").trim()) {
    throw new TypeError(`${what} must be an object with a Name, got ${JSON.stringify(value)}`);
  }
  return JSON.stringify(value);
}

/** Who can have a restricted item, e.g. `{ StaffOnly: true, Groups: [...], XP: 500 }`. */
export type ItemRequirement = Record<string, unknown> & { check?: never };

function requirementText(value: ItemRequirement): string {
  if (value && typeof value === "object" && "check" in value) {
    throw new TypeError("options like { check: false } go last: pass undefined as the requirement first");
  }
  return object(value, "requirement");
}

/** A list of names or Ids, highest first, sent as JSON. */
function names(values: readonly Target[], what: string): string {
  if (!Array.isArray(values) || !values.length) throw new TypeError(`${what} must be a list of names or Ids, highest first, got ${JSON.stringify(values)}`);
  return JSON.stringify(values.map((value) => text(value, what)));
}

/** One item of a custom list: its name, its Id, or a whole number for its position (`#1`). */
function which(value: Target, what = "item"): string {
  if (typeof value === "boolean") throw new TypeError(`${what} must be a name, an Id or a position, got ${value}`);
  if (typeof value === "number") return `#${intRange(value, 1, 10 ** 6, what)}`;
  return text(value, what);
}

function settingsBody(settings: Record<string, unknown> | ReadonlyArray<{ Setting: string; Value?: unknown; Rich?: boolean }>): string {
  let count: number;
  if (Array.isArray(settings)) {
    if (!settings.every((entry) => entry && typeof entry === "object" && entry.Setting)) throw new TypeError("Every entry in the list needs a Setting");
    count = settings.length;
  } else if (settings && typeof settings === "object") {
    count = Object.keys(settings).length;
  } else {
    throw new TypeError(`settings must be an object or a list of objects, got ${JSON.stringify(settings)}`);
  }
  if (count < 1 || count > MAX_SETTINGS) throw new RangeError(`settings must have from 1 to ${MAX_SETTINGS} in it, got ${count}`);
  return JSON.stringify(settings);
}

function addCustomText(kind: string, item: unknown, team?: string): string {
  const list = choice(kind, CUSTOM_LISTS, "kind");
  if ((list === "uniforms") !== (team !== undefined)) throw new TypeError("team is needed for uniforms, and only for them");
  const value = (PLAIN_LISTS as readonly string[]).includes(list) ? text(item, "item") : object(item, "item");
  return join(list, "add", team !== undefined && choice(team, TEAMS, "team"), value);
}

function editCustomText(kind: string, item: Target, changes: object): string {
  const list = choice(kind, CUSTOM_LISTS, "kind");
  if ((PLAIN_LISTS as readonly string[]).includes(list)) throw new TypeError(`${list} can't be edited: delete it and add it again`);
  return join(list, "edit", which(item), object(changes, "changes"));
}

function atMost500<T>(list: readonly T[], what: string): readonly T[] {
  if (!list.length || list.length > MAX_MAP_ITEMS) throw new RangeError(`${what} must have from 1 to ${MAX_MAP_ITEMS} items in it, got ${list.length}`);
  return list;
}

/** Up to 500 items as JSON, checked for the fields they must have. */
function mapItems(items: object | readonly object[], idField: "Id" | "Uid"): string {
  const list = atMost500((Array.isArray(items) ? items : [items]) as Array<Record<string, unknown>>, "items");
  for (const item of list) {
    if (!item?.[idField] || ![item.X, item.Y, item.Z].every(Number.isFinite)) {
      throw new TypeError(`Every item needs ${idField}, X, Y and Z (numbers), got ${JSON.stringify(item)}`);
    }
  }
  return JSON.stringify(list);
}

/** Turn `"7d"`, `"1d12h"` or a number of seconds into the `ban` command's duration. */
export function formatDuration(duration: Duration | null | undefined): string {
  if (duration === null || duration === undefined) return "permanent";
  let minutes: number;
  if (typeof duration === "number") {
    minutes = Math.floor(duration / 60);
  } else {
    const t = duration.trim().toLowerCase().replace(/\s+/g, "");
    if (t === "permanent") return "permanent";
    const m = /^(?:(\d+)d)?(?:(\d+)h)?(?:(\d+)m)?$/.exec(t);
    if (!t || !m) throw new RangeError(`Ban duration must look like 30m, 12h, 7d or 1d12h (or 'permanent'), got ${JSON.stringify(duration)}`);
    const [d, h, mi] = [m[1], m[2], m[3]].map((x) => (x ? Number(x) : 0));
    minutes = d * 1440 + h * 60 + mi;
    if (minutes >= 1 && minutes <= MAX_BAN_MINUTES) return t;
  }
  if (!(minutes >= 1 && minutes <= MAX_BAN_MINUTES)) throw new RangeError("Ban duration must be from 1 minute to 10 years");
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  return [days && `${days}d`, hours && `${hours}h`, mins && `${mins}m`].filter(Boolean).join("");
}

const join = (...parts: Array<string | number | undefined | false>) =>
  parts.filter((p) => p !== undefined && p !== false && p !== "").join(" ");

/** Every command, as text. `commands.ban("x", "RDM", "7d")` → `"ban x RDM 7d"`. */
export const commands = {
  // Moderation
  kick: (player: Target, reason?: string) => join("kick", target(player), reason ? text(reason, "reason") : undefined),
  ban(user: Target, reason?: string, duration?: Duration) {
    const parts: string[] = ["ban", target(user, "user")];
    if (reason) parts.push(text(reason, "reason", 200));
    // Always end with the duration, so a reason ending in a number isn't read as one.
    if (reason || duration !== undefined) parts.push(formatDuration(duration));
    return parts.join(" ");
  },
  unban: (user: Target) => join("unban", target(user, "user")),
  jail: (player: Target, seconds?: number) =>
    join("jail", target(player), seconds !== undefined && intRange(seconds, 10, 3600, "seconds")),
  release: (player: Target) => join("release", target(player)),
  wanted: (players: Target, level: number) => join("wanted", target(players, "players"), intRange(level, 0, 3, "level")),
  pm: (players: Target, message: string) => join("pm", target(players, "players"), text(message, "message")),
  resolveModcall: (caseId: Target) => join("modcall", "resolve", target(caseId, "caseId")),

  // Staff and groups
  rank: (user: Target, rank: string) => join("rank", target(user, "user"), text(rank, "rank")),
  unrank: (user: Target) => join("unrank", target(user, "user")),
  groupAdd: (user: Target, group: string) => join("group", "add", target(user, "user"), text(group, "group")),
  groupRemove: (user: Target, group: string) => join("group", "remove", target(user, "user"), text(group, "group")),
  makeAdmin: (user: Target) => join("admin", target(user, "user")),
  makeManager: (user: Target) => join("manager", target(user, "user")),
  removeAdmin: (user: Target) => join("unadmin", target(user, "user")),
  removeManager: (user: Target) => join("unmanager", target(user, "user")),
  listRanks: () => "ranks",
  createRank: (rank: RankFields & { Name: string }) => join("ranks", "create", named(rank, "rank")),
  editRank: (rank: string, changes: RankFields) => join("ranks", "edit", text(rank, "rank"), object(changes, "changes")),
  deleteRank: (rank: string) => join("ranks", "delete", text(rank, "rank")),
  orderRanks: (ranks: readonly string[]) => join("ranks", "order", names(ranks, "ranks")),
  listGroups: () => "groups",
  createGroup: (group: GroupFields & { Name: string }) => join("groups", "create", named(group, "group")),
  editGroup: (group: string, changes: GroupFields) => join("groups", "edit", text(group, "group"), object(changes, "changes")),
  deleteGroup: (group: string) => join("groups", "delete", text(group, "group")),
  orderGroups: (groups: readonly string[]) => join("groups", "order", names(groups, "groups")),

  // Players and vehicles
  setTeam: (player: Target, team: string) => join("team", target(player), choice(team, TEAMS, "team")),
  respawn: (players: Target) => join("load", target(players, "players")),
  revive: (players: Target) => join("revive", target(players, "players")),
  teleport: (players: Target, toPlayer: Target) => join("tp", target(players, "players"), target(toPlayer, "toPlayer")),
  teleportToVehicle: (players: Target, owner: Target) => join("tocar", target(players, "players"), target(owner, "owner")),
  setInvincible: (players: Target, invincible = true) => join(invincible ? "invincible" : "uninvincible", target(players, "players")),
  give: (players: Target, tool: string) => join("give", target(players, "players"), choice(tool, TOOLS, "tool")),
  despawnVehicle: (player: Target) => join("despawn", target(player)),
  removeVehicle: (plateOrPlayer: Target) => join("removevehicle", target(String(plateOrPlayer).replace(/\s+/g, ""), "plateOrPlayer")),
  spawnVehicle: (player: Target, customVehicleId: string) => join("spawnvehicle", target(player), target(customVehicleId, "customVehicleId")),
  repair: (player: Target) => join("repair", target(player)),
  refuel: (player: Target) => join("refuel", target(player)),

  // World and messages
  setTime(hour: number) {
    const h = Number(hour);
    if (!Number.isFinite(h)) throw new TypeError(`hour must be a number, got ${JSON.stringify(hour)}`);
    if (h < 0 || h > 24) throw new RangeError(`hour must be from 0 to 24, got ${hour}`);
    return join("time", String(h));
  },
  lockTime: (locked = true) => (locked ? "locktime" : "unlocktime"),
  setWeather: (weather: string) => join("weather", choice(weather, WEATHER, "weather").toLowerCase()),
  lockWeather: (locked = true) => (locked ? "lockweather" : "unlockweather"),
  announce: (message: string) => join("announce", text(message, "message")),
  teamAnnounce: (team: string, message: string) => join("teamannounce", choice(team, ANNOUNCE_TEAMS, "team"), text(message, "message")),
  alert(message: string, style: keyof typeof ALERT_STYLES = "normal") {
    const key = choice(style, Object.keys(ALERT_STYLES) as Array<keyof typeof ALERT_STYLES>, "style");
    return join(ALERT_STYLES[key], text(message, "message"));
  },
  setMessage: (message: string) => join("setmessage", text(message, "message")),
  removeMessage: () => "removemessage",
  countdown: (seconds: number) => join("countdown", intRange(seconds, 0, 10 ** 7, "seconds")),
  speedLimit: (mph: number | null) => join("speedlimit", !mph ? "off" : intRange(mph, 5, 200, "mph")),

  // Control room and callouts
  createIncident: (team: string, priority: number, x: number, z: number, description: string) =>
    join("incident", "create", choice(team, EMERGENCY_TEAMS, "team"), intRange(priority, 1, 3, "priority"),
      num(x, "x"), num(z, "z"), text(description, "text", 200)),
  assignIncident: (incidentId: string, player: Target) => join("incident", "assign", target(incidentId, "incidentId"), target(player)),
  closeIncident: (incidentId: string) => join("incident", "close", target(incidentId, "incidentId")),
  radio: (team: string, message: string) => join("radio", choice(team, EMERGENCY_TEAMS, "team"), text(message, "message")),
  startCallout: (team: string, key: string) => join("callout", choice(team, EMERGENCY_TEAMS, "team"), target(key, "key")),
  ambulanceCallout: (player?: Target) => join("callout", "ambulance", player !== undefined ? target(player) : undefined),
  listCallouts: () => "callouts",
  stopFires: () => "stopfires",

  // MapKit. A `slot` is one of the server's saves: its number in the list, its `Id` or its name.
  loadMap: (slot: Target) => join("map", "load", slotText(slot)),
  saveMap: (slot?: Target) => join("map", "save", slot !== undefined && slotText(slot)),
  saveMapAs: (name: string) => join("map", "saveas", text(name, "name")),
  renameMap: (slot: Target, name: string) => join("map", "rename", slotText(slot), text(name, "name")),
  deleteMap: (slot: Target) => join("map", "delete", slotText(slot)),
  setStartupMap: (slot: Target | null | undefined) => join("map", "startup", slot === null || slot === undefined ? "off" : slotText(slot)),
  addStartupMap: (slot: Target) => join("map", "startup", "add", slotText(slot)),
  removeStartupMap: (slot: Target) => join("map", "startup", "remove", slotText(slot)),
  mergeMaps: (first: Target, second: Target, name?: string) =>
    join("map", "merge", slotText(first), slotText(second), name ? text(name, "name") : undefined),
  discardMapChanges: () => "map discard",
  clearMap: () => "map clear",
  shareMap: (slot: Target) => join("map", "share", slotText(slot)),
  getMapShareCode: (slot: Target) => join("map", "sharecode", slotText(slot)),
  importMap: (code: string, name?: string, custom = false) =>
    join("map", "import", target(code, "code"), custom && "--custom", name ? text(name, "name") : undefined),
  peekMap: (code: string) => join("map", "peek", target(code, "code")),
  getMapItems: (page = 1) => join("map", "items", intRange(page, 1, 10 ** 6, "page")),
  placeMapItems: (items: NewMapItem | readonly NewMapItem[]) => join("map", "place", mapItems(items, "Id")),
  moveMapItems: (items: MovedMapItem | readonly MovedMapItem[]) => join("map", "move", mapItems(items, "Uid")),
  removeMapItems: (uids: string | readonly string[]) =>
    join("map", "remove", ...atMost500(typeof uids === "string" ? [uids] : uids, "uids").map((uid) => target(uid, "uid"))),
  setMapItem: (uid: string, value: string | number) => join("map", "set", target(uid, "uid"), text(value, "value")),
  resizeMapItem(uid: string, x: number, y?: number, z?: number) {
    if ((y === undefined) !== (z === undefined)) throw new TypeError("Give one size for the whole item, or all of x, y and z");
    const sizes = [x, y, z].filter((size) => size !== undefined).map((size) => num(size, "size"));
    if (!sizes.every((size) => Number(size) >= 0.1)) throw new RangeError(`Sizes must be 0.1 or more, got ${sizes.join(", ")}`);
    return join("map", "size", target(uid, "uid"), ...sizes);
  },
  styleMapItem(uid: string, style: MapItemStyle) {
    if (!style || typeof style !== "object" || Array.isArray(style)) throw new TypeError(`style must be an object, got ${JSON.stringify(style)}`);
    return join("map", "style", target(uid, "uid"), JSON.stringify(style));
  },

  // Server
  setSetting: (name: string, value: unknown) => join("setting", target(name, "name"), JSON.stringify(value)),
  setSettings: (settings: Record<string, unknown> | ReadonlyArray<{ Setting: string; Value?: unknown; Rich?: boolean }>) =>
    join("settings", settingsBody(settings)),
  mergeSetting: (name: string, changes: Record<string, unknown>) => join("merge", target(name, "name"), object(changes, "changes")),
  restrictItem: (kind: string, team: string, name: string, requirement?: ItemRequirement) =>
    join("restrict", choice(kind, RESTRICT_KINDS, "kind"), choice(team, TEAMS, "team"), text(name, "name"),
      requirement !== undefined && requirementText(requirement)),
  unrestrictItem: (kind: string, team: string, name: string) =>
    join("unrestrict", choice(kind, RESTRICT_KINDS, "kind"), choice(team, TEAMS, "team"), text(name, "name")),
  listCustom: (kind: string) => choice(kind, CUSTOM_LISTS, "kind"),
  addCustom: (kind: string, item: unknown, team?: string) => addCustomText(kind, item, team),
  editCustom: (kind: string, item: Target, changes: Record<string, unknown>) => editCustomText(kind, item, changes),
  deleteCustom: (kind: string, item: Target) => join(choice(kind, CUSTOM_LISTS, "kind"), "delete", which(item)),
  moveCustom: (kind: string, item: Target, position: number) =>
    join(choice(kind, CUSTOM_LISTS, "kind"), "move", which(item), intRange(position, 1, 10 ** 6, "position")),
  setDefaultChannel: (team: string, channel: string) => join("channels", "default", choice(team, TEAMS, "team"), text(channel, "channel")),
  routeChannel: (key: string, channel: string) => join("channels", "route", target(key, "key"), text(channel, "channel")),
  shareCustom: (kind: string, name: string) => join("share", choice(kind, SHARE_KINDS, "kind"), text(name, "name")),
  getCustomShareCode: (kind: string, name: string) => join("sharecode", choice(kind, SHARE_KINDS, "kind"), text(name, "name")),
  importCustom: (code: string) => join("import", target(code, "code")),
  newJoinCode: () => "joincode",
  queueRemove: (user: Target) => join("queue", "remove", target(user, "user")),
  queueFront: (user: Target) => join("queue", "front", target(user, "user")),
  clearPlaceables: (player: Target = "all") => join("clearplaceables", target(player)),
  shutdown: () => "shutdown",
};

export type CommandName = keyof typeof commands;
