<p align="center"><img src="docs/gorseller/banner.png" alt="SignCaption: canlı Türkçe altyazı" width="100%"></p>

<p align="center">
  <a href="../../actions/workflows/ci.yml"><img src="../../actions/workflows/ci.yml/badge.svg" alt="Test durumu"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/lisans-MIT-ffd84d" alt="Lisans: MIT"></a>
  <img src="https://img.shields.io/badge/Chrome-135%2B-4285f4" alt="Chrome 135 veya üstü">
</p>

<p align="center"><strong>Türkçe</strong> · <a href="README.en.md">English</a></p>

SignCaption, konuşmaları anında büyük ve okunaklı yazıya çeviren ücretsiz bir Chrome uzantısıdır. İşitme engelli kişiler düşünülerek tasarlandı. Hesap, API anahtarı ve süre sınırı yoktur.

https://github.com/user-attachments/assets/134f58c7-f26e-42b9-86bc-ab199d01dd02

<p align="center">Tanıtım videosu: 76 saniye, sessiz, her şey yazıyla anlatılıyor.</p>

<details>
<summary>Videonun yazılı anlatımı</summary>

1. Yanınızda birileri konuşuyor. Ne söylediklerini okumak ister misiniz?
2. SignCaption konuşmayı yazıya çevirir. Onlar konuşur, siz okursunuz.
3. Canlı gösterim: “Merhaba hoş geldiniz”, “Toplantı saat 3'te başlayacak”, “Sunumu ben yapacağım” cümleleri altyazı panelinde belirir. Bu, bilgisayar sesiyle yapılan gerçek bir denemedir.
4. Yazıyı büyütün, rengini siz seçin.
5. Yanınızdaki kişiyi, tarayıcıdaki toplantıyı ve videoyu yazar.
6. Simgeye tıklayın, “Altyazıyı başlat” düğmesine basın, okuyun. İlk kullanımda onay ve mikrofon izni istenir.
7. Ses, yazıya çevrilmek için Google'a gönderilir. Yazıda hata olabilir. Sağlık ve acil durumda yalnız buna güvenmeyin.
8. Ücretsizdir, hesap gerekmez. Bilgisayarda, Chrome ile çalışır.

</details>

