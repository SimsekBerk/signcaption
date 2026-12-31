import type { AsrResult } from "../core/captions.ts";
export type AsrErrorCode = "network" | "language" | "blocked" | "provider";
export class AsrError extends Error {
  readonly code: AsrErrorCode;
  constructor(code: AsrErrorCode, message: string) {
    super(message);
    this.code = code;
  }
  /** Trying again cannot fix an unsupported language or a blocked service. */
  get retryable(): boolean {
    return this.code === "network";
  }
}
export interface AsrStream {
  finish(): Promise<void>;
}
export interface AsrHandlers {
  onResult(r: AsrResult): void;
  onClosed(e: AsrError): void;
}
/** Swapping the speech engine means writing one of these, nothing else. */
export interface AsrProvider {
  open(language: string, h: AsrHandlers): Promise<AsrStream>;
}
