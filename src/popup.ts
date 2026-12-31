import { loadSettings, saveSettings, type StartRequest } from "./core/settings.ts";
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
  $<HTMLSelectElement>("source").disabled = !!r?.active; // the sound source cannot change while captioning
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
    const start: StartRequest = { windowId: win.id! };
    if (source === "tab") start.tab = await chrome.tabCapture.getMediaStreamId({ targetTabId: tab!.id! });
    await open;
    await chrome.storage.session.set({ start });
    window.close();
  } catch {
    $("status").textContent =
      source === "tab"
        ? "Chrome bu sekmenin sesini vermiyor. Başka bir sekmede deneyin."
        : "Altyazı paneli açılamadı. Yeniden deneyin.";
  }
};
const tabAllowed = { permissions: ["tabCapture"] as chrome.runtime.ManifestPermission[] };
$<HTMLSelectElement>("source").value =
  s.source === "tab" && (await chrome.permissions.contains(tabAllowed)) ? "tab" : "mic";
$("source").onchange = async (e) => {
  const el = e.target as HTMLSelectElement;
  if (el.value === "tab") {
    // Asked only when wanted: Chrome shows a broad warning. The question can close this popup, so save the choice first.
    const [allowed] = await Promise.all([
      chrome.permissions.request(tabAllowed),
      saveSettings({ source: "tab" }),
    ]);
    if (allowed) return;
    el.value = "mic";
  }
  await saveSettings({ source: "mic" });
};
