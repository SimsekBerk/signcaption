// The real path a person takes: popup → side panel → consent → captions → a separate window. Needs internet.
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
}, 70000).unref();
const d = tempDir(),
  wav = join(d, "m.wav");
speak("Bugün hava çok güzel.", wav, { tail: 2 });
const c = await launch(d, wav, "popup.html");
try {
  await c.until(`document.getElementById('source')?.onchange != null`);
  await c.ev(`document.getElementById('toggle').click()`);
  let target;
  for (let i = 0; i < 40 && !target; i++) {
    await sleep(100);
    target = (await c.cdp("Target.getTargets")).targetInfos.find((t) => t.url.endsWith("/panel.html"));
  }
  check("the popup opens the side panel", !!target);
  const { sessionId } = await c.cdp("Target.attachToTarget", { targetId: target.targetId, flatten: true });
  const ev = async (x) => {
    const r = await c.cdp(
      "Runtime.evaluate",
      { expression: x, awaitPromise: true, returnByValue: true, userGesture: true },
      sessionId,
    );
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails.exception));
    return r.result.value;
  };
  const until = async (x, ms = 15000) => {
    for (const t = Date.now(); Date.now() - t < ms; await sleep(50)) if (await ev(x)) return true;
    return false;
  };
  const el = (i) => `document.getElementById('${i}')`,
    pip = "globalThis.opened?.document";
  check("consent is asked first", await until(`${el("consent")}?.hidden === false`));
  check(
    "copy, download and delete are off while empty",
    await ev(`${el("copy")}.disabled && ${el("clear")}.disabled`),
  );
  await ev(`${el("agree")}.click()`);
  check(
    "captions appear in the side panel",
    await until(`/hava çok güzel/i.test(${el("lines")}.textContent)`),
    await ev(`${el("lines")}.textContent`),
  );
  await ev(`(()=>{const o=window.open;window.open=(...a)=>(globalThis.opened=o.apply(window,a))})()`);
  await ev(`${el("float")}.click()`);
  check(
    "captions move to a separate window",
    await until(`!!${pip}?.getElementById('lines')?.children.length && !${el("moved")}.hidden`),
  );
  const n = await ev(`${pip}.getElementById('lines').children.length`);
  await sleep(1500);
  check("the window stays open", !(await ev("opened.closed")));
  check("captions continue there", await until(`${pip}?.getElementById('lines').children.length > ${n}`));
  check(
    "its status and look follow the panel",
    await ev(
      `${pip}.getElementById('floating-status').textContent.includes('Dinliyor') && getComputedStyle(${pip}.getElementById('scroll')).fontSize === '32px'`,
    ),
  );
  await ev(`${el("float")}.click()`);
  check(
    "closing it brings the captions back",
    await until(`!!document.querySelector('#moved[hidden] ~ #scroll #lines p')`),
  );
  await ev(
    `(()=>{const R=globalThis.SpeechRecognition??webkitSpeechRecognition,o=R.prototype.start;globalThis.langs=[];R.prototype.start=function(t){langs.push(this.lang);return o.call(this,t)}})()`,
  );
  // What the popup's language menu does. The first popup closed itself after starting.
  await ev(
    `chrome.storage.local.get('settings').then(({settings})=>chrome.storage.local.set({settings:{...settings,language:'en'}}))`,
  );
  check(
    "changing the language restarts recognition in it",
    await until(`langs.includes('en-US') && ${el("status")}.textContent.includes('Dinliyor')`),
  );
  await ev(`${el("toggle")}.click()`);
  check("stops", await until(`${el("status")}.textContent === 'Kapalı'`));
  await ev(`chrome.storage.session.set({start:{windowId:-5}})`);
  await sleep(700);
  check(
    "ignores a start meant for another browser window",
    (await ev(`${el("status")}.textContent`)) === "Kapalı",
  );
} catch (e) {
  failed++;
  console.log("FAIL", e);
}
await c.close();
process.exit(failed ? 1 : 0);
