import type { AsrResult } from "../core/captions.ts";
import { AsrError, type AsrHandlers, type AsrProvider, type AsrStream } from "./types.ts";

export interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string; message?: string }) => void) | null;
  onresult: ((e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  start(track: MediaStreamTrack): void;
  stop(): void;
  abort(): void;
}
/** Chrome cuts a session with a "network" error after 5 minutes (measured: 301 s). Renew earlier, between two phrases. */
const RENEW_AFTER_MS = 240_000;
const START_TIMEOUT_MS = 10_000;
const LOCALE: Record<string, string> = { tr: "tr-TR", en: "en-US", de: "de-DE" };

export function toError(code: string, message = ""): AsrError {
  if (code === "not-allowed" || code === "service-not-allowed")
    return new AsrError("blocked", message || code);
  if (code === "language-not-supported") return new AsrError("language", message || code);
  if (code === "network") return new AsrError("network", message || code);
  return new AsrError("provider", message || code);
}
/** Chrome sends no punctuation, so each finished phrase becomes its own line, starting with a capital (i → İ in Turkish). */
const asLine = (text: string, locale: string): string => {
  const t = text.trim();
  return t.charAt(0).toLocaleUpperCase(locale) + t.slice(1);
};

/**
 * Chrome's own speech recognition: free, no key, no server of ours. Chrome sends the audio to Google.
 * The track is always passed to start(). Without it Chrome opens the default microphone itself, whatever the user chose.
 */
export class ChromeProvider implements AsrProvider {
  #track: MediaStreamTrack;
  #make: () => Recognition;
  constructor(
    track: MediaStreamTrack,
    make: () => Recognition = () => {
      const g = globalThis as unknown as Record<string, new () => Recognition>;
      return new (g["SpeechRecognition"] ?? g["webkitSpeechRecognition"])!();
    },
  ) {
    this.#track = track;
    this.#make = make;
  }

  open(language: string, h: AsrHandlers): Promise<AsrStream> {
    const locale = LOCALE[language];
    if (!locale) return Promise.reject(new AsrError("language", language));
    return new Promise((ok, no) => {
      let finishing: (() => void) | null = null,
        rec: Recognition,
        interim = "",
        quickEnds = 0;
      const stream: AsrStream = {
        finish: () =>
          new Promise<void>((done) => {
            const timer = setTimeout(() => finishing?.(), 3000);
            finishing = () => {
              clearTimeout(timer);
              finishing = () => {};
              rec.onresult = rec.onend = null;
              rec.abort();
              done();
            };
            rec.stop(); // the last words arrive before "end"
          }),
      };
      const run = (): void => {
        let sent = 0,
          failed: AsrError | null = null;
        const began = Date.now();
        rec = this.#make();
        rec.lang = locale;
        rec.continuous = true;
        rec.interimResults = true;
        const giveUp = setTimeout(() => {
          failed = new AsrError("network", "recognition did not start");
          rec.abort();
          rec.onend?.();
        }, START_TIMEOUT_MS);
        rec.onstart = () => {
          clearTimeout(giveUp);
          ok(stream);
        };
        rec.onresult = (e) => {
          quickEnds = 0;
          interim = "";
          const emit = (r: AsrResult) => h.onResult(r);
          for (let i = sent; i < e.results.length; i++) {
            const r = e.results[i]!;
            if (r.isFinal && i === sent) {
              sent++;
              const line = asLine(r[0].transcript, locale);
              if (line) emit({ final: line, interim: "", endOfSentence: true });
            } else interim += r[0].transcript;
          }
          emit({ final: "", interim: interim.trim(), endOfSentence: false });
          if (!interim && sent && Date.now() - began > RENEW_AFTER_MS) rec.stop(); // "end" follows, and starts the next one
        };
        rec.onerror = (e) => {
          if (e.error !== "no-speech" && e.error !== "aborted") failed = toError(e.error, e.message);
        };
        rec.onend = () => {
          clearTimeout(giveUp);
          rec.onend = rec.onresult = rec.onerror = null;
          if (finishing) {
            finishing();
            return;
          }
          // Chrome ends a session by itself after silence or a few minutes. That is normal: start the next one at once.
          if (!failed && Date.now() - began < 1000 && ++quickEnds >= 3)
            failed = new AsrError("network", "recognition keeps ending");
          if (failed) {
            no(failed);
            h.onClosed(failed);
            return;
          }
          if (interim) {
            h.onResult({ final: asLine(interim, locale), interim: "", endOfSentence: true });
            interim = "";
          }
          run();
        };
        try {
          rec.start(this.#track);
        } catch (e) {
          clearTimeout(giveUp);
          rec.onend = null;
          const err = new AsrError("provider", String(e));
          no(err);
          h.onClosed(err);
        }
      };
      run();
    });
  }
}
