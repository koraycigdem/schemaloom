# SchemaLoom

Tamamen tarayıcıda çalışan görsel bir veritabanı tasarım aracı. Tabloları ve
ilişkileri tuval üzerinde çizersiniz; SchemaLoom PostgreSQL, MySQL ve SQL Server
için çalıştırılmaya hazır SQL üretir.

Sunucu yok, hesap yok: şemanız kendi tarayıcınızda saklanır.

**[Canlı demoyu aç](https://schemaloom.vercel.app)** | [English README](README.md) | [Mimari notları](docs/MIMARI.md)

![SchemaLoom demo](docs/demo.gif)

## Özellikler (v1.0)

- **Görsel ER editörü:** tablo ekleme, sütun tanımlama (isim, tip, PK, NOT NULL,
  UNIQUE, otomatik artan, varsayılan değer), sürükle-bırak.
- **İlişkiler:** bir sütundan diğerine sürükleyerek 1-1, 1-N ve N-N ilişki;
  kaz ayağı (crow's foot) gösterimi.
- **Ara tablo:** N-N ilişkide ara tabloyu bileşik birincil anahtarı ve iki
  yabancı anahtarıyla otomatik oluşturma.
- **Üç veritabanı için SQL:** `CREATE TABLE`, foreign key ve index; renklendirme,
  kopyalama ve `.sql` indirme.
- **SQL'den diyagram:** `CREATE TABLE` betiğini yapıştırın ya da `.sql` dosyası
  açın; diyagram otomatik yerleşimle çizilir. `pg_dump`, `mysqldump` ve SSMS
  çıktılarını foreign key ve index'leriyle okur, dialect'i kendisi tanır.
- **Proje dosyaları:** `.schemaloom.json` olarak kaydetme ve açma.
- **Görsel dışa aktarma:** PNG ve tasarım araçlarında düzenlenebilen gerçek SVG.
- **Tasarım kontrolü:** şema siz düzenledikçe incelenir. PK'sız tablo,
  index'siz foreign key, tip uyuşmazlığı, tutarsız isimlendirme ve
  normalizasyon ipuçları (1NF, 2NF, 3NF). Uyarıya tıklayınca ilgili tablo ve
  sütunlar vurgulanır, nedeni açıklanır, uygunsa tek tıkla düzeltilir.
- **Doğal dilden şema:** "kütüphane ödünç alma sistemi" yazın, Claude
  tabloları, anahtarları ve ilişkileri önersin; mevcut şemayı genişletmesini
  de isteyebilirsiniz. Kendi Claude API anahtarınızla çalışır; anahtar yalnızca
  tarayıcınızda saklanır. Anahtar yoksa özellik kapalıdır, gerisi aynen çalışır.
- **Otomatik düzen:** tek tıkla tabloları çizgiler en az kesişecek şekilde dizer.
- **Hazır örnekler:** kütüphane, e-ticaret ve okul; hepsi tasarım kontrolünden
  uyarısız geçer.
- **Tablette çalışır:** yan panel kapanır, dokunmatik ekranda bağlantı
  noktaları her zaman görünür.
- **Çeviriye dayanıklı:** tarayıcı sayfayı çevirdiğinde menüler çevrilir ama
  tablo ve sütun adları, tipler ve SQL kodu olduğu gibi kalır.
- Geri al / yinele (Ctrl+Z), kaydet (Ctrl+S), otomatik kayıt, açık ve koyu tema.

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
- [x] SQL'den diyagram (CREATE TABLE yapıştırma)
- [x] JSON içe/dışa aktarma, PNG ve SVG
- [x] Tasarım kontrolü: PK'sız tablo, index'siz FK, isimlendirme, normalizasyon ipuçları
- [x] Doğal dilden şema (Claude API, kullanıcının kendi anahtarıyla)
- [x] Örnek şemalar ve tablet düzeni

## Lisans

[MIT](LICENSE)
