# Katkıda bulunma

Hata bildirimi, öneri ve kod katkısı açıktır. Sağır ve işitme engelli kullanıcıların deneyimleri özellikle değerlidir; kod yazmanız gerekmez.

## Hata bildirme

[Yeni bir Issue](../../issues/new/choose) açın. Issues herkese açıktır: gerçek konuşma metni, ses veya kişisel bilgi eklemeyin.

## Kod gönderme

1. Büyük bir değişiklikten önce Issue açıp konuşun.
2. `npm ci` ile kurun.
3. Göndermeden önce şunları çalıştırın: `npm run format`, `npm run typecheck`, `npm test`.
4. macOS kullanıyorsanız `npm run e2e` de çalıştırın. Bilgisayarın Türkçe sesini kullanır ve bu yapay sesi Google'a gönderir.

## İlkeler

- Ses, kullanıcı onay verip başlatmadan işlenmez.
- Okunabilirlik özellikleri her zaman herkese açık kalır.
- Kaçan kelime veya hata kullanıcıdan gizlenmez.
- Ölçülmemiş doğruluk veya erişilebilirlik iddiası yazılmaz.
- Yeni izin ve yeni bağımlılık ancak gerçekten gerekliyse eklenir.
