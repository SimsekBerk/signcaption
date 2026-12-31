// A returning user: consent already given, so the panel starts from the popup without any click inside it. Needs internet.
import { join } from "node:path";
import { launch, sleep, speak, tempDir } from "./chrome.mjs";
let failed = 0;
const check = (n, ok, info = "") => {
  if (!ok) failed++;
  console.log(ok ? "PASS" : "FAIL", n, info);
};
setTimeout(() => {
  console.log("FAIL timeout");
  process.exit(1);
}, 60000).unref();
const d = tempDir(),
  wav = join(d, "m.wav");
speak("Bugün hava çok güzel.", wav, { tail: 2 });
const c = await launch(d, wav, "popup.html");
try {
  await c.until(`document.getElementById('source')?.onchange != null`);
  await c.ev(`chrome.storage.local.set({settings:{googleConsent:true}})`);
  await c.ev(`document.getElementById('toggle').click()`);
  let target;
  for (let i = 0; i < 40 && !target; i++) {
    await sleep(100);
    target = (await c.cdp("Target.getTargets")).targetInfos.find((t) => t.url.endsWith("/panel.html"));
  }
  const { sessionId } = await c.cdp("Target.attachToTarget", { targetId: target.targetId, flatten: true });
  const ev = async (x) =>
    (await c.cdp("Runtime.evaluate", { expression: x, awaitPromise: true, returnByValue: true }, sessionId))
      .result.value;
  const until = async (x, ms = 15000) => {
    for (const t = Date.now(); Date.now() - t < ms; await sleep(50)) if (await ev(x)) return true;
    return false;
  };
  const status = `document.getElementById('status').textContent`;
  check(
    "captions start without a click in the panel",
    await until(`/hava/i.test(document.getElementById('lines').textContent)`),
    await ev(
      `document.getElementById('lines').textContent+' | '+document.getElementById('interim').textContent+' | '+document.getElementById('status').textContent`,
    ),
  );
  check("no click happened there", !(await ev(`navigator.userActivation.hasBeenActive`)));
  await sleep(9000);
  check("sound is noticed", (await ev(status)) === "● Dinliyor", await ev(status));
  await ev(`document.getElementById('toggle').click()`);
  await until(`${status} === 'Kapalı'`);
  await ev(
    `(()=>{const m=navigator.mediaDevices,o=m.getUserMedia.bind(m);globalThis.tracks=[];m.getUserMedia=async a=>{const s=await o(a);tracks.push(s.getTracks()[0]);return s}})()`,
  );
  await ev(`(()=>{const t=document.getElementById('toggle');t.click();t.click()})()`);
  await sleep(2500);
  check(
    "a double click opens the microphone once",
    (await ev(`tracks.length`)) === 1,
    await ev(`tracks.length`),
  );
  await ev(`document.getElementById('toggle').click()`);
  await sleep(1500);
  check("stopping lets every microphone go", await ev(`tracks.every(t=>t.readyState==='ended')`));
} catch (e) {
  failed++;
  console.log("FAIL", e);
}
await c.close();
process.exit(failed ? 1 : 0);
