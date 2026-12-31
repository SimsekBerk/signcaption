# Mimari

SignCaption'ın sunucusu yoktur. Her şey yan panelde çalışır, konuşmayı Chrome tanır.

```mermaid
flowchart LR
  P[Açılır pencere] -->|başlat| Y[Yan panel]
  M[Mikrofon] --> Y
  S[Sekme sesi] --> Y
  Y -->|ses kanalı| C[Chrome konuşma tanıma]
  C -->|ses| G[Google]
  G -->|metin| C
  C -->|taslak ve kesin metin| Y
```

| Dosya | Görevi |
| --- | --- |
| `src/popup.ts` | Dil ve kaynak seçimi, başlatma |
| `src/panel.ts` | Arayüz, onay, ayrı pencere, ses kaynağının sahibi |
| `src/audio.ts` | Mikrofon ve sekme sesi, ses düzeyi |
| `src/asr/chrome.ts` | Chrome konuşma tanımaya bağlanır |
| `src/asr/types.ts` | Konuşma motoru arayüzü |
| `src/core/session.ts` | Yeniden bağlanma ve durumlar |
| `src/core/captions.ts` | Satırlar ve eksik kelime işareti |

## Önemli kararlar

**Mikrofon panelde, açılır pencerede değil.** Açılır pencere odağı kaybedince kapanır ve altyazı kesilirdi. Paneli kapatmak dinlemeyi her zaman bitirir. Bu yüzden arka planda çalışan bir parça da yoktur.

**Ses kanalı her zaman açıkça verilir.** `SpeechRecognition.start()` kanal verilmeden çağrılırsa Chrome varsayılan mikrofonu kendisi açar ve kullanıcının seçimini yok sayar. Kanal desteği Chrome 135 ile geldiği için en düşük sürüm budur.

**Oturum 4 dakikadan sonra yenilenir.** Chrome yaklaşık 5. dakikada (ölçülen: 301. saniye) `network` hatasıyla oturumu kapatır. Uzantı daha önce, iki cümle arasında yeni oturum açar.

**Eksikler gizlenmez.** İşitme engelli bir kullanıcı bir şeyin kaçtığını duyamaz. Bağlantı koptuğunda metne görünür bir işaret eklenir.

**Ekran okuyucu yalnızca biten cümleleri okur.** Taslak metin saniyede birkaç kez değiştiği için ekran okuyuculardan gizlidir.

**Sekme izni isteğe bağlıdır.** `tabCapture`, Chrome'un geniş kapsamlı uyarısını gösterir. Yalnızca bu özellik seçilince istenir.

## Başka bir konuşma motoru eklemek

`src/asr/types.ts` içindeki `AsrProvider` arayüzünü uygulayın ve `src/panel.ts` içinde `ChromeProvider` yerine kullanın. Ağ adresi gerekiyorsa manifestteki güvenlik politikasına ekleyin. **API anahtarını uzantının içine koymayın**, herkes okuyabilir.
