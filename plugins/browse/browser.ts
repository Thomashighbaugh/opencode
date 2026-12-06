import * as fs from "fs"
import * as os from "os"
import * as path from "path"
import * as crypto from "crypto"
import { spawn, execFileSync } from "child_process"
import { fileURLToPath } from "url"

/**
 * Persistent browse browser.
 *
 * The browse extension needs a running Chromium-family browser, and that browser
 * must carry the *Web Store* extension id: the relay rejects any other origin
 * ("Extension WebSocket origin is not allowed"). Branded Chrome 137+ ignores
 * `--load-extension`, so this uses Chromium with the official CRX unpacked, and
 * copies the CRX's own signing key into the manifest so the id matches.
 *
 * Everything lives under the config directory, not /tmp, so a profile that has
 * been paired once keeps working for every later session in any project:
 *
 *   <config>/.opencode/state/browse/ext/     unpacked extension (+ cached CRX)
 *   <config>/.opencode/state/browse/profile/ Chromium profile (holds the pairing)
 *
 * `.opencode/state/` is gitignored, which is what a mutable browser profile needs.
 */

const EXTENSION_ID = "mfnicocicmmlkpjnaffgihfjhdgjkdjg"
const EXTENSION_NAME = "OpenCode Browse"
const DEFAULT_DISPLAY = ":99"
const DEBUG_PORT = 9223
const RELAY = "http://127.0.0.1:19988"

const VALID_ACTIONS = ["status", "provision", "start", "stop", "restart", "pair"] as const

const input = {
  type: "object" as const,
  properties: {
    action: {
      type: "string",
      enum: [...VALID_ACTIONS],
      description: `Action. Valid: ${VALID_ACTIONS.join(", ")}`,
    },
    display: { type: "string", description: `X display to run the browser on (default ${DEFAULT_DISPLAY})` },
    force: { type: "boolean", description: "provision: re-download and re-unpack the extension even if present" },
    pairingTimeout: { type: "number", description: "pair: seconds to wait for the extension to pair (default 240)" },
  },
  required: ["action"],
  additionalProperties: false,
}

/** `<config>/.opencode/state/browse` — derived from this file, never from cwd. */
function paths(display: string) {
  const configRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..")
  const state = path.join(configRoot, ".opencode", "state", "browse")
  return {
    configRoot,
    state,
    ext: path.join(state, "ext"),
    unpacked: path.join(state, "ext", "unpacked"),
    profile: path.join(state, "profile"),
    // One pid file per display: the profile is shared, the process is not.
    chromiumPid: path.join(state, `chromium-${display.replace(":", "")}.pid`),
    xvfbPid: path.join(state, `xvfb-${display.replace(":", "")}.pid`),
    log: path.join(state, "chromium.log"),
    xvfbLog: path.join(state, "xvfb.log"),
    provisionMeta: path.join(state, "ext", "provisioned.json"),
  }
}