**[Kurulum](#kurulum)** · **[Kullanım](#kullanım)** · **[Gizlilik](#gizlilik)** · **[Sınırlar](#sınırlar)** · **[Sorun giderme](#sorun-giderme)** · **[Geliştirme](#geliştirme)**

![Altyazı paneli dört Türkçe cümleyi gösteriyor](docs/gorseller/1-canli-altyazi.png)

## Özellikler

- **Mikrofondan altyazı:** yanınızdaki kişilerin söylediklerini yazar.
- **Sekmeden altyazı:** tarayıcıdaki toplantı veya videonun sesini yazar. Kulaklık takılıyken de çalışır.
- **Okunaklı görünüm:** yazı boyutunu, yazı ve zemin rengini siz seçersiniz. Renkler zor okunuyorsa uyarır.
- **Ayrı pencere:** altyazıyı taşınabilir, boyutu değişen bir pencerede okuyun.
- **Sessiz hata yok:** ses gelmiyorsa veya bağlantı koptuysa bunu ekranda yazar.
- **Kesintisiz oturum:** Chrome'un 5 dakikalık bağlantı sınırından önce oturumu kendiliğinden yeniler.
- **Metin sizde kalır:** kopyalayın, TXT olarak indirin veya silin.
- **Üç konuşma dili:** Türkçe, İngilizce ve Almanca. Arayüz Türkçedir.

| Yazıyı kendinize göre ayarlayın | Ses kaynağını seçin |
| --- | --- |
| ![Siyah zeminde büyük sarı altyazı](docs/gorseller/2-okunaklilik.png) | ![Dil ve ses kaynağı seçilen açılır pencere](docs/gorseller/3-ses-kaynagi.png) |

## Kurulum

Bilgisayarda Chrome 135 veya üstü gerekir. Uzantı Chrome Web Mağazası'nda değildir, elle kurulur.

1. [Releases](../../releases/latest) sayfasından `signcaption-….zip` dosyasını indirin.
2. ZIP'i kalıcı bir klasöre çıkarın. Bu klasörü silerseniz uzantı çalışmaz.
3. Chrome'da `chrome://extensions` adresini açın.
4. Sağ üstten **Geliştirici modu**nu açın.
5. **Paketlenmemiş öğe yükle**'ye basın ve çıkardığınız klasörü seçin.
6. Araç çubuğundaki yapboz simgesinden SignCaption'ı sabitleyin.

**Güncelleme:** Elle kurulan uzantılar kendiliğinden güncellenmez. Yeni sürümü indirin, aynı klasörün içine çıkarın ve `chrome://extensions` sayfasında yenile simgesine basın.

## Kullanım

1. SignCaption simgesine tıklayın. Klavyeden `Alt+Shift+C` ile de açılır.
2. Konuşulan dili ve ses kaynağını seçin.
3. **Altyazıyı başlat**'a basın. İlk kullanımda onay ve mikrofon izni istenir.

Sekme sesi için simgeye, sesi çalan sekmedeyken tıklayın. Chrome bu özellik ilk seçildiğinde geniş kapsamlı bir izin uyarısı gösterir. SignCaption sayfaların içeriğini okumaz, yalnızca sesi alır.

## Gizlilik

> [!IMPORTANT]
> Konuşmayı yazıya döken, Chrome'un kendi konuşma tanıma özelliğidir. **Chrome sesi Google'a gönderir.** Google'ın sesi nasıl işlediğini SignCaption denetleyemez.

- SignCaption'ın sunucusu, hesabı, reklamı ve izleme kodu yoktur.
- Ses kaydedilmez. Altyazı yalnızca açık panelin belleğinde durur.
- Ses, siz onay verip başlatmadan gönderilmez. Duraklatınca, durdurunca veya paneli kapatınca gönderim biter.
- Altyazı, yanınızdaki kişilerin sesini de işler. Onlara önceden haber verin.

Tam metin: [gizlilik politikası](GIZLILIK.md).

## Sınırlar

- Altyazılar hata içerebilir. **Sağlık, hukuk ve acil durumlarda tek başına güvenmeyin.**
- İnternet bağlantısı gerekir.
- Noktalama işareti ve konuşan kişinin adı yazılmaz.
- Zoom veya Teams gibi masaüstü uygulamalarının sesini doğrudan alamaz. Toplantıyı tarayıcıda açın.
- İşaret dilini tanımaz ve işaret diline çevirmez.
- Yalnızca Chrome'da denendi. Edge, Brave ve benzerlerinde çalışmayabilir.
- Google konuşma tanıma hizmetini değiştirirse veya sınırlarsa uzantı etkilenir.

### Doğruluk

İlk ölçümde metinleri bilgisayarın Türkçe sesi okudu. **Gerçek insan sesiyle henüz ölçülmedi** ve sonuçların daha kötü olması beklenir.

| Koşul | Kelime hatası |
| --- | --- |
| Günlük konuşma, temiz ses | %2,5 |
| Günlük konuşma, gürültülü (10 dB) | %5,0 |
| Ders anlatımı, temiz ses | %7,3 |
| Ders anlatımı, çok gürültülü (5 dB) | %22,0 |

Yöntem ve bütün sonuçlar: [docs/dogruluk.md](docs/dogruluk.md). Uzantı işitme engelli kullanıcılarla henüz denenmedi. Deneyimlerinizi [Issues](../../issues) sayfasında paylaşırsanız çok yardımcı olur.

## Sorun giderme

| Sorun | Çözüm |
| --- | --- |
| “Mikrofon izni gerekiyor” | Açılan sayfada **Mikrofona izin ver**'e basın. Daha önce reddettiyseniz adres çubuğundaki simgeden izni açın. |
| “Dinliyor, ama ses algılanmıyor” | Chrome'un ses ayarlarında doğru mikrofonun seçili olduğunu kontrol edin. |
| “Google'ın konuşma servisine ulaşılamıyor” | İnternetinizi, VPN'i ve güvenlik duvarını kontrol edin. |
| Sekme sesi başlamıyor | Simgeye o sekmedeyken tıklayın. Chrome'un kendi sayfalarında çalışmaz. |
| Uzantı kayboldu | Kurulum klasörünün yerinde olduğunu ve Geliştirici modunun açık kaldığını kontrol edin. |

## Geliştirme

Node.js 24 veya üstü gerekir.

```bash
npm ci
npm run build
```

`dist` klasörünü **Paketlenmemiş öğe yükle** ile açın.

| Komut | Ne yapar |
| --- | --- |
| `npm test` | Birim testleri |
| `npm run typecheck` | Tip denetimi |
| `npm run e2e` | Gerçek Chrome'da ana akış, yan panel, internetsiz durum ve sekme sesi |
| `npm run accuracy` | Kelime hatası ölçümü |
| `npm run long` | 6 dakikalık kesintisiz oturum |
| `npm run package` | Dağıtım ZIP'i |

`e2e`, `accuracy` ve `long` komutları macOS, Chrome ve internet ister. Nasıl çalıştığı: [docs/mimari.md](docs/mimari.md).

## Lisans

[MIT](LICENSE)
