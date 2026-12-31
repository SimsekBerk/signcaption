// Real Chrome, the built extension and Chrome's real speech service. The microphone is a WAV of the Turkish system voice.
// Needs internet: the synthetic speech is sent to Google.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { launch, sleep, speak, tempDir } from "./chrome.mjs";
let failed = 0;
const check = (n, ok, info = "") => {
  if (!ok) failed++;
  console.log(ok ? "PASS" : "FAIL", n, info);
};
const $ = (i) => `document.getElementById('${i}')`;
const TEXT = "Merhaba, bugünkü toplantıya hoş geldiniz. Önce bütçeyi konuşacağız.";
async function main() {
  const d = tempDir(),
    wav = join(d, "m.wav");
  speak(TEXT, wav);
  const c = await launch(d, wav),
    text = (i) => c.ev(`${$(i)}.textContent`);
  try {
    await c.until(`${$("toggle")}?.onclick != null`);
    // Watch every recognition start, to prove the chosen track is always passed.
    await c.ev(
      `(()=>{ const R=globalThis.SpeechRecognition??webkitSpeechRecognition, o=R.prototype.start; globalThis.starts=[]; R.prototype.start=function(t){ starts.push(t?.kind??'NONE'); return o.call(this,t); }; })()`,
    );
    await c.ev(`${$("toggle")}.click()`);
    await sleep(400);
    check(
      "nothing is recognised before consent",
      (await c.ev("starts.length")) === 0 && !(await c.ev(`${$("consent")}.hidden`)),
    );
    await c.ev(`${$("agree")}.click()`);
    check(
      "reaches listening",
      await c.until(`${$("status")}.textContent.includes('Dinliyor')`),
      await text("status"),
    );
    check(
      "draft words appear while speaking",
      await c.until(`${$("interim")}.textContent.length > 5`),
      await text("interim"),
    );
    check(
      "real Turkish captions appear",
      await c.until(`/bütçeyi konuşacağız/i.test(${$("lines")}.textContent)`, 20000),
      await text("lines"),
    );
    check("sound level moves", await c.until(`parseFloat(${$("meter")}.firstElementChild.style.width) > 5`));
    await c.ev(`${$("pause")}.click()`);
    await sleep(1500);
    const n = (await text("lines")).length;
    await sleep(6000);
    check("pause adds nothing", (await text("lines")).length === n, await text("status"));
    await c.ev(`${$("pause")}.click()`);
    check("resume captions again", await c.until(`${$("lines")}.textContent.length > ${n}`, 20000));
    await c.ev(`${$("larger")}.click()`);
    await sleep(100);
    check(
      "font size is saved",
      (await c.ev(`chrome.storage.local.get('settings').then(x=>x.settings.fontSize)`)) === 36,
    );
    // Long text must scroll inside the caption area: controls stay visible and no space is wasted.
    const fits = () =>
      c.ev(
        `(()=>{const m=${$("scroll")}.getBoundingClientRect(),f=document.querySelector('footer').getBoundingClientRect(),h=document.querySelector('header').getBoundingClientRect();return Math.abs(m.top-h.bottom)<2&&Math.abs(f.top-m.bottom)<2&&Math.abs(f.bottom-innerHeight)<2})()`,
      );
    const short = await fits();
    await c.ev(
      `(()=>{const p=document.createElement('p');p.id='x';p.textContent='uzun metin '.repeat(400);${$("scroll")}.append(p)})()`,
    );
    const long = await fits();
    await c.ev(`${$("x")}.remove()`);
    check("caption area fills the panel, controls stay on screen", short && long, `${short} ${long}`);
    const shot = await c.cdp("Page.captureScreenshot", { format: "png" }, c.s);
    if (process.env.SHOT) writeFileSync(process.env.SHOT, Buffer.from(shot.data, "base64"));
    await c.ev(`${$("toggle")}.click()`);
    await sleep(1500);
    check("stop", (await text("status")) === "Kapalı");
    await c.ev(`${$("clear")}.click()`);
    check("delete removes the transcript", (await text("lines")) === "");
    await c.ev(`chrome.windows.getCurrent().then(w=>chrome.storage.session.set({start:{windowId:w.id}}))`);
    check(
      "the popup can start a panel that is already open",
      await c.until(`${$("status")}.textContent.includes('Dinliyor')`),
      await text("status"),
    );
    check(
      "the chosen sound is always passed to Chrome",
      await c.ev("starts.length>=3 && starts.every(k=>k==='audio')"),
      JSON.stringify(await c.ev("starts")),
    );
  } finally {
    await c.close();
  }
}
async function offline() {
  const d = tempDir(),
    wav = join(d, "m.wav");
  speak(TEXT, wav);
  const c = await launch(d, wav, "panel.html", ["--host-resolver-rules=MAP * ~NOTFOUND"]);
  try {
    await c.until(`${$("toggle")}?.onclick != null`);
    await c.ev(`chrome.storage.local.set({settings:{googleConsent:true}})`);
    await c.ev(`${$("toggle")}.click()`);
    check(
      "offline: says it is reconnecting",
      await c.until(`${$("status")}.textContent.includes('yeniden deneniyor')`, 15000),
      await c.ev(`${$("status")}.textContent`),
    );
    check(
      "offline: finally stops and explains",
      await c.until(`${$("status")}.textContent.includes('ulaşılamıyor')`, 50000),
      await c.ev(`${$("status")}.textContent`),
    );
  } finally {
    await c.close();
  }
}
setTimeout(() => {
  console.log("FAIL timeout");
  process.exit(1);
}, 85000).unref();
for (const r of await Promise.allSettled([main(), offline()]))
  if (r.status === "rejected") {
    failed++;
    console.log("FAIL", r.reason);
  }
process.exit(failed ? 1 : 0);
