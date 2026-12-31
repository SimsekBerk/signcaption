import { ChromeProvider } from "./asr/chrome.ts";
import { captureMicrophone, captureTab, type Capture } from "./audio.ts";
import { toText } from "./core/captions.ts";
import { CaptionSession, type Status } from "./core/session.ts";
import { contrast, loadSettings, saveSettings, type Settings } from "./core/settings.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const LABEL: Record<Status, string> = {
  idle: "Kapalı",
  connecting: "Bağlanıyor…",
  listening: "● Dinliyor",
  paused: "Duraklatıldı",
  reconnecting: "Bağlantı koptu, yeniden deneniyor…",
  error: "Durdu",
};
const ERROR: Record<string, string> = {
  network: "Google'ın konuşma servisine ulaşılamıyor. İnternetinizi kontrol edip yeniden başlatın.",
  language: "Bu dil desteklenmiyor.",
  blocked: "Konuşma tanıma bu Chrome'da engellenmiş.",
  provider: "Konuşma tanımada bir sorun var. Yeniden başlatın.",
};
let settings: Settings = await loadSettings();
let session: CaptionSession | null = null,
  capture: Capture | null = null,
  message = "",
  follow = true,
  lastSound = 0;
const active = () => !!session && !["idle", "error"].includes(session.status);

async function start(tabStreamId?: string): Promise<void> {
  if (active() || $("consent").hidden === false) return;
  settings = await loadSettings();
  if (!settings.googleConsent) {
    waitingTab = tabStreamId;
    $("consent").hidden = false;
    $("agree").focus();
    return;
  }
  message = "";
  const lostSource = () => {
    message = settings.source === "tab" ? "Sekmenin sesi sona erdi." : "Mikrofon bağlantısı kesildi.";
    void stop();
  };
  try {
    if (tabStreamId) {
      capture?.stop();
      capture = await captureTab(tabStreamId, lostSource);
    } else if (settings.source === "tab" && !capture) {
      message = "Sekme sesi için o sekmede SignCaption simgesine tıklayıp başlatın.";
      render();
      return;
    } else capture ??= await captureMicrophone(lostSource);
  } catch (e) {
    if (tabStreamId) message = "Bu sekmenin sesi alınamadı. Simgeye yeniden tıklayın.";
    // The side panel cannot show Chrome's permission prompt reliably, so ask from a normal tab.
    else if ((e as Error).name === "NotAllowedError") {
      message = "Mikrofon izni gerekiyor.";
      void chrome.tabs.create({ url: "permission.html" });
    } else message = "Mikrofon bulunamadı.";
    render();
    return;
  }
  lastSound = Date.now();
  const previous = session?.state;
  session = new CaptionSession(new ChromeProvider(capture.track), settings.language, render);
  if (previous) session.state = { ...previous, interim: "", open: false };
  await session.start();
}
let waitingTab: string | undefined;
function release(): void {
  capture?.stop();
  capture = null;
  meter(0);
}
async function stop(): Promise<void> {
  const s = session,
    ended = s?.end(); // ask for the last words first, then let go of the microphone
  release();
  await ended;
  render();
}
async function togglePause(): Promise<void> {
  if (session?.status === "paused") {
    session.status = "idle";
    await start();
    return;
  }
  const ended = session?.end("paused");
  // A tab can only be captured again by clicking the icon on it, so keep that capture; nothing is sent while paused.
  if (settings.source === "mic") release();
  await ended;
}
function meter(level: number): void {
  if (level > 0.01) lastSound = Date.now();
  ($("meter").firstElementChild as HTMLElement).style.width = `${Math.min(100, level * 400)}%`;
}
setInterval(() => {
  if (capture) meter(capture.level());
}, 100);
// A user with hearing loss cannot hear that the wrong microphone is selected, so say it.
setInterval(() => {
  if (session?.status === "listening")
    $("status").textContent =
      Date.now() - lastSound > 8000 ? "● Dinliyor, ama ses algılanmıyor" : LABEL.listening;
}, 1000);

