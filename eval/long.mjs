// Does it keep going? Numbered sentences for MINUTES (default 6), counting restarts and missing sentences.
import { join } from "node:path";
import { launch, sleep, speak, tempDir } from "../test/chrome.mjs";
import { normalise } from "./wer.ts";
const minutes = Number(process.env.MINUTES ?? 6),
  CITY = [
    "Ankara",
    "İzmir",
    "Bursa",
    "Antalya",
    "Trabzon",
    "Konya",
    "Samsun",
    "Erzurum",
    "Mersin",
    "Adana",
    "Kayseri",
    "Van",
  ];
const d = tempDir(),
  wav = join(d, "m.wav"),
  loop = speak(CITY.map((c) => `Yarın ${c} şehrine gidiyoruz.`).join(" "), wav, { tail: 1 });
const c = await launch(d, wav);
await c.until(`document.getElementById('toggle')?.onclick != null`);
await c.ev(
  `(()=>{ const R=globalThis.SpeechRecognition??webkitSpeechRecognition,o=R.prototype.start; globalThis.at=[]; const t0=performance.now(); R.prototype.start=function(t){ at.push(Math.round((performance.now()-t0)/1000)); this.addEventListener('error',e=>at.push(e.error)); return o.call(this,t) } })(); chrome.storage.local.set({settings:{googleConsent:true}})`,
);
await c.ev(`document.getElementById('toggle').click()`);
await sleep(minutes * 60000);
const lines = await c.ev(`[...document.querySelectorAll('#lines p')].map(p=>p.textContent)`),
  text = normalise(lines.join(" ")),
  said = Math.floor((minutes * 60) / loop) * CITY.length;
console.log(
  JSON.stringify({
    minutes,
    loop: +loop.toFixed(1),
    status: await c.ev(`document.getElementById('status').textContent`),
    starts: await c.ev("at"),
    lines: lines.length,
    longestLine: Math.max(...lines.map((l) => l.length)),
    gaps: lines.filter((l) => l.startsWith("Bağlantı")).length,
    spokenAtLeast: said,
    cities: CITY.reduce((n, x) => n + text.split(normalise(x)).length - 1, 0),
  }),
);
await c.close();
process.exit(0);
