// Captions the sound of another tab: a page speaks Turkish, the panel captions it. Needs internet.
// --allowlisted-extension-id stands in for the user clicking the icon on that tab, which a script cannot do.
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { launch, sleep, speak, tempDir } from "./chrome.mjs";
const id = [
  ...createHash("sha256")
    .update(realpathSync(process.env.OUT ?? "dist"))
    .digest("hex")
    .slice(0, 32),
]
  .map((c) => String.fromCharCode(97 + parseInt(c, 16)))
  .join("");
const d = tempDir(),
  wav = join(d, "t.wav");
speak("Toplantı yarın saat onda başlayacak. Lütfen raporları getirin.", wav);
const web = createServer((q, r) => {
  if (q.url === "/a.wav") {
    r.setHeader("content-type", "audio/wav");
    r.end(readFileSync(wav));
  } else {
    r.setHeader("content-type", "text/html");
    r.end("<!doctype html><title>talk</title><audio src=/a.wav autoplay loop></audio>");
  }
}).listen(0);
await new Promise((r) => web.once("listening", r));
let failed = 0;
const check = (n, ok, info = "") => {
  if (!ok) failed++;
  console.log(ok ? "PASS" : "FAIL", n, info);
};
setTimeout(() => {
  console.log("FAIL timeout");
  process.exit(1);
}, 50000).unref();
// tabCapture is optional in the manifest and cannot be granted by a script, so `npm run e2e:tab` builds with it as a normal permission.
const c = await launch(d, null, "panel.html", [
  `--allowlisted-extension-id=${id}`,
  "--autoplay-policy=no-user-gesture-required", // the talking page must play without a click
]);
try {
  await c.until(`document.getElementById('toggle')?.onclick != null`);
  await c.cdp("Target.createTarget", { url: `http://localhost:${web.address().port}/` });
  await sleep(1500);
  await c.ev(`(async()=>{ await chrome.storage.local.set({settings:{googleConsent:true,source:'tab'}}); const all=await chrome.tabs.query({}); const self=await chrome.tabs.getCurrent();
    for(const t of all.filter(t=>t.id!==self.id).reverse()){ try{ const tab=await chrome.tabCapture.getMediaStreamId({targetTabId:t.id}); await chrome.storage.session.set({start:{tab,windowId:self.windowId}}); return }catch(e){ globalThis.err=String(e) } } throw new Error(globalThis.err) })()`);
  const lines = "document.getElementById('lines').textContent",
    status = "document.getElementById('status').textContent";
  check(
    "another tab's speech is captioned",
    await c.until(`/raporları getirin/i.test(${lines})`, 25000),
    (await c.ev(lines)) + " | " + (await c.ev(status)),
  );
  await c.ev("document.getElementById('pause').click()");
  await sleep(1200);
  await c.ev("document.getElementById('pause').click()");
  check("pause and resume keep the tab", await c.until(`${status}.includes('Dinliyor')`), await c.ev(status));
} catch (e) {
  failed++;
  console.log("FAIL", e);
}
await c.close();
web.close();
process.exit(failed ? 1 : 0);
