# Dungeon Memories

## Klasörler
- `girdi/`: kullanıcının verdiği materyaller. Okunur; içine yazılmaz, dosyalar taşınmaz, silinmez.
- `çıktı/`: yalnız kullanıcıya teslim edilecek sonuçlar. Ara dosyalar girdiye de çıktıya da konmaz.
- `raf/`: kullanıcının UnderStick rafında görmek istediği dosyalar; yalnız kullanıcı isteyince buraya konur. Raftaki bir dosyaya kısa açıklama yazılabilir (rafta üstüne gelince görünür): `raf/.raf.json` › `aciklamalar` { "dosya.bat": "ne işe yarar, nasıl kullanılır" } (anahtar `raf/`'a göre yol). Yararlı olacaksa kullanıcıya önerebilirsin; onaysız yazma.

## UnderStick
- UnderStick: oturumun başında `../../bilgi/OKU.md` dosyasını oku (kısa: çalışma kuralları, kullanıcının kesin kuralları, arşiv). UnderStick'ten açılmadıysa bu satırı yok say.

## Oyun Tasarım Kuralları
- **Her Eşyanın Tercih Edilme Sebebi Olmalı:** Boş veya birbirinin klonu eşya tasarlanmaz. Her eşyanın net bir rolü, taktik avantajı veya bedeli olmalı (tutarlılık vs yüksek tavan riski, hasar türü: kesme/delme/ezme, menzil, ağırlık vb.).
- **Gerçekçilik ve Animasyon:** Abartılı/yapay enerji patlamaları veya normal vuruşlarda tüm ekranı kaplayan flaşlar yapılmaz; gerçekçi fiziksel hareketler tercih edilir. Her aksiyon ve olayın kendi **geliş (başlangıç) → sabit durum → bitiş (geri çekilme)** animasyonu ve buna uyumlu sesi olmalı; hiçbir efekt aniden belirip kaybolmaz.
- **Kata Göre Eşya Şişirmesi Yok:** Ekipman hasar ve savunma değerleri zindan katına göre otomatik artmaz. Güç farkı eşya türü, malzeme/kalite, bileme/sağlamlaştırma ve karakter statlarından gelir.
- **7 Kademeli Malzeme Zinciri (`-3` → `+3`):**
  `-3` **Bronz** · `-2` **Demir** · `-1` **Çelik** · `0` **Mitril** · `+1` **Ay Çeliği** · `+2` **Adamantium** · `+3` **Yeşimtaşı**. Bu zincir **silahlara** (`+1/+1` her kademe) ve **4 savaşçı metal zırh setine** (`+1/+1` set toplamı her kademe: Gövde → Kafa → Ayak) uygulanır. Yük (ağırlık) hasar/savunma formülünden bağımsızdır; her eşya kendi elle dengelenmiş Bronz taban statına ve sabit ağırlığına sahiptir. 2 Hafif Metal Set (**Örme Zincir** `9` yük · `4–6` Tavan, **Pullu Öncü** `7` yük · `5–5` Sabit) ve 2 Ağır Metal Set (**Şövalye Plaka** `15` yük · `5–10` Tavan, **Kale Muhafızı** `10` yük · `8–10` Dengeli) saf fiziksel savunma omurgasıdır. 5 Özgün Tema Seti (**Gezgin** `% Kaçınma`, **Yıldız** `+Zeka`, **Kızıl Cübbe** `% Elemental Direnç`, **Gece** `+Gizlilik`, **Gündüz** `% Büyü Koruması`) set bonusu zorunluluğu olmadan parça başına tek net rol sunar ve özgürce karıştırılabilir; **Takılar & Artifaktlar** build baharatıdır. Malzeme kalitesi hem eşyanın kabza/sap/metal renginden hem yuva arka planındaki hafif malzeme tonundan (yapay renkli kenarlık olmadan) hem de eşya kartındaki `Malzeme` satırından anlaşılır. Üst düzey ekipmanlar oyun içinde yalnızca belirli bir malzeme ve üzerinde doğabilir (ör. Şövalye Kılıcı & Pullu Öncü: Çelik+, Ay Hilali Kılıcı & Kale Muhafızı: Ay Çeliği+).
- **Silah Sınıfları & Çift El Kuralı (Bronz `-3` Dengeleme Rehberi):**
  Sınıf tavan rehberleri: Kılıç `8`, Mızrak `6`, Balta `12`, Topuz/Balyoz `10`, Bıçak `7` (Delme), Yumruk Silahı `9` (Ezme · `>= 8` yükte çift ele takılır), Ok/Yay `4`. Silahın karakter elindeki görsel boyutu ağırlığına göre ölçeklenir; **`>= 8` yük** olan yakın silahlar (**mızraklarda `>= 4` yük**) otomatik **Çift El** (göğüs önünde yatay tutuş, yumruk silahlarında iki ele takılır, silaha özel tüm-vücut ağır vuruş) olarak çalışır. Eşya kartı sadedir: yalnızca Hasar/Savunma, varsa Malzeme, Menzil (sadece sayı), Yük, stat bonusları ve varsa Pasifler gösterilir.
- **0 Hasar Mesaj Ayrımı:** Silahın ham hasar zarı 0 gelirse **ISKALADI!**; zırh hasarı 0'a düşürürse **ENGELLENDİ!**; kaçınma (Evade) ile 0 olursa **ISKALANDI!**; büyü/koruma tarafından 0 olursa **DURDURULDU!** yazılır.