function which(bin: string): string | null {
  try {
    return execFileSync("sh", ["-c", `command -v ${bin}`], { encoding: "utf8" }).trim() || null
  } catch {
    return null
  }
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

function readPid(file: string): number | null {
  try {
    const raw = fs.readFileSync(file, "utf8").trim()
    const pid = Number(raw)
    if (!Number.isInteger(pid) || pid <= 0) return null
    process.kill(pid, 0)
    return pid
  } catch {
    return null
  }
}

function cmdline(pid: number): string {
  try {
    return fs.readFileSync(`/proc/${pid}/cmdline`, "utf8").split("\0").join(" ").trim()
  } catch {
    return ""
  }
}

/**
 * A pid is ours when its command line names our profile. `/proc/<pid>/environ`
 * is not a reliable read here (the extension process rewrites it), and the
 * per-display pid file already scopes the question.
 */
function isOurs(pid: number, profile: string): boolean {
  return cmdline(pid).includes(`--user-data-dir=${profile}`)
}

/** Socket presence is enough: Xvfb creates /tmp/.X11-unix/X<n> on listen. */
function displayUp(display: string): boolean {
  const n = display.replace(":", "").split(".")[0]
  return fs.existsSync(`/tmp/.X11-unix/X${n}`)
}

function chromiumBinary(): string | null {
  for (const b of ["chromium", "chromium-browser", "google-chrome-stable", "google-chrome"]) {
    const p = which(b)
    if (p) return p
  }
  return null
}

function chromiumVersion(bin: string): string {
  try {
    const out = execFileSync(bin, ["--version"], { encoding: "utf8", timeout: 15000 })
    return out.trim().split(" ").pop() ?? "0"
  } catch {
    return "0"
  }
}

// ── CRX ────────────────────────────────────────────────────────────────────────

function varint(buf: Buffer, pos: number): [number, number] {
  let result = 0
  let shift = 0
  for (;;) {
    const byte = buf[pos++]
    result += (byte & 0x7f) * 2 ** shift
    if (!(byte & 0x80)) return [result, pos]
    shift += 7
  }
}

function protobufFields(buf: Buffer): Array<[number, Buffer | number]> {
  const out: Array<[number, Buffer | number]> = []
  let p = 0
  while (p < buf.length) {
    let key: number
    ;[key, p] = varint(buf, p)
    const field = Math.floor(key / 8)
    const wire = key & 7
    if (wire === 0) {
      let v: number
      ;[v, p] = varint(buf, p)
      out.push([field, v])
    } else if (wire === 2) {
      let len: number
      ;[len, p] = varint(buf, p)
      out.push([field, buf.subarray(p, p + len)])
      p += len
    } else if (wire === 5) p += 4
    else if (wire === 1) p += 8
    else throw new Error(`unsupported protobuf wire type ${wire}`)
  }
  return out
}

/** Chrome derives an extension id from the first 16 bytes of sha256(public key). */
function idFromKey(publicKey: Buffer): string {
  const digest = crypto.createHash("sha256").update(publicKey).digest().subarray(0, 16)
  let id = ""
  for (const byte of digest) id += "abcdefghijklmnop"[byte >> 4] + "abcdefghijklmnop"[byte & 15]
  return id
}

/** Extract every public key the CRX3 header carries, so the signed one can be matched. */
function crxPublicKeys(crx: Buffer): Buffer[] {
  if (crx.toString("latin1", 0, 4) !== "Cr24") throw new Error("not a CRX file")
  const version = crx.readUInt32LE(4)
  if (version !== 3) throw new Error(`unsupported CRX version ${version}`)
  const headerLen = crx.readUInt32LE(8)
  const header = crx.subarray(12, 12 + headerLen)
  const keys: Buffer[] = []
  for (const [field, value] of protobufFields(header)) {
    if (field !== 2 && field !== 3) continue
    if (!Buffer.isBuffer(value)) continue
    const inner = protobufFields(value).find(([f, v]) => f === 1 && Buffer.isBuffer(v))
    if (inner) keys.push(inner[1] as Buffer)
  }
  return keys
}

async function downloadCrx(version: string): Promise<Buffer> {
  const url =
    "https://clients2.google.com/service/update2/crx?response=redirect&acceptformat=crx2,crx3" +
    `&prodversion=${encodeURIComponent(version)}&x=id%3D${EXTENSION_ID}%26uc`
  const res = await fetch(url, { redirect: "follow" })
  if (!res.ok) throw new Error(`CRX download failed: HTTP ${res.status}`)
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.toString("latin1", 0, 4) !== "Cr24") throw new Error("CRX download did not return a CRX file")
  return buf
}

// ── CDP ────────────────────────────────────────────────────────────────────────

class Cdp {
  private ws: WebSocket
  private nextId = 0
  private pending = new Map<number, (value: any) => void>()

  private constructor(ws: WebSocket) {
    this.ws = ws
    ws.onmessage = (event: MessageEvent) => {
      const msg = JSON.parse(String(event.data))
      const resolve = msg.id && this.pending.get(msg.id)
      if (resolve) {
        this.pending.delete(msg.id)
        resolve(msg)
      }
    }
  }

  static async connect(port: number): Promise<Cdp> {
    const info = (await (
      await fetch(`http://127.0.0.1:${port}/json/version`)
    ).json()) as { webSocketDebuggerUrl: string }
    const ws = new WebSocket(info.webSocketDebuggerUrl)
    await new Promise<void>((resolve, reject) => {
      ws.onopen = () => resolve()
      ws.onerror = () => reject(new Error("CDP websocket failed"))
    })
    return new Cdp(ws)
  }

  send(method: string, params: Record<string, unknown> = {}, sessionId?: string): Promise<any> {
    return new Promise((resolve) => {
      const id = ++this.nextId
      this.pending.set(id, resolve)
      this.ws.send(JSON.stringify({ id, method, params, sessionId }))
    })
  }

