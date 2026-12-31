import { ChromeProvider } from "./asr/chrome.ts";
import { captureMicrophone, captureTab, type Capture } from "./audio.ts";
import { toText } from "./core/captions.ts";
import { CaptionSession, type Status } from "./core/session.ts";
import { contrast, loadSettings, saveSettings, type Settings, type StartRequest } from "./core/settings.ts";

// Looked up once: the captions may later move to another window, where getElementById would not find them.
const elements = new Map([...document.querySelectorAll<HTMLElement>("[id]")].map((e) => [e.id, e]));
const $ = <T extends HTMLElement>(id: string) => elements.get(id) as T;
/** Writes only real changes, so screen readers do not repeat the same words. */
const setText = (e: Element, text: string): void => {
  if (e.textContent !== text) e.textContent = text;
};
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
const VISIBLE_LINES = 1000; // older lines leave the screen but stay in the copy and the download
let settings: Settings = await loadSettings();
let session: CaptionSession | null = null,
  capture: Capture | null = null,
  message = "",
  follow = true,
  lastSound = 0,
  floating: Window | null = null;
const active = () => !!session && !["idle", "error"].includes(session.status);

let starting = false; // opening the sound takes a moment; a second start meanwhile would leave a microphone open
async function start(tabStreamId?: string): Promise<void> {
  if (starting || active() || $("consent").hidden === false) return;
  starting = true;
  try {
    await open(tabStreamId);
  } finally {
    starting = false;
  }
}
async function open(tabStreamId?: string): Promise<void> {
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
  starting = false; // from here the session itself knows that it is active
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
async function resume(): Promise<void> {
  if (session?.status !== "paused") return;
  session.status = "idle";
  await start();
}
async function togglePause(): Promise<void> {
  if (session?.status === "paused") return resume();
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
function showStatus(): void {
  const st = session?.status ?? "idle",
    silent = st === "listening" && Date.now() - lastSound > 8000;
  const text = silent
    ? "● Dinliyor, ama ses algılanmıyor"
    : message || (session?.error ? ERROR[session.error.code]! : LABEL[st]);
  setText($("status"), text);
  const copy = floating?.document.getElementById("floating-status");
  if (copy) setText(copy, text);
}
setInterval(showStatus, 1000);

function render(): void {
  const st = session?.status ?? "idle",
    s = session?.state;
  if (st === "error" && capture) release();
  showStatus();
  setText($("toggle"), active() ? "Durdur" : "Başlat");
  $<HTMLButtonElement>("pause").disabled = !active();
  setText($("pause"), st === "paused" ? "Sürdür" : "Duraklat");
  const empty = !s?.lines.length && !s?.interim;
  for (const id of ["copy", "save", "clear"]) $<HTMLButtonElement>(id).disabled = empty;
  const box = $("lines"),
    lines = (s?.lines ?? []).slice(-VISIBLE_LINES),
    wanted = new Set(lines.map((l) => String(l.id))),
    shown = new Map([...box.children].map((p) => [(p as HTMLElement).dataset["id"]!, p as HTMLElement]));
  // Touch only what changed, so screen readers are not re-read the whole log.
  for (const [id, p] of shown) if (!wanted.has(id)) p.remove();
  for (const l of lines) {
    let p = shown.get(String(l.id));
    if (!p) {
      p = document.createElement("p");
      p.dataset["id"] = String(l.id);
      if (l.kind === "gap") p.className = "gap";
      else p.lang = settings.language;
      box.append(p);
    }
    setText(p, (l.speaker ? `${l.speaker}: ` : "") + l.text); // textContent, never innerHTML: transcripts are untrusted
  }
  setText($("interim"), s?.interim ?? "");
  if (follow) $("scroll").scrollTop = $("scroll").scrollHeight;
}
function applyLook(): void {
  for (const d of [document, floating?.document]) {
    const r = d?.documentElement.style;
    r?.setProperty("--fg", settings.textColor);
    r?.setProperty("--bg", settings.backgroundColor);
    r?.setProperty("--size", `${settings.fontSize}px`);
  }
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
  waitingTab = undefined;
  $("consent").hidden = true;
};
$("smaller").onclick = () => void change({ fontSize: Math.max(16, settings.fontSize - 4) });
$("larger").onclick = () => void change({ fontSize: Math.min(96, settings.fontSize + 4) });
$("fg").onchange = (e) => void change({ textColor: (e.target as HTMLInputElement).value });
$("bg").onchange = (e) => void change({ backgroundColor: (e.target as HTMLInputElement).value });
const transcript = () => {
  if (!session) return "";
  const { state } = session;
  return [toText(state), state.interim.trim()].filter(Boolean).join("\n");
};
$("copy").onclick = async () => {
  const done = await navigator.clipboard.writeText(transcript()).then(
    () => "Kopyalandı",
    () => "Kopyalanamadı",
  );
  setText($("copy"), done);
  setTimeout(() => setText($("copy"), "Kopyala"), 2000);
};
$("save").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([transcript()], { type: "text/plain;charset=utf-8" }));
  a.download = `signcaption-${new Date().toISOString().slice(0, 16).replace(":", "-")}.txt`;
  a.click();
  URL.revokeObjectURL(a.href);
};
$("clear").onclick = () => session?.clear();
// A separate window that can be moved and resized. The panel keeps the sound; only the text moves there and back.
$("float").onclick = () => {
  if (floating) {
    floating.close();
    return;
  }
  const w = window.open("floating.html", "", "popup,width=900,height=320");
  if (!w) {
    setText($("float"), "Açılamadı");
    setTimeout(() => setText($("float"), "Ayrı pencere"), 2000);
    return;
  }
  w.addEventListener("load", () => {
    const footer = document.querySelector("footer")!;
    w.document.body.append($("scroll"), $("latest"));
    floating = w;
    $("moved").hidden = false;
    setText($("float"), "Panele al");
    w.addEventListener("pagehide", () => {
      floating = null;
      footer.before($("scroll"), $("latest"));
      $("moved").hidden = true;
      setText($("float"), "Ayrı pencere");
      render();
    });
    applyLook();
    render();
  });
};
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
  // Every browser window can have its own panel. Only the one that is captioning answers.
  if (!active()) return;
  if (m.type === "status") reply({ active: true, label: $("status").textContent });
  if (m.type === "stop") {
    void stop().then(() => reply({ active: false, label: LABEL.idle }));
    return true;
  }
  return;
});
addEventListener("pagehide", () => {
  void session?.end();
  release();
  floating?.close();
}); // closing the captions always stops listening
applyLook();
render();
// The popup leaves a start request here. The panel may be opening now, or may already be open.
const { id: windowId } = await chrome.windows.getCurrent();
async function takeRequest(): Promise<void> {
  const r = (await chrome.storage.session.get("start"))["start"] as StartRequest | undefined;
  if (!r || r.windowId !== windowId) return; // meant for the panel of another browser window
  await chrome.storage.session.remove("start");
  if (session?.status === "paused") session.status = "idle";
  if (!r.tab) release();
  await start(r.tab);
}
chrome.storage.session.onChanged.addListener((c) => {
  if (c["start"]?.newValue) void takeRequest();
});
// The language can be changed in the popup while captions are running.
chrome.storage.local.onChanged.addListener((c) => {
  const language = (c["settings"]?.newValue as Settings | undefined)?.language;
  if (!language || language === settings.language) return;
  settings = { ...settings, language };
  if (session?.status === "listening") void session.end("paused").then(resume);
});
await takeRequest();
