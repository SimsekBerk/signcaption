// Starts a throwaway Chrome with the built extension and a WAV file as its microphone.
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Turkish system voice → plain 44-byte-header WAV. `tail` seconds of silence follow, because Chrome loops the file. */
export function speak(text, file, { rate = 175, tail = 3 } = {}) {
  execFileSync("say", ["-v", "Yelda", "-r", String(rate), "-o", file, "--data-format=LEI16@48000", text]);
  const raw = readFileSync(file),
    at = raw.indexOf("data"),
    pcm = Buffer.concat([
      raw.subarray(at + 8, at + 8 + raw.readUInt32LE(at + 4)),
      Buffer.alloc(96000 * tail),
    ]),
    h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write("WAVEfmt ", 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(48000, 24);
  h.writeUInt32LE(96000, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(pcm.length, 40);
  writeFileSync(file, Buffer.concat([h, pcm]));
  return pcm.length / 96000;
}
export const tempDir = () => mkdtempSync(join(tmpdir(), "sc-"));
export async function launch(dir, wav, page = "panel.html", args = []) {
  const chrome = spawn(
    CHROME,
    [
      "--headless=new",
      "--remote-debugging-pipe",
      "--enable-unsafe-extension-debugging",
      `--user-data-dir=${join(dir, "p")}`,
      "--no-first-run",
      // No WAV means no fake microphone and no automatic permission, so the real microphone stays refused.
      ...(wav
        ? [
            "--use-fake-device-for-media-stream",
            "--use-fake-ui-for-media-stream",
            `--use-file-for-fake-audio-capture=${wav}`,
          ]
        : ["--deny-permission-prompts"]),
      "--disable-features=AudioServiceSandbox",
      "--autoplay-policy=no-user-gesture-required",
      ...args,
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] },
  );
  let id = 0,
    buf = "";
  const wait = new Map();
  chrome.stdio[4].on("data", (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf("\0")) >= 0) {
      const m = JSON.parse(buf.slice(0, i));
      buf = buf.slice(i + 1);
      if (m.id) {
        const [ok, no] = wait.get(m.id);
        m.error ? no(new Error(m.error.message)) : ok(m.result);
      }
    }
  });
  const cdp = (method, params = {}, sessionId) =>
    new Promise((ok, no) => {
      wait.set(++id, [ok, no]);
      chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + "\0");
    });
  const ext = (await cdp("Extensions.loadUnpacked", { path: resolve(process.env.OUT ?? "dist") })).id;
  const { targetId } = await cdp("Target.createTarget", { url: `chrome-extension://${ext}/${page}` });
  const { sessionId: s } = await cdp("Target.attachToTarget", { targetId, flatten: true });
  const ev = async (x) => {
    const r = await cdp(
      "Runtime.evaluate",
      { expression: x, awaitPromise: true, returnByValue: true, userGesture: true },
      s,
    );
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails.exception));
    return r.result.value;
  };
  const until = async (x, ms = 8000) => {
    const t = Date.now();
    while (Date.now() - t < ms) {
      if (await ev(x)) return true;
      await sleep(50);
    }
    return false;
  };
  const close = async () => {
    chrome.kill();
    await sleep(500);
    rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  };
  return { cdp, ev, until, close, s, ext };
}
