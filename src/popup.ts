import { loadSettings, saveSettings } from "./core/settings.ts";
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const s = await loadSettings();
$<HTMLSelectElement>("language").value = s.language;
$("language").onchange = (e) => void saveSettings({ language: (e.target as HTMLSelectElement).value });
const win = await chrome.windows.getCurrent();
const tabs = chrome.tabs.query({ active: true, windowId: win.id! });
const ask = (type: string) =>
  chrome.runtime.sendMessage({ type }).catch(() => null) as Promise<{
    active: boolean;
    label: string;
  } | null>;
const show = (r: { active: boolean; label: string } | null) => {
  $("status").textContent = r?.label ?? "Kapalı";
  $("toggle").textContent = r?.active ? "Altyazıyı durdur" : "Altyazıyı başlat";
};
let now = await ask("status");
show(now);
$("toggle").onclick = async () => {
  if (now?.active) {
    show((now = await ask("stop")));
    return;
  }
  const [tab] = await tabs,
    source = $<HTMLSelectElement>("source").value;
  // The panel, not the popup, owns the sound: a popup closes as soon as it loses focus.
  const open = chrome.sidePanel.open({ windowId: win.id! }); // before anything slow, or the click no longer counts
  try {
    const start =
      source === "tab" ? { tab: await chrome.tabCapture.getMediaStreamId({ targetTabId: tab!.id! }) } : {};
    await open;
    await chrome.storage.session.set({ start });
    window.close();
  } catch {
    $("status").textContent = "Chrome bu sekmenin sesini vermiyor. Başka bir sekmede deneyin.";
  }
};
$<HTMLSelectElement>("source").value = s.source;
$("source").onchange = async (e) => {
  const el = e.target as HTMLSelectElement;
  // Asked only when wanted: Chrome shows a broad warning for it.
  if (el.value === "tab" && !(await chrome.permissions.request({ permissions: ["tabCapture"] })))
    el.value = "mic";
  await saveSettings({ source: el.value as "mic" | "tab" });
};
