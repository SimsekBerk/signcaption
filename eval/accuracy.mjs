// Measures the finished extension on Turkish read by the Mac's system voice. Synthetic speech is easier than people:
// treat the result as an upper bound, not as an accuracy claim.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { launch, sleep, speak, tempDir } from "../test/chrome.mjs";
import { cer, normalise, wer } from "./wer.ts";
const EVERYDAY =
  "Dün akşam annemle pazara gittik. Domatesler çok pahalıydı ama yine de iki kilo aldık. Eve dönerken yağmur başladı ve şemsiyemiz yoktu. Kardeşim bugün gelmiyor çünkü işten geç çıkacak. Yarın sabah erkenden kahvaltı yapıp sahile ineceğiz. İstersen sen de bizimle gelebilirsin.";
const LECTURE =
  "Bugünkü derste hücre zarının yapısını inceleyeceğiz. Hücre zarı seçici geçirgendir ve yağ ile protein moleküllerinden oluşur. Küçük moleküller enerji harcanmadan geçebilir. Büyük moleküller ise taşıyıcı proteinlere ihtiyaç duyar. Sınavda bu konudan mutlaka soru çıkacak. Ödevlerinizi cuma gününe kadar teslim etmeyi unutmayın.";
const noise = (file, snrDb) => {
  const b = readFileSync(file),
    n = (b.length - 44) / 2;
  let e = 0,
    c = 0;
  for (let i = 0; i < n; i++) {
    const v = b.readInt16LE(44 + i * 2);
    if (Math.abs(v) > 200) {
      e += v * v;
      c++;
    }
  }
  const amp = (Math.sqrt(e / c) / 10 ** (snrDb / 20)) * Math.sqrt(3);
  let seed = 7;
  for (let i = 0; i < n; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const v = b.readInt16LE(44 + i * 2) + (seed / 0x3fffffff - 1) * amp;
    b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v))), 44 + i * 2);
  }
  writeFileSync(file, b);
};
const CASES = [
  ["everyday, clear", EVERYDAY, 175],
  ["lecture, clear", LECTURE, 175],
  ["everyday, fast", EVERYDAY, 260],
  ["everyday, noise at 10 dB", EVERYDAY, 175, 10],
  ["lecture, noise at 5 dB", LECTURE, 175, 5],
];
const $ = (i) => `document.getElementById('${i}')`;
async function run([name, text, rate, snr]) {
  const d = tempDir(),
    wav = join(d, "m.wav"),
    secs = speak(`[[slnc 2500]] ${text}`, wav, { rate, tail: 15 });
  if (snr !== undefined) noise(wav, snr);
  const c = await launch(d, wav);
  try {
    await c.until(`${$("toggle")}?.onclick != null`);
    await c.ev(`chrome.storage.local.set({settings:{googleConsent:true}})`);
    await c.ev(`${$("toggle")}.click()`);
    await sleep((secs - 15 + 5) * 1000);
    const got = await c.ev(
      `[...document.querySelectorAll('#lines p')].map(p=>p.textContent).join(' ')+' '+${$("interim")}.textContent`,
    );
    return {
      name,
      seconds: Math.round(secs - 15),
      words: normalise(text).split(" ").length,
      WER: +(wer(text, got) * 100).toFixed(1),
      CER: +(cer(text, got) * 100).toFixed(1),
      got,
    };
  } finally {
    await c.close();
  }
}
const out = await Promise.all(CASES.map((c) => run(c).catch((e) => ({ name: c[0], error: String(e) }))));
console.table(out.map(({ got, ...r }) => r));
for (const r of out) console.log(`\n${r.name}: ${r.got}`);
process.exit(0);
