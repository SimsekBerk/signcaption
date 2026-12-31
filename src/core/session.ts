import type { AsrProvider, AsrStream } from "../asr/types.ts";
import { AsrError } from "../asr/types.ts";
import { applyResult, emptyCaptions, markGap, type CaptionState } from "./captions.ts";

export type Status = "idle" | "connecting" | "listening" | "paused" | "reconnecting" | "error";
export const backoffMs = (attempt: number, rand = Math.random()): number =>
  Math.min(8000, 400 * 2 ** attempt) * (0.7 + 0.6 * rand);
const MAX_ATTEMPTS = 8;

/** Keeps captions going across lost connections. It knows nothing about the DOM or the speech engine. */
export class CaptionSession {
  state: CaptionState = emptyCaptions();
  status: Status = "idle";
  error: AsrError | null = null;
  #provider: AsrProvider;
  #language: string;
  #onChange: () => void;
  #stream: AsrStream | null = null;
  #run = 0;
  #attempt = 0;

  constructor(provider: AsrProvider, language: string, onChange: () => void) {
    this.#provider = provider;
    this.#language = language;
    this.#onChange = onChange;
  }

  async start(): Promise<void> {
    this.error = null;
    this.#attempt = 0;
    this.#set("connecting");
    await this.#connect(++this.#run);
  }
  async end(status: "idle" | "paused" = "idle"): Promise<void> {
    this.#run++; // makes any reconnect that is still waiting give up
    const s = this.#stream;
    this.#stream = null;
    this.#set(status);
    await s?.finish(); // the last words arrive after the last audio
    if (this.state.interim.trim()) {
      // Words Chrome never finished are still on screen, so they must also be in the copy and the download.
      this.state = applyResult(this.state, { final: this.state.interim, interim: "", endOfSentence: true });
      this.#onChange();
    }
  }
  clear(): void {
    this.state = emptyCaptions();
    this.#onChange();
  }

  async #connect(run: number): Promise<void> {
    let lost = false; // an engine may report one failure both by closing and by rejecting
    const onLost = (e: AsrError) => {
      if (!lost && run === this.#run) {
        lost = true;
        void this.#lost(run, e);
      }
    };
    try {
      const stream = await this.#provider.open(this.#language, {
        // Only real words prove the connection works: Chrome says "started" even when offline.
        onResult: (r) => {
          this.#attempt = 0;
          this.state = applyResult(this.state, r);
          this.#onChange();
        },
        onClosed: onLost,
      });
      if (run !== this.#run) {
        await stream.finish();
        return;
      }
      if (lost) return;
      this.#stream = stream;
      this.#set("listening");
    } catch (e) {
      onLost(e instanceof AsrError ? e : new AsrError("provider", String(e)));
    }
  }
  async #lost(run: number, err: AsrError): Promise<void> {
    this.#stream = null;
    if ((this.state.lines.length && this.state.lines.at(-1)!.kind !== "gap") || this.state.interim)
      this.state = markGap(this.state);
    if (!err.retryable || this.#attempt >= MAX_ATTEMPTS) {
      this.error = err;
      this.#set("error");
      return;
    }
    this.#set("reconnecting");
    await new Promise((r) => setTimeout(r, backoffMs(this.#attempt++)));
    if (run === this.#run) await this.#connect(run);
  }
  #set(s: Status): void {
    this.status = s;
    this.#onChange();
  }
}
