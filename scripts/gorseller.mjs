// README images. The captions in them are real recognition results of the Mac's Turkish voice, not typed-in text.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { launch, sleep, speak, tempDir } from "../test/chrome.mjs";
const $ = (i) => `document.getElementById('${i}')`;
async function panel(text, settings, done) {
  const d = tempDir(),
    wav = join(d, "m.wav");
  speak(text, wav, { rate: 185, tail: 25 });
  const c = await launch(d, wav);
  try {
    await c.cdp(
      "Emulation.setDeviceMetricsOverride",
      { width: 460, height: 680, deviceScaleFactor: 2, mobile: false },
      c.s,
    );
    await c.until(`${$("toggle")}?.onclick != null`);
    await c.ev(
      `chrome.storage.local.set({settings:${JSON.stringify({ googleConsent: true, ...settings })}})`,
    );
    await c.cdp("Page.reload", {}, c.s);
    await sleep(800);
    await c.until(`${$("toggle")}?.onclick != null`);
    await c.ev(`${$("toggle")}.click()`);
    if (!(await c.until(`${done}.test(${$("lines")}.textContent)`, 32000)))
      throw new Error("not recognised: " + (await c.ev(`${$("lines")}.textContent`)));
    await sleep(300);
    return (await c.cdp("Page.captureScreenshot", { format: "png" }, c.s)).data;
  } finally {
    await c.close();
  }
}
async function popup() {
  const d = tempDir(),
    c = await launch(d, null, "popup.html");
  try {
    await c.cdp(
      "Emulation.setDeviceMetricsOverride",
      { width: 320, height: 350, deviceScaleFactor: 3, mobile: false },
      c.s,
    );
    await c.until(`${$("source")}?.onchange != null`);
    await c.ev(`${$("source")}.value='tab'`);
    return (await c.cdp("Page.captureScreenshot", { format: "png" }, c.s)).data;
  } finally {
    await c.close();
  }
}
const [a, b, p] = await Promise.all([
  panel(
    "Hoş geldiniz. [[slnc 1500]] Toplantı saat üçte başlayacak. [[slnc 1500]] Sunumu ben yapacağım. [[slnc 1500]] Soruları sona bırakalım.",
    { fontSize: 36 },
    "/bırakalım/i",
  ),
  panel(
    "Yarın hava güneşli olacak. [[slnc 1500]] Sahilde buluşalım mı?",
    { fontSize: 60, textColor: "#ffe34d", backgroundColor: "#000000" },
    "/buluşalım/i",
  ),
  popup(),
]);
const icon = readFileSync("docs/simge/simge.svg").toString("base64");
const page = (
  bg,
  title,
  sub,
  img,
  w,
) => `<style>*{box-sizing:border-box;margin:0}body{width:1280px;height:800px;background:${bg};color:#111;font-family:system-ui;display:flex;align-items:center;justify-content:space-between;padding:0 80px;overflow:hidden}
h1{font-size:68px;line-height:1.08;letter-spacing:-1.5px;width:600px}p{font-size:32px;line-height:1.35;margin-top:28px;width:560px}img{width:${w}px;border-radius:18px;box-shadow:0 18px 50px #0005}</style><div><h1>${title}</h1><p>${sub}</p></div><img src="data:image/png;base64,${img}">`;
const jobs = [
  [
    "1-canli-altyazi",
    1280,
    800,
    page(
      "#ffd84d",
      "Konuşulanı anında okuyun",
      "Mikrofonunuzdaki sesi canlı altyazıya çevirir. Ücretsiz, hesap gerekmez.",
      a,
      480,
    ),
  ],
  [
    "2-okunaklilik",
    1280,
    800,
    page("#dfeaf5", "Yazıyı kendinize göre ayarlayın", "Boyutu, yazı rengini ve zemini siz seçin.", b, 480),
  ],
  [
    "3-ses-kaynagi",
    1280,
    800,
    page("#e4f1e3", "Yanınızdaki ses ya da sekmedeki toplantı", "Kaynağı seçin, başlatın.", p, 460),
  ],
  [
    "banner",
    1280,
    480,
    `<style>*{margin:0}body{width:1280px;height:480px;background:#1b1b1b;color:#fff;font-family:system-ui;display:flex;align-items:center;justify-content:center;gap:64px}img{width:220px}h1{font-size:104px;letter-spacing:-3px;line-height:1}p{font-size:42px;color:#ffd84d;margin-top:20px}</style><img src="data:image/svg+xml;base64,${icon}"><div><h1>SignCaption</h1><p>Canlı Türkçe altyazı</p></div>`,
  ],
];
const d = tempDir(),
  c = await launch(d, null);
for (const [name, w, h, html] of jobs) {
  const { targetId } = await c.cdp("Target.createTarget", { url: "about:blank" }),
    { sessionId } = await c.cdp("Target.attachToTarget", { targetId, flatten: true });
  await c.cdp(
    "Emulation.setDeviceMetricsOverride",
    { width: w, height: h, deviceScaleFactor: 1, mobile: false },
    sessionId,
  );
  const { frameTree } = await c.cdp("Page.getFrameTree", {}, sessionId);
  await c.cdp(
    "Page.setDocumentContent",
    { frameId: frameTree.frame.id, html: "<!doctype html>" + html },
    sessionId,
  );
  await sleep(500);
  writeFileSync(
    `docs/gorseller/${name}.png`,
    Buffer.from((await c.cdp("Page.captureScreenshot", { format: "png" }, sessionId)).data, "base64"),
  );
}
await c.close();
process.exit(0);