  /** Evaluate an expression in the page at `urlPrefix`, opening it when absent. */
  async evaluate(urlPrefix: string, expression: string): Promise<unknown> {
    const { result } = await this.send("Target.getTargets")
    const found = result.targetInfos.find((t: any) => t.type === "page" && t.url.startsWith(urlPrefix))
    const targetId = found
      ? found.targetId
      : (await this.send("Target.createTarget", { url: urlPrefix })).result.targetId
    const attached = await this.send("Target.attachToTarget", { targetId, flatten: true })
    const sessionId = attached.result.sessionId
    try {
      // A freshly created target needs a beat before its document exists.
      for (let i = 0; i < 20; i++) {
        const probe = await this.send(
          "Runtime.evaluate",
          { expression: "document.readyState", returnByValue: true },
          sessionId,
        )
        if (probe.result?.result?.value === "complete") break
        await sleep(250)
      }
      const out = await this.send(
        "Runtime.evaluate",
        { expression, returnByValue: true, awaitPromise: true },
        sessionId,
      )
      return out.result?.result?.value
    } finally {
      this.send("Target.detachFromTarget", { sessionId })
    }
  }

  close() {
    try {
      this.ws.close()
    } catch {}
  }
}

// ── extension provisioning ─────────────────────────────────────────────────────

async function provision(display: string, force: boolean) {
  const p = paths(display)
  const manifestPath = path.join(p.unpacked, "manifest.json")

  if (!force && fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"))
    if (manifest.key && idFromKey(Buffer.from(manifest.key, "base64")) === EXTENSION_ID) {
      return { ok: true, action: "provision", already: true, path: p.unpacked, version: manifest.version }
    }
  }

  const unzip = which("unzip")
  if (!unzip) throw new Error("unzip is required to unpack the extension")

  const bin = chromiumBinary()
  if (!bin) throw new Error("no Chromium-family browser found")
  const version = chromiumVersion(bin)

  fs.mkdirSync(p.ext, { recursive: true })
  const crx = await downloadCrx(version)
  const crxPath = path.join(p.ext, `browse-${version}.crx`)
  fs.writeFileSync(crxPath, crx)

  const keys = crxPublicKeys(crx)
  const matching = keys.find((k) => idFromKey(k) === EXTENSION_ID)
  if (!matching) {
    throw new Error(
      `CRX carries no key for ${EXTENSION_ID} (got: ${keys.map(idFromKey).join(", ") || "none"})`,
    )
  }

  fs.rmSync(p.unpacked, { recursive: true, force: true })
  fs.mkdirSync(p.unpacked, { recursive: true })
  // `unzip` warns about the CRX header bytes before the zip payload; exit 1 with
  // "extra bytes at beginning" is a successful extraction.
  try {
    execFileSync(unzip, ["-o", "-q", crxPath, "-d", p.unpacked], { stdio: "pipe" })
  } catch (error: any) {
    if (!fs.existsSync(manifestPath)) throw new Error(`unzip failed: ${error.stderr ?? error.message}`)
  }
  if (!fs.existsSync(manifestPath)) throw new Error("unpacked CRX has no manifest.json")

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"))
  manifest.key = matching.toString("base64")
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)

  const meta = {
    extensionId: EXTENSION_ID,
    name: EXTENSION_NAME,
    version: manifest.version,
    crx: crxPath,
    sha256: crypto.createHash("sha256").update(crx).digest("hex"),
    provisionedAt: new Date().toISOString(),
  }
  fs.writeFileSync(p.provisionMeta, `${JSON.stringify(meta, null, 2)}\n`)

  return { ok: true, action: "provision", path: p.unpacked, version: manifest.version, sha256: meta.sha256 }
}

// ── process control ────────────────────────────────────────────────────────────

async function ensureXvfb(display: string) {
  const p = paths(display)
  if (displayUp(display)) return { started: false, display }

  const xvfb = which("Xvfb")
  if (!xvfb) throw new Error("Xvfb is required to run the browser off your desktop display")

  fs.mkdirSync(p.state, { recursive: true })
  const log = fs.openSync(p.xvfbLog, "a")
  const child = spawn(xvfb, [display, "-screen", "0", "1920x1080x24", "-nolisten", "tcp", "-ac"], {
    detached: true,
    stdio: ["ignore", log, log],
  })
  child.unref()
  fs.writeFileSync(p.xvfbPid, String(child.pid))

  for (let i = 0; i < 40; i++) {
    if (displayUp(display)) return { started: true, display, pid: child.pid }
    await sleep(250)
  }
  throw new Error(`Xvfb did not come up on ${display}; see ${p.xvfbLog}`)
}

