# SchemaLoom

Tamamen tarayıcıda çalışan görsel bir veritabanı tasarım aracı. Tabloları ve
ilişkileri tuval üzerinde çizersiniz; SchemaLoom PostgreSQL, MySQL ve SQL Server
için çalıştırılmaya hazır SQL üretir.

Sunucu yok, hesap yok: şemanız kendi tarayıcınızda saklanır.

![SchemaLoom](docs/screenshot-light.png)

[English README](README.md)

## Özellikler (v0.1)

- **Görsel ER editörü:** tablo ekleme, sütun tanımlama (isim, tip, PK, NOT NULL,
  UNIQUE, otomatik artan, varsayılan değer), sürükle-bırak.
- **İlişkiler:** bir sütundan diğerine sürükleyerek 1-1, 1-N ve N-N ilişki;
  kaz ayağı (crow's foot) gösterimi.
- **Ara tablo:** N-N ilişkide ara tabloyu bileşik birincil anahtarı ve iki
  yabancı anahtarıyla otomatik oluşturma.
- **Üç veritabanı için SQL:** `CREATE TABLE`, foreign key ve index; renklendirme,
  kopyalama ve `.sql` indirme.
- Geri al / yinele, otomatik kayıt, açık ve koyu tema.

## Kurulum

Node.js 20 veya üstü gerekir.

```bash
git clone https://github.com/koraycigdem/schemaloom.git
cd schemaloom
npm install
npm run dev
```

Testler için `npm test`, derleme için `npm run build`.

## Mimari

Mimari kararların Türkçe anlatımı: [docs/MIMARI.md](docs/MIMARI.md).

## Yol haritası

- [x] Görsel editör ve üç dialect için SQL üretimi
- [ ] SQL'den diyagram (CREATE TABLE yapıştırma)
- [ ] JSON içe/dışa aktarma, PNG ve SVG
- [ ] Tasarım kontrolü: PK'sız tablo, index'siz FK, isimlendirme, normalizasyon ipuçları
- [ ] Doğal dilden şema (Claude API, kullanıcının kendi anahtarıyla)
- [ ] Örnek şemalar ve tablet düzeni

## Lisans

[MIT](LICENSE)
