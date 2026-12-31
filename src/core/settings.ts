export interface Settings {
  language: string;
  fontSize: number;
  textColor: string;
  backgroundColor: string;
  source: "mic" | "tab";
  googleConsent: boolean;
}
export const DEFAULTS: Settings = {
  language: "tr",
  fontSize: 32,
  textColor: "#ffffff",
  backgroundColor: "#111111",
  source: "mic",
  googleConsent: false,
};

const luminance = (hex: string): number => {
  const c = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
};
/** WCAG contrast ratio. The panel warns below 4.5 instead of silently allowing unreadable captions. */
export const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};
export const loadSettings = async (): Promise<Settings> => ({
  ...DEFAULTS,
  ...((await chrome.storage.local.get("settings"))["settings"] as Partial<Settings> | undefined),
});
export const saveSettings = async (patch: Partial<Settings>): Promise<void> => {
  await chrome.storage.local.set({ settings: { ...(await loadSettings()), ...patch } });
};
/** Left by the popup for the panel of the same browser window. `tab` is a one-time permission to hear one tab. */
export interface StartRequest {
  windowId: number;
  tab?: string;
}
