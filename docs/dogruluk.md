# Doğruluk ölçümü

> [!WARNING]
> Bu sayılar bir doğruluk vaadi değildir. Metinleri macOS'in “Yelda” sesi okudu. Gerçek insanlar daha hızlı, kısık, aksanlı ve üst üste konuşur. Sonuçları üst sınır sayın.

31 Aralık 2026, Chrome 159, macOS. Her satır yaklaşık 40 kelimelik tek bir denemedir.

| Koşul | Kelime hatası (WER) | Harf hatası (CER) |
| --- | --- | --- |
| Günlük konuşma, temiz | %2,5 | %1,1 |
| Günlük konuşma, hızlı | %2,5 | %1,1 |
| Günlük konuşma, 10 dB beyaz gürültü | %5,0 | %1,5 |
| Ders anlatımı, temiz | %7,3 | %0,9 |
| Ders anlatımı, 5 dB beyaz gürültü | %22,0 | %6,3 |

**Uzun oturum:** 6 dakikada kopma olmadı ve 144 cümlenin 142'si yazıldı.

## Nasıl ölçüldü?

- Uzantının ekranda gösterdiği metin, okunan metinle karşılaştırıldı.
- Büyük ve küçük harf Türkçe kurallarına göre eşitlendi (I→ı, İ→i), noktalama sayılmadı.
- “iki” yerine “2” yazılması hata sayıldı.

Tekrarlamak için `npm run accuracy` ve `npm run long` çalıştırın.

## Gözlem

Kelime hatası düşük olsa da anlam değişebilir. Gürültülü denemede “ineceğiz” yerine “ineceğim” yazıldı.

## Eksik olanlar

Gerçek konuşmacılar, bölgesel aksanlar, birden çok konuşmacı, gerçek ortam gürültüsü ve sağır ya da işitme engelli kullanıcılarla deneme.
