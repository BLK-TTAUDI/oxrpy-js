# Changelog

## 0.7.1

- **Misplaced options are refused.** `api.kick(player, { check: false })` used to kick them with the
  reason `[object Object]`. `kick`, `ban`, `saveMap`, `importMap`, `mergeMaps` and `restrictItem`
  now throw a `TypeError` instead. Options go last: `api.kick(player, undefined, { check: false })`.
- **No more 429 when reads start.** Bursts now stop a little short of Oxford's own limit.
- **Events stay in order in a rush.** When one log had more new entries than fit in a response (100,
  unless you set `limit`), entries from other logs could arrive ahead of older ones.

## 0.7.0

### Server management by command

Oxford's API can now do most of Server Management by command, and all of it has a helper. See
[Commands](https://oxrpy.org/js/commands/#changing-settings).

- **Several settings at once:** `setSettings` changes up to 40, and counts as one use of the
  one-a-minute limit on text players read.
- **Part of a setting:** `mergeSetting` changes only the keys you send, e.g. one team's limit.
- **The game's own items:** `restrictItem` and `unrestrictItem` limit who on a team can have one.
- **Your own lists, an item at a time:** `listCustom`, `addCustom`, `editCustom`,
  `deleteCustom` and `moveCustom` work on custom vehicles, signs, uniforms, radio channels,
  welcome cards, tags and thumbnails, so adding one no longer means sending the whole list.
  `setDefaultChannel` and `routeChannel` set up the radio.
- **Sharing:** `shareCustom`, `getCustomShareCode` and `importCustom` share custom vehicles,
  uniforms and signs with another server.
- **Ranks and groups:** `listRanks`, `createRank`, `editRank`, `deleteRank` and `orderRanks`,
  and the same for groups. Also `makeAdmin`, `makeManager`, `removeAdmin` and `removeManager`.

### MapKit

- **More than one save can load on start:** `addStartupMap` and `removeStartupMap`, with the
  list in `(await api.getMap()).Startups`. `setStartupMap` still makes one save the only one.
- **`mergeMaps`** makes a new save from two of yours.

## 0.6.0

### MapKit

Oxford's map update lets staff build onto the map (cones, barriers, signs, scene props...) and keep
it in saves. All of it works from oxrpy now. See [MapKit](https://oxrpy.org/js/map/#mapkit).

- **`getMap()`:** what's on the map now, and the server's saves.
- **Saves:** `loadMap`, `saveMap`, `saveMapAs`, `renameMap`, `deleteMap`, `setStartupMap`,
  `discardMapChanges` and `clearMap`.
- **Sharing:** `shareMap`, `getMapShareCode`, `peekMap` and `importMap`.
- **Items:** `getMapItems`, `iterMapItems`, `placeMapItems`, `moveMapItems`,
  `removeMapItems`, `setMapItem`, `resizeMapItem` and `styleMapItem`.

### Also new in Oxford's API

- **The `Callouts`, `Dispatch`, `Map` and `Bollards` sections** are known by name and typed, and
  players have `TeamRank`, `TeamXP` and `Uniform`.
- **The Dispatch team:** `teamAnnounce` can send to it.
- **`startCallout`** takes Police and Ambulance callouts as well as Fire and Highways.

### For apps that follow thousands of servers

- **Servers that stay offline are checked less often** in a pool (or with `adaptive`): every 30
  seconds for the first 5 minutes, then less and less, down to every 2 minutes. You may hear that a
  server is back a little later; nothing is missed. `maxOffline` changes the 2 minutes, and 30 goes
  back to how it was.
- **`pool.stats`' average and slowest intervals leave offline servers out**, since they're checked
  less often on purpose.
- **Positions are only saved when they've moved**, instead of after every poll. If you use your own
  store, `SavedAt` is now when the position last moved.

## 0.5.0

- **Slow handlers are reported:** a handler that takes more than 5 seconds now logs a warning
  saying which one and how long it took. Handlers run one at a time and the next poll waits for
  them, so before, a slow one just left the bot quietly behind. In a pool,
  `pool.stats.perServer[name].handlerTime` shows how long the last poll's handlers took. See
  [Slow handlers](https://oxrpy.org/js/events/#slow-handlers) for handing slow work off.

## 0.4.0

Nothing in this release should break existing code.

- **Outages handled together:** when Oxford's API itself goes down, `ServerPool` notices
  (most servers failing at once), holds every server's polling back, and checks with one request
  at a time (after 2s, then 4, 8... up to a minute). The first answer lets everyone carry on
  straight away. `pool.stats.apiDown` shows when it's waiting. Before, every server retried on
  its own, and could take up to a minute after the API came back to notice.
- **Lighter start:** the first poll of `runForever` (and the pool) only asks for the newest
  entry of each log when what's there would be skipped anyway. Much less to download when an
  app starts up with hundreds of servers. A `"poll"` handler sees just that one entry per log on
  the first poll.
- **Background polls report failures straight away**, rather than retrying inside the request
  first; the poll loop does the retrying.
- **Faster bookkeeping** for large pools: request counts and the JavaScript version's queues no
  longer slow down with thousands of servers.

## 0.3.0

Nothing in this release should break existing code.

### For apps that follow many servers

- **Fair turns:** `ServerPool` shares the rate limit between servers in turn, instead of
  every server racing for each free slot. Nobody's left behind, however many servers there are.
- **Your own requests first:** requests you make yourself (a Discord command's lookup) go ahead
  of background polling, with a single client too. `pool.each()` and
  `pool.runCommandOnAll()` wait behind them.
- **`pool.stats`:** how the pool is keeping up, overall and per server (`PoolStats`,
  `ServerStats`), including how often each server is really being checked.
- **`pool.verify(key)`:** checks a server key (for a `/link` command) and returns the server's
  details, without adding it.
- **`pool.updateKey(name, key)`:** swaps in a new key and carries on where it stopped.
- **Limits that follow Oxford:** with an app key, the limits Oxford reports are used, so custom
  tiers work without settings.
- **`{ maxAge }` on every live helper** (`getPlayers`, `getVehicles`, `getStaff`...): answers
  from `api.latest` without a request when it's that fresh.
- **Quick shutdown:** stopping a pool stops every server at once, and polls still waiting for
  their turn are dropped instead of being sent first.

## 0.2.0

Nothing in this release should break existing code.

- **The `oxrpy` command:** `npx oxrpy status`, `npx oxrpy server` and `npx oxrpy players`, with
  `--json` for the raw data. The same commands as the Python version's `oxrpy`.
- **Examples:** ready-to-run discord.js bots (a kill feed with `!players`, and server
  status), a join/leave log, and a staff sync. They're checked against discord.js and oxrpy
  itself, so they keep working.
- **Shared tests with the Python version:** both wrappers now run the same set of sample API
  responses and expected results, so they can't drift apart.

## 0.1.0

The first release: the JavaScript and TypeScript version of
[oxrpy for Python](https://pypi.org/project/oxrpy/), with the same features.

- Every section of `GET /v1/server`, with a helper for each, plus `iterBans()` and `iterAudit()`.
- Every command, with helpers that check their arguments, `runCommands()` for batches and
  `runMany()` for long lists paced to the game's limit.
- Events with typed handlers (`api.on("Kill", kill => ...)`), `runForever()` and `follow()`,
  which keep going through errors and can save their position across restarts.
- `api.latest`, `findPlayer()`, `playersOnTeam()`, `staffOnline()` and `findVehicle()`.
- `updateSetting()`, which changes part of a setting without wiping the rest.
- Staff and group sync, map helpers, and `ServerPool` for apps used by many servers.
- Rate limiting that matches Oxford's limits, request hooks, and errors with hints.
- Security: no redirects, HTTPS only, and no running in a web browser by default.
