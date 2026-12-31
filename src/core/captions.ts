/** What every speech provider must report. `final` text never changes; `interim` replaces the previous interim. */
export interface AsrResult {
  final: string;
  interim: string;
  endOfSentence: boolean;
  speaker?: string;
}

export interface CaptionLine {
  id: number;
  text: string;
  speaker?: string;
  kind: "speech" | "gap";
}
export interface CaptionState {
  lines: CaptionLine[];
  interim: string;
  nextId: number;
  open: boolean;
}

export const emptyCaptions = (): CaptionState => ({ lines: [], interim: "", nextId: 1, open: false });

// A speaker who never pauses would otherwise produce one endless line.
const MAX_LINE_CHARS = 220;
const MAX_LINES = 5000;

export function applyResult(s: CaptionState, r: AsrResult): CaptionState {
  const lines = s.lines.slice();
  let { nextId, open } = s;
  if (r.final) {
    const last = lines.at(-1);
    if (open && last && last.speaker === r.speaker) {
      lines[lines.length - 1] = { ...last, text: last.text + r.final };
    } else if (r.final.trim()) {
      lines.push({ id: nextId++, text: r.final.trimStart(), speaker: r.speaker, kind: "speech" });
      open = true;
    }
    const cur = lines.at(-1);
    // Only break a long line after sentence punctuation, or at a hard cap, so sentences stay whole.
    if (
      cur &&
      ((cur.text.length > MAX_LINE_CHARS && /[.!?…]\s*$/.test(cur.text)) ||
        cur.text.length > MAX_LINE_CHARS * 2)
    )
      open = false;
  }
  if (r.endOfSentence) open = false;
  return { lines: lines.slice(-MAX_LINES), interim: r.interim, nextId, open };
}

/**
 * Connection lost. Text already on screen is kept, and the hole is shown:
 * a reader with hearing loss cannot hear that something was missed, so we must say it.
 */
export function markGap(s: CaptionState): CaptionState {
  const kept = s.interim.trim()
    ? applyResult(s, { final: s.interim, interim: "", endOfSentence: true })
    : { ...s, open: false };
  return {
    ...kept,
    interim: "",
    open: false,
    nextId: kept.nextId + 1,
    lines: [
      ...kept.lines,
      { id: kept.nextId, kind: "gap", text: "Bağlantı koptu: birkaç kelime eksik olabilir" },
    ],
  };
}

export const toText = (s: CaptionState): string =>
  s.lines
    .map((l) => (l.kind === "gap" ? `[${l.text}]` : (l.speaker ? `${l.speaker}: ` : "") + l.text.trim()))
    .join("\n");