/** Relay reachability — `/` is unauthenticated; other routes need the relay token. */
async function relayUp(): Promise<boolean> {
  try {
    const res = await fetch(`${RELAY}/`, { signal: AbortSignal.timeout(1500) })
    return res.ok
  } catch {
    return false
  }
}

async function start(display: string) {
  const p = paths(display)
  const existing = readPid(p.chromiumPid)
  if (existing && isOurs(existing, p.profile)) {
    return { ok: true, action: "start", already: true, pid: existing, display }
  }

  const provisioned = await provision(display, false)
  await ensureXvfb(display)

  const bin = chromiumBinary()
  if (!bin) throw new Error("no Chromium-family browser found")
  if (!bin.includes("chromium")) {
    throw new Error(
      `${bin} is branded Chrome, which ignores --load-extension since 137; install chromium`,
    )
  }

  fs.mkdirSync(p.profile, { recursive: true })
  fs.mkdirSync(p.state, { recursive: true })
  const log = fs.openSync(p.log, "a")

  const args = [
    `--user-data-dir=${p.profile}`,
    "--no-first-run",
    "--no-default-browser-check",
    // Branded Chrome 137+ gates the flag behind this feature; Chromium honours
    // it either way, and passing it costs nothing if the build has no such gate.
    "--disable-features=DisableLoadExtensionCommandLineSwitch",
    `--load-extension=${p.unpacked}`,
    `--remote-debugging-port=${DEBUG_PORT}`,
    "--remote-debugging-address=127.0.0.1",
    "--password-store=basic",
    "--window-position=0,0",
    "--window-size=1920,1080",
    "--noerrdialogs",
    "about:blank",
  ]

  const child = spawn(bin, args, {
    detached: true,
    stdio: ["ignore", log, log],
    env: { ...process.env, DISPLAY: display },
  })
  child.unref()
  fs.writeFileSync(p.chromiumPid, String(child.pid))

  for (let i = 0; i < 60; i++) {
    await sleep(500)
    try {
      const res = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`, {
        signal: AbortSignal.timeout(1000),
      })
      if (res.ok) {
        return {
          ok: true,
          action: "start",
          pid: child.pid,
          display,
          version: (provisioned as any).version,
          debugPort: DEBUG_PORT,
        }
      }
    } catch {}
  }
  throw new Error(`Chromium did not expose its debug port; see ${p.log}`)
}

function stop(display: string) {
  const p = paths(display)
  const stopped: Array<{ what: string; pid: number }> = []

  const chromePid = readPid(p.chromiumPid)
  if (chromePid && isOurs(chromePid, p.profile)) {
    try {
      process.kill(chromePid, "SIGTERM")
      stopped.push({ what: "chromium", pid: chromePid })
    } catch {}
  }
  fs.rmSync(p.chromiumPid, { force: true })

  const xvfbPid = readPid(p.xvfbPid)
  // Only the Xvfb this tool started; a desktop session's server is never in this file.
  if (xvfbPid && cmdline(xvfbPid).includes("Xvfb")) {
    try {
      process.kill(xvfbPid, "SIGTERM")
      stopped.push({ what: "xvfb", pid: xvfbPid })
    } catch {}
  }
  fs.rmSync(p.xvfbPid, { force: true })

  return { ok: true, action: "stop", stopped }
}

// ── pairing ────────────────────────────────────────────────────────────────────

/** Drive the extension's own settings page: open the pairing view, fill the code, connect. */
function pairingScript(code: string) {
  return `(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const text = (el) => (el.innerText || el.textContent || "").trim();
    const buttons = () => [...document.querySelectorAll("button")];
    const findButton = (re) => buttons().find((b) => re.test(text(b)));
    const setValue = (field, value) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
      setter.call(field, value);
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.dispatchEvent(new Event("change", { bubbles: true }));
    };
    const waitFor = async (fn, tries) => {
      for (let i = 0; i < tries; i++) {
        const hit = fn();
        if (hit) return hit;
        await sleep(150);
      }
      return null;
    };

    // The pairing view replaces the settings body; the field and Connect only
    // exist once it has rendered, which races a fresh profile's first paint.
    const field = () =>
      document.querySelector("#field-control-cl-8") ||
      [...document.querySelectorAll("input")].find((i) => /XXXX-XXXX/i.test(i.placeholder || ""));

    if (!field()) {
      const opener = findButton(/pair with a code/i);
      if (opener) opener.click();
    }

    const input = await waitFor(field, 60);
    if (!input) return JSON.stringify({ ok: false, reason: "pairing field not found" });
    input.focus();
    setValue(input, ${JSON.stringify(code)});
    await sleep(300);

    const connect =
      findButton(/^connect$/i) ||
      findButton(/^pair$/i) ||
      (await waitFor(() => findButton(/^connect$/i) || findButton(/^pair$/i), 60));
    if (!connect) return JSON.stringify({ ok: false, reason: "connect button not found", buttons: buttons().map(text) });
    connect.click();

    for (let i = 0; i < 60; i++) {
      await sleep(400);
      if (document.body.innerText.includes("Connected to the relay")) {
        return JSON.stringify({ ok: true, paired: true });
      }
      const error = document.querySelector("[role=alert]");
      if (error && text(error)) {
        return JSON.stringify({ ok: false, reason: text(error).slice(0, 160) });
      }
    }
    return JSON.stringify({ ok: false, reason: "no confirmation after connect", text: document.body.innerText.slice(0, 200) });
  })()`
}

async function browseStatusJson(): Promise<any | null> {
  const bin = path.join(os.homedir(), ".local/bin/browse")
  if (!fs.existsSync(bin)) return null
  try {
    const out = execFileSync(bin, ["status", "--json"], { encoding: "utf8", timeout: 20000 })
    return JSON.parse(out)
  } catch {
    return null
  }
}

async function pair(display: string, timeoutSeconds: number) {
  const p = paths(display)
  const browseBin = path.join(os.homedir(), ".local/bin/browse")
  if (!fs.existsSync(browseBin)) throw new Error("browse is not installed at ~/.local/bin/browse")

  const current = await browseStatusJson()
  if (current?.extension?.connected) {
    return { ok: true, action: "pair", already: true, browser: current.extension?.origin }
  }

  // The relay only starts on first use; touch it so a pairing code has something
  // to redeem against.
  if (!(await relayUp())) {
    await browseStatusJson()
  }

  const child = spawn(browseBin, ["pair", `--wait-seconds`, String(timeoutSeconds)], {
    stdio: ["ignore", "pipe", "pipe"],
  })
  let output = ""
  let code: string | null = null
  child.stdout!.on("data", (chunk) => {
    output += String(chunk)
    code ??= output.match(/Pairing code:\s*([A-Z0-9]{4}-[A-Z0-9]{4})/)?.[1] ?? null
  })
  child.stderr!.on("data", (chunk) => (output += String(chunk)))

  try {
    for (let i = 0; i < 80 && !code; i++) await sleep(250)
    if (!code) throw new Error(`browse pair produced no code: ${output.slice(0, 300)}`)

    let cdp: Cdp | null = null
    for (let i = 0; i < 40 && !cdp; i++) {
      try {
        cdp = await Cdp.connect(DEBUG_PORT)
      } catch {
        await sleep(500)
      }
    }
    if (!cdp) throw new Error(`no debug port on ${DEBUG_PORT}; is the browser started?`)

    try {
      const result = await cdp.evaluate(
        `chrome-extension://${EXTENSION_ID}/settings.html`,
        pairingScript(code),
      )
      for (let i = 0; i < 60; i++) {
        await sleep(500)
        const status = await browseStatusJson()
        if (status?.extension?.connected) {
          return { ok: true, action: "pair", code, result: JSON.parse(String(result)), status }
        }
      }
      throw new Error(`pairing not confirmed; extension said ${result}`)
    } finally {
      cdp.close()
    }
  } finally {
    child.kill()
    fs.mkdirSync(p.state, { recursive: true })
    fs.writeFileSync(path.join(p.state, "pair.log"), output)
  }
}

