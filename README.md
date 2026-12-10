# Mesai Takip

Kişisel kullanım için geliştirilmiş, **%100 cihaz içi ve çevrimdışı (offline-first)** çalışan, minimalist iPhone PWA mesai ve maaş takip uygulaması.

## Öne Çıkan Özellikler

- **Netflix Tarzı Çoklu Profil + İsteğe Bağlı 4 Haneli PIN:** Tek dokunuşla profil seçimi, yeni profil oluşturma ve cihaz içi Web Crypto (`PBKDF2`) PIN koruması.
- **Adım Adım Kullanıcı Dostu Kurulum Sihirbazı:** Tek karmaşık form yerine her adımda tek sade soru ve canlı TL karşılığı gösteren 6 adımlı kurulum (saatlik ücret bilmeyenler için maaş/yevmiyeden hesaplama yardımcısıyla).
- **Uyarlanabilir Evrensel Ücret Formülü:** Normal saatlik ücret, günlük çalışma saati (`yevmiye = saatlik ücret × günlük saat`), haftalık çalışma günleri (5 gün, 6 gün, 7 gün veya özel gün seçimi) ve aylık gün kuralı (`her ay sabit 30 gün`, `gerçek gün sayısı 28–31` veya `sadece çalışma günleri`) her iş yerine göre özelleştirilebilir.
- **Hafta Sonu ve Resmi Tatil Katsayıları:** Cumartesi, Pazar ve Türkiye resmi tatilleri (sabit + 2025–2035 dini bayramlar) otomatik algılanır; istenen güne özel katsayı veya saatlik ücret girilebilir.
- **Özel Maaş Kesim Günü ve Geçmiş Aylar:** Ayın 1'i veya 1–28 arası herhangi bir kesim gününe (ör. 15'inden 15'ine) göre dönem hesaplanır; ücret artışları geçmiş ayların tutarlarını bozmaz.
- **%100 Cihaz İçi Gizlilik ve Yedekleme:** Hiçbir maaş/mesai verisi sunucuya gönderilmez; tüm kayıtlar tarayıcı/iPhone içindeki `IndexedDB` deposunda saklanır ve tek tıkla JSON olarak yedeklenip geri yüklenebilir.

---

## Yerel Geliştirme

```bash
npm install
npm run dev       # Geliştirme sunucusu
npm test          # Birim ve bileşen testleri
npm run typecheck # TypeScript tip kontrolü
npm run build     # Statik PWA üretim derlemesi (dist/)
npm run preview   # Derlenmiş üretim paketini yerel önizleme
```

---

## Tek Seferlik Ücretsiz Yayın (GitHub Pages) — Sonrasında `npm` Açmadan Kullanım

Uygulamanın bilgisayarınız kapalıyken ve internet yokken bile iPhone'da açılabilmesi için statik derlemeyi (veritabanı olmadan yalnızca arayüz dosyalarını) ücretsiz **GitHub Pages** üzerinden bir kez yayınlamanız yeterlidir:

1. Bu projeyi kendi GitHub hesabınızda yeni bir depoya (`git init`, `git add .`, `git commit`, `git push`) yükleyin.
2. GitHub depo sayfasında **Settings → Pages → Build and deployment → Source** seçeneğini **GitHub Actions** yapın.
3. Depoda hazır bulunan `.github/workflows/deploy-pages.yml` akışı uygulamayı otomatik derleyip `https://<kullanici-adiniz>.github.io/<depo-adiniz>/` adresinde yayınlar.
4. Bu aşamadan sonra bilgisayarınızda bir daha `npm` çalıştırmanız gerekmez; tüm veriler yalnızca kullanıcıların kendi cihazlarının içinde kalır.

---

## iPhone'a Uygulama Gibi Ekleme ("Ana Ekrana Ekle")

1. iPhone'da **Safari** ile uygulamanın HTTPS adresini bir kez açın.
2. Alt ortadaki **Paylaş (`↑`)** simgesine dokunun.
3. Aşağı kaydırıp **"Ana Ekrana Ekle"** seçeneğine dokunun ve **"Ekle"** diyerek onaylayın.
4. Uygulama kendi ikonuyla ana ekrana eklenir; artık Safari çubuğu olmadan tam ekran ve internet kapalıyken bile çalışır.

## Yedekleme ve Telefon Değişimi

Ayarlar (`⚙`) menüsündeki **Yedeği İndir** butonu ile tüm profilleri ve geçmiş kayıtları tarih damgalı `.json` dosyası olarak kaydedebilir, yeni bir telefona geçtiğinizde **Yedekten Geri Yükle** ile saniyeler içinde aktarabilirsiniz.