function render(): void {
  const st = session?.status ?? "idle",
    s = session?.state;
  if (st === "error" && capture) release();
  $("status").textContent = message || (session?.error ? ERROR[session.error.code]! : LABEL[st]);
  $("toggle").textContent = active() ? "Durdur" : "Başlat";
  $<HTMLButtonElement>("pause").disabled = !active();
  $("pause").textContent = st === "paused" ? "Sürdür" : "Duraklat";
  const box = $("lines"),
    lines = s?.lines ?? [];
  // Touch only what changed, so screen readers are not re-read the whole log.
  for (const p of [...box.children])
    if (!lines.some((l) => String(l.id) === (p as HTMLElement).dataset["id"])) p.remove();
  for (const l of lines.slice(-400)) {
    let p = box.querySelector<HTMLElement>(`[data-id="${l.id}"]`);
    if (!p) {
      p = document.createElement("p");
      p.dataset["id"] = String(l.id);
      if (l.kind === "gap") p.className = "gap";
      box.append(p);
    }
    const text = (l.speaker ? `${l.speaker}: ` : "") + l.text;
    if (p.textContent !== text) p.textContent = text; // textContent, never innerHTML: transcripts are untrusted
  }
  $("interim").textContent = s?.interim ?? "";
  if (follow) $("scroll").scrollTop = $("scroll").scrollHeight;
}
function applyLook(): void {
  const r = document.documentElement.style;
  r.setProperty("--fg", settings.textColor);
  r.setProperty("--bg", settings.backgroundColor);
  r.setProperty("--size", `${settings.fontSize}px`);
  $<HTMLInputElement>("fg").value = settings.textColor;
  $<HTMLInputElement>("bg").value = settings.backgroundColor;
  const c = contrast(settings.textColor, settings.backgroundColor);
  $("contrast").textContent = c < 4.5 ? `Bu renkler zor okunur (karşıtlık ${c.toFixed(1)}:1).` : "";
}
const change = async (patch: Partial<Settings>) => {
  settings = { ...settings, ...patch };
  applyLook();
  await saveSettings(patch);
};

$("toggle").onclick = () => void (active() ? stop() : start());
$("pause").onclick = () => void togglePause();
$("agree").onclick = async () => {
  $("consent").hidden = true;
  await saveSettings({ googleConsent: true });
  await start(waitingTab);
  waitingTab = undefined;
};
$("decline").onclick = () => {
  $("consent").hidden = true;
};
$("smaller").onclick = () => void change({ fontSize: Math.max(16, settings.fontSize - 4) });
$("larger").onclick = () => void change({ fontSize: Math.min(96, settings.fontSize + 4) });
$("fg").onchange = (e) => void change({ textColor: (e.target as HTMLInputElement).value });
$("bg").onchange = (e) => void change({ backgroundColor: (e.target as HTMLInputElement).value });
$("copy").onclick = () => void navigator.clipboard.writeText(session ? toText(session.state) : "");
$("save").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([session ? toText(session.state) : ""], { type: "text/plain;charset=utf-8" }),
  );
  a.download = `signcaption-${new Date().toISOString().slice(0, 16).replace(":", "-")}.txt`;
  a.click();
  URL.revokeObjectURL(a.href);
};
$("clear").onclick = () => session?.clear();
$("window").onclick = () =>
  void chrome.windows.create({ url: "panel.html", type: "popup", width: 900, height: 320 });
// Reading back must not be interrupted by new captions pulling the view down.
$("scroll").onscroll = () => {
  const e = $("scroll");
  follow = e.scrollHeight - e.scrollTop - e.clientHeight < 40;
  $("latest").hidden = follow;
};
$("latest").onclick = () => {
  follow = true;
  render();
};

chrome.runtime.onMessage.addListener((m: { type: string }, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return;
  if (m.type === "status") reply({ active: active(), label: $("status").textContent });
  if (m.type === "stop") {
    void stop().then(() => reply({ active: false, label: LABEL.idle }));
    return true;
  }
  return;
});
addEventListener("pagehide", () => release); // closing the captions always stops listening
applyLook();
render();
// The popup leaves a start request here. The panel may be opening now, or may already be open.
async function takeRequest(): Promise<void> {
  const r = (await chrome.storage.session.get("start"))["start"] as { tab?: string } | undefined;
  if (!r) return;
  await chrome.storage.session.remove("start");
  if (session?.status === "paused") session.status = "idle";
  if (!r.tab) release();
  await start(r.tab);
}
chrome.storage.session.onChanged.addListener((c) => {
  if (c["start"]?.newValue) void takeRequest();
});
await takeRequest();