// ── status ─────────────────────────────────────────────────────────────────────

async function status(display: string) {
  const p = paths(display)
  const chromiumPid = readPid(p.chromiumPid)
  const xvfbPid = readPid(p.xvfbPid)
  const manifestPath = path.join(p.unpacked, "manifest.json")
  let manifest: any = null
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"))
  } catch {}
  const browse = await browseStatusJson()

  return {
    ok: true,
    action: "status",
    display,
    displayUp: displayUp(display),
    xvfb: { pid: xvfbPid, ours: xvfbPid ? cmdline(xvfbPid).includes("Xvfb") : false },
    chromium: {
      pid: chromiumPid,
      running: Boolean(chromiumPid && isOurs(chromiumPid, p.profile)),
      onDisplay: chromiumPid ? display : null,
    },
    extension: manifest
      ? {
          version: manifest.version,
          id: manifest.key ? idFromKey(Buffer.from(manifest.key, "base64")) : null,
          idMatchesStore: manifest.key ? idFromKey(Buffer.from(manifest.key, "base64")) === EXTENSION_ID : false,
          path: p.unpacked,
        }
      : null,
    relay: { up: await relayUp(), url: RELAY },
    browse: browse
      ? {
          connected: browse.extension?.connected ?? false,
          pairingState: browse.extension?.pairingState ?? browse.pairingState ?? null,
          browsers: (browse.extension?.browsers ?? []).map((b: any) => b.name ?? b.id),
          tabs: browse.tabs?.length ?? 0,
        }
      : null,
    paths: { state: p.state, profile: p.profile, extension: p.unpacked, log: p.log },
  }
}

