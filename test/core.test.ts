import assert from "node:assert/strict";
import { test } from "node:test";
import { applyResult, emptyCaptions, markGap, toText } from "../src/core/captions.ts";
import { ChromeProvider, toError, type Recognition } from "../src/asr/chrome.ts";
import { AsrError, type AsrHandlers, type AsrProvider } from "../src/asr/types.ts";
import { backoffMs, CaptionSession } from "../src/core/session.ts";
import { contrast } from "../src/core/settings.ts";
import { cer, wer } from "../eval/wer.ts";

const r = (final: string, interim = "", endOfSentence = false) => ({ final, interim, endOfSentence });
test("interim text is replaced, final text is kept once", () => {
  let s = applyResult(emptyCaptions(), r("", "Mer"));
  s = applyResult(s, r("Merhaba", " na"));
  s = applyResult(s, r(" nasılsınız?", "", true));
  s = applyResult(s, r(" İyiyim.", ""));
  assert.equal(toText(s), "Merhaba nasılsınız?\nİyiyim.");
  assert.equal(s.interim, "");
});
test("a dropped connection keeps visible words and shows the gap", () => {
  const s = markGap(applyResult(emptyCaptions(), r("Toplantı", " yarın")));
  assert.match(toText(s), /^Toplantı yarın\n\[Bağlantı koptu: birkaç kelime eksik olabilir\]$/);
});
test("endless speech still breaks into lines", () => {
  let s = emptyCaptions();
  for (let i = 0; i < 200; i++) s = applyResult(s, r(" kelime"));
  assert.ok(s.lines.length >= 3);
});
test("backoff grows and is capped", () => {
  assert.ok(backoffMs(0, 0.5) < backoffMs(3, 0.5));
  assert.ok(backoffMs(20, 1) <= 10400);
});
test("contrast matches WCAG", () => {
  assert.equal(Math.round(contrast("#ffffff", "#000000")), 21);
  assert.ok(contrast("#777777", "#ffffff") < 4.5);
});
test("WER uses Turkish casing", () => {
  assert.equal(wer("IŞIK İZMİR'DE", "ışık izmirde"), 0);
  assert.equal(wer("bir iki üç dört", "bir iki dört"), 0.25);
  assert.ok(cer("geliyorum", "geliyorsun") < 0.4);
});

class Fake implements AsrProvider {
  opens = 0;
  h!: AsrHandlers;
  fail: AsrError | null = null;
  async open(_l: string, h: AsrHandlers) {
    this.opens++;
    if (this.fail) throw this.fail;
    this.h = h;
    return { finish: async () => {} };
  }
}
const wait = (ms: number) => new Promise((x) => setTimeout(x, ms));
test("a lost connection reconnects, keeps text and shows one gap", async () => {
  const p = new Fake(),
    s = new CaptionSession(p, "tr", () => {});
  await s.start();
  p.h.onResult(r("Yarın", " sabah"));
  p.h.onClosed(new AsrError("network", ""));
  assert.equal(s.status, "reconnecting");
  await wait(600);
  assert.equal(s.status, "listening");
  p.h.onClosed(new AsrError("network", ""));
  await wait(1100);
  assert.equal(p.opens, 3);
  p.h.onResult(r("Tamam"));
  assert.equal(toText(s.state), "Yarın sabah\n[Bağlantı koptu: birkaç kelime eksik olabilir]\nTamam");
  await s.end();
});
test("a blocked service is not retried; stop during a wait really stops", async () => {
  const p = new Fake();
  p.fail = toError("not-allowed");
  const s = new CaptionSession(p, "tr", () => {});
  await s.start();
  assert.equal(s.status, "error");
  assert.equal(p.opens, 1);
  p.fail = null;
  await s.start();
  p.h.onClosed(new AsrError("network", ""));
  await s.end();
  await wait(600);
  assert.equal(s.status, "idle");
  assert.equal(p.opens, 2);
});
const phrase = (transcript: string, isFinal: boolean) => ({ isFinal, 0: { transcript } });
function engine() {
  const recs: Recognition[] = [],
    tracks: unknown[] = [],
    track = {} as MediaStreamTrack;
  const provider = new ChromeProvider(track, () => {
    const x = {
      start(t: unknown) {
        tracks.push(t);
        queueMicrotask(() => x.onstart?.());
      },
      stop() {
        queueMicrotask(() => x.onend?.());
      },
      abort() {},
    } as unknown as Recognition;
    recs.push(x);
    return x;
  });
  return { recs, tracks, track, provider };
}
test("Chrome phrases become lines with a Turkish capital, each only once", async () => {
  const e = engine(),
    s = new CaptionSession(e.provider, "tr", () => {});
  await s.start();
  assert.equal(e.recs[0]!.lang, "tr-TR");
  e.recs[0]!.onresult!({ results: [phrase("iyi günler", true), phrase(" nas", false)] });
  assert.equal(s.state.interim, "nas");
  e.recs[0]!.onresult!({ results: [phrase("iyi günler", true), phrase(" nasılsınız", true)] });
  assert.equal(toText(s.state), "İyi günler\nNasılsınız");
  await s.end();
});
test("when Chrome ends a session by itself, the next starts at once and no word is dropped", async () => {
  const e = engine(),
    s = new CaptionSession(e.provider, "tr", () => {});
  await s.start();
  e.recs[0]!.onresult!({ results: [phrase("devam eden söz", false)] });
  e.recs[0]!.onerror!({ error: "no-speech" });
  e.recs[0]!.onend!();
  assert.equal(e.recs.length, 2);
  assert.equal(s.status, "listening");
  assert.equal(toText(s.state), "Devam eden söz");
  assert.ok(
    e.tracks.every((t) => t === e.track),
    "never lets Chrome pick its own microphone",
  );
  await s.end();
  assert.equal(e.recs.length, 2);
});
test("being offline is reported as a lost connection", async () => {
  const e = engine(),
    s = new CaptionSession(e.provider, "tr", () => {});
  await s.start();
  e.recs[0]!.onerror!({ error: "network" });
  e.recs[0]!.onend!();
  assert.equal(s.status, "reconnecting");
  await s.end();
});
test("a session is renewed between phrases before Chrome's five-minute cut", async (t) => {
  t.mock.timers.enable({ apis: ["Date"] });
  const e = engine(),
    s = new CaptionSession(e.provider, "tr", () => {});
  await s.start();
  t.mock.timers.tick(241_000);
  e.recs[0]!.onresult!({ results: [phrase("yarım", false)] });
  await Promise.resolve();
  assert.equal(e.recs.length, 1, "never in the middle of a phrase");
  e.recs[0]!.onresult!({ results: [phrase("yarım kalmaz", true)] });
  await Promise.resolve();
  assert.equal(e.recs.length, 2);
  assert.equal(toText(s.state), "Yarım kalmaz");
  assert.equal(s.status, "listening");
  await s.end();
});
test("stopping keeps words Chrome had not finished", async () => {
  const e = engine(),
    s = new CaptionSession(e.provider, "tr", () => {});
  await s.start();
  e.recs[0]!.onresult!({ results: [phrase("yarım kalan", false)] });
  await s.end();
  assert.equal(toText(s.state), "yarım kalan");
  assert.equal(s.state.interim, "");
});
test("Chrome never starting is reported instead of waiting forever", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const p = new ChromeProvider(
    {} as MediaStreamTrack,
    () => ({ start() {}, stop() {}, abort() {} }) as unknown as Recognition,
  );
  const opened = p.open("tr", { onResult() {}, onClosed() {} });
  t.mock.timers.tick(10_001);
  await assert.rejects(opened, { code: "network" });
});