export const name = "browse-browser"

export const description =
  "Inspect or control the persistent browse browser: status, provision the extension, start/stop the Chromium on its own X display, and re-pair. The browser starts by itself; this is for diagnosis."

export { input }

export async function execute(args: { [k: string]: any }) {
  const action = args.action as (typeof VALID_ACTIONS)[number]
  const display = args.display ?? DEFAULT_DISPLAY

  if (!VALID_ACTIONS.includes(action)) {
    return {
      content: JSON.stringify({ ok: false, error: `unknown action ${action}; valid: ${VALID_ACTIONS.join(", ")}` }),
    }
  }

  try {
    switch (action) {
      case "status":
        return { content: JSON.stringify(await status(display), null, 1) }
      case "provision":
        return { content: JSON.stringify(await provision(display, Boolean(args.force)), null, 1) }
      case "start":
        return { content: JSON.stringify(await start(display), null, 1) }
      case "stop":
        return { content: JSON.stringify(stop(display), null, 1) }
      case "restart": {
        const stopped = stop(display)
        await sleep(2000)
        const started = await start(display)
        return { content: JSON.stringify({ ok: true, action: "restart", stopped, started }, null, 1) }
      }
      case "pair":
        return { content: JSON.stringify(await pair(display, args.pairingTimeout ?? 240), null, 1) }
    }
  } catch (error: any) {
    return { content: JSON.stringify({ ok: false, action, error: String(error?.message ?? error) }, null, 1) }
  }
  return { content: JSON.stringify({ ok: false, error: "unreachable" }) }
}

/**
 * Bring the browser up without being asked. Called from the plugin's setup, so
 * any session on this machine has a browser the browse MCP can drive; a session
 * that never browses pays one pid check.
 *
 * A lock file keeps two sessions starting at once from spawning two Chromiums.
 */
export async function ensure(options: { display?: string } = {}) {
  const display = options.display ?? DEFAULT_DISPLAY
  const p = paths(display)

  const running = readPid(p.chromiumPid)
  if (running && isOurs(running, p.profile)) {
    const current = await browseStatusJson()
    if (current?.extension?.connected) {
      return { ok: true, state: "already-running", pid: running, paired: true }
    }
    // Up but the relay lost the pairing (relay state reset): re-pair silently.
    await pair(display, 90)
    return { ok: true, state: "already-running", pid: running, paired: true }
  }

  fs.mkdirSync(p.state, { recursive: true })
  const lock = path.join(p.state, "ensure.lock")
  try {
    const fd = fs.openSync(lock, "wx")
    fs.writeSync(fd, String(Date.now()))
    fs.closeSync(fd)
  } catch {
    // Another session is starting it, or a stale lock from a crash. A lock older
    // than two minutes is treated as stale.
    try {
      const age = Date.now() - Number(fs.readFileSync(lock, "utf8"))
      if (!Number.isFinite(age) || age > 120_000) fs.rmSync(lock, { force: true })
      else return { ok: true, state: "starting-elsewhere" }
    } catch {
      return { ok: true, state: "starting-elsewhere" }
    }
  }

  try {
    await start(display)
    const current = await browseStatusJson()
    if (!current?.extension?.connected) await pair(display, 120)
    const after = await browseStatusJson()
    return { ok: true, state: "started", paired: Boolean(after?.extension?.connected) }
  } finally {
    fs.rmSync(lock, { force: true })
  }
}
