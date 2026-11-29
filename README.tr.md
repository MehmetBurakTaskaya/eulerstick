# Eulerstick

**Bir metreyi geçmek için rastgele uzunlukta kaç çubuk gerekir?** Her biri 0 ile 1 m arasında rastgele uzunlukta çubukları, yığın bir metreyi geçene kadar üst üste diz; say; baştan başla. Ortalama sayı 2 değil, e = 2,71828… olur; aynı deneyi 10, 1.000 ve 100.000 kez yapan üç şerit de ortalamanın oraya ne kadar yavaş vardığını gösterir.

[English](README.md) | **Türkçe**

![Üç şerit santimetre ölçeğinin yanında çubukları üst üste diziyor; 10 koşuluk şerit önce duruyor, 1.000 ve 100.000 koşuluk şeritler hızlanıyor, alttaki grafikte ortalama e'ye oturuyor](docs/media/hero.gif)

**Canlı demo: [mehmetburaktaskaya.github.io/eulerstick](https://mehmetburaktaskaya.github.io/eulerstick/)**

## Neden yaptım

Bilinen bir matematiksel sonuç var: 0 ile 1 m arasında rastgele uzunlukta çubukları bir metreyi geçene kadar uç uca dizerseniz, gereken çubuk sayısının beklenen değeri e'dir. İspat ortalamanın nereye varacağını söyler, oraya nasıl vardığını değil. Bunu denemek için yaptım: ortalama 10 koşudan, bin koşudan, yüz bin koşudan sonra neye benziyor ve bir tohumdan ötekine ne kadar değişiyor, görmek istedim.

## İçinde ne var

- **Üç şerit, tek deney.** Her şerit çubukları dikey bir ölçeğin yanında üst üste dizer ve yığın hedefi geçince yenisine başlar. Şeritlerin tek farkı koşu sayısıdır: varsayılan 10, 1.000 ve 100.000; 10 ile 10 milyon arasında ayarlanabilir.
- **İç içe koşular.** k numaralı koşu her şeritte aynı koşudur; aynı tohumla her şeridin ilk 10 koşusu aynı 10 koşudur, uzun iki şeridin ilk 1.000 koşusu da aynı 1.000 koşudur. Üç ortalama, tek bir deneyin üç ayrı andaki hâlidir.
- **Hızlanan oynatma.** İlk on iki koşu çubuk çubuk dizilir; sonrasında koşular bütün hâlinde ve giderek hızlanarak geçer. Şerit, koşu sayısı dolunca durur ve son ortalamasını, e'den uzaklığını ve kaç basamağın tuttuğunu gösterir.
- **Şeritlerin altında tek grafik.** Logaritmik eksende o ana kadarki ortalamalar, kesin değerin çevresinde iki standart hatalık huni içinde; her şeridin durduğu yerde bir direk.
- **e nereden geliyor.** Okul geometrisiyle dört kısa adımda ve tek formülde akıl yürütme (olasılıklar neden 1, 1, 1/2, 1/6, 1/24 ve neden toplanıyorlar); 1/2 ile 1/6'nın ardındaki geometri, bir karede ve bir küpte örneklenen noktalarla; serinin her 1/n! terimini ve o ana kadarki toplamı, n'den fazla çubuk gerektiren koşuların ölçülen payının yanına koyan bir tablo.
- **Neden iki değil?** Yığınların gerçekte nerede bittiği ve çizgiyi geçen çubuğun ne kadar uzun olduğu; Wald özdeşliği ve uzunluk yanlı örnekleme (denetim paradoksu) kuramıyla karşılaştırmalı.
- **Ortalama acele etmez.** Yakınsama grafiği şerit şerit; altında da çubuk sayısının histogramı, çubukların üstünde kesin olasılıklarla.
- **Hedefi oynat.** 0 ile 10 m arasındaki her hedef için kesin beklenen sayı, üstünde benzetim noktalarıyla: bir metreye kadar e^t, orada bir köşe, sonra 2t + 2/3 doğrusu.
- **e'yi hesaplamanın çok yavaş bir yolu.** Çubuk saymaktan başka iş yapmayan bir Web Worker; tahmin, standart hatası ve doğru basamak sayısıyla; ayrıca tahminin e'nin çevresinde, her yüz kat koşuda on kat daralan bir bandın içinde gezindiğini gösteren bir grafikle.

![Şerit şerit grafikler: ortalamalar iki standart hatalık huniye giriyor, altta histogramlar doluyor](docs/media/settle.gif)

## Model

$X_1, X_2, \dots$ çubukları 0 ile 1 m arasından bağımsız ve eşit olasılıkla çekilir; $S_n = X_1 + \dots + X_n$ olur. $t$ hedefi için sayı, yığının hedeften yüksek olduğu ilk $n$'dir:

$$N = \min\{\, n : S_n > t \,\}$$

### Cevap neden e

Hedef 1 m olsun. Akıl yürütme okul geometrisinden fazlasını istemez.

1. **Çubukları tek tek, birer soruyla say.** Sırayla her çubuk için "bu çubuk dizilir mi?" diye sor. Birincisi her zaman dizilir. İkincisi de öyle, çünkü tek çubuk en fazla bir metredir ve metreyi geçmiş olamaz. Üçüncüsü ancak ilk ikisi birlikte hâlâ bir metrenin altındaysa dizilir, dördüncüsü ancak ilk üçü öyleyse, ve böyle sürer. Ortalama çubuk sayısı bu olasılıkların toplamıdır:

   $$E[N] = 1 + 1 + P(\text{ikisi sığar}) + P(\text{üçü sığar}) + \dots$$

2. **İki çubuk yarı yarıya sığar.** Birinci uzunluğu birim karenin bir kenarı, ikincisini öteki kenarı boyunca çiz; böylece her çubuk çifti karede bir nokta olur. İkisi bir metrenin altına, nokta köşegenin altındaysa sığar. Bu bölge bir üçgendir: taban çarpı yüksekliğin yarısı.

   $$P(\text{ikisi sığar}) = \tfrac{1}{2} \times 1 \times 1 = \tfrac{1}{2}$$

3. **Üç çubuk altıda bir sığar.** Üçüncü uzunlukla kare bir küpe dönüşür; üçü, nokta uzunlukların toplamının tam bir metre ettiği düzlemin kestiği köşedeyse sığar. Bu köşe bir piramittir; tabanı az önceki üçgen (alanı 1/2), yüksekliği 1'dir: taban çarpı yüksekliğin üçte biri.

   $$P(\text{üçü sığar}) = \tfrac{1}{3} \times \tfrac{1}{2} \times 1 = \tfrac{1}{6}$$

4. **Her yeni çubuk bir kez daha böler.** Dördüncü çubuk dördüncü bir boyut ister; çizilemez ama kural sürer: $n$ boyuttaki köşe, taban çarpı yüksekliğin $1/n$'idir. Yani dört çubuk $\tfrac14 \times \tfrac16 = \tfrac1{24}$, beş çubuk $\tfrac15 \times \tfrac1{24} = \tfrac1{120}$ olasılıkla sığar; $n$ çubuk için

   $$P(n \text{ çubuk sığar}) = \frac{1}{2 \times 3 \times 4 \times \dots \times n} = \frac{1}{n!}$$

Bunları toplamak e'nin serisini verir:

$$E[N] = 1 + 1 + \frac{1}{2!} + \frac{1}{3!} + \frac{1}{4!} + \dots = e = 2{,}71828\ldots$$

Kısmi toplamlar 1, 2, 2,5, 2,6667, 2,7083, 2,7167, 2,7181, 2,71825, 2,71828 diye gider. Sayfa bunları terim terim, koşuların verdiğiyle yan yana gösterir; bir milyon koşudan (`npm run measure`):

| $n$ | $n + 1$ numaralı çubuğun dizilme olasılığı, $1/n!$ | O ana kadarki toplam | $n + 1$ numaralı çubuğu dizen koşuların payı |
| --: | -------------------------------------------------: | -------------------: | -------------------------------------------: |
|   0 |                                                  1 |                    1 |                                      1,00000 |
|   1 |                                                  1 |                    2 |                                      1,00000 |
|   2 |                                            0,50000 |              2,50000 |                                      0,49926 |
|   3 |                                            0,16667 |              2,66667 |                                      0,16583 |
|   4 |                                            0,04167 |              2,70833 |                                      0,04119 |
|   5 |                                            0,00833 |              2,71667 |                                      0,00831 |
|   6 |                                            0,00139 |              2,71806 |                                      0,00139 |
|   7 |                                            0,00020 |              2,71825 |                                      0,00020 |
|   8 |                                            0,00002 |              2,71828 |                                      0,00002 |

Sayının kendi dağılımı $P(N = n) = (n-1)/n!$, varyansı $3e - e^2 \approx 0{,}766$'dır.

### Kaç koşudan sonra ne kadar yakın

$n$ koşunun ortalaması kesin değeri yaklaşık bir standart hata kadar ıskalar:

$$\mathrm{SE} = \frac{\sigma}{\sqrt{n}}, \qquad \sigma = \sqrt{3e - e^2} \approx 0{,}875$$

Bu, 10 koşu için 0,28, 1.000 koşu için 0,028, 100.000 koşu için 0,0028 eder: bir basamak daha için yüz kat koşu.

### Başka hedefler

$x \le 1$ hedefi için aynı akıl yürütme $P(N > n) = x^n/n!$ ve $E[N] = e^x$ verir. Daha uzun hedeflerde beklenen sayı $m(t) = E[N]$, $m(t) = 1 + \int_0^1 m(t-u)\,du$ yenileme denklemini sağlar (negatif argümanlarda $m = 0$); çözümü

$$m(t) = \sum_{k=0}^{\lfloor t \rfloor} \frac{(-1)^k (t-k)^k e^{\,t-k}}{k!}, \qquad m(2) = e^2 - e, \qquad m(t) \to 2t + \tfrac{2}{3}$$

İşaret değiştiren toplam on metre dolayından sonra basamaklarını sadeleşmeye kaptırır; sayının dağılımında bu çok daha erken olur. Bu yüzden `src/sim/theory.ts`, $S_n$'nin dağılım fonksiyonunu her metre için Bernstein biçiminde bir polinom olarak tutar ve bir sonrakini integral alarak bulur; bunda sadeleşme yoktur. Testler bunu 10 m'ye kadar kapalı formülle karşılaştırır.

### Yığın nerede biter, çizgiyi hangi çubuk geçer

Wald özdeşliği biten yığının ortalama yüksekliğini, dolayısıyla ortalama taşmayı verir:

$$E[S_N] = E[N] \cdot \tfrac{1}{2}, \qquad \text{1 m için: } \frac{e}{2} \approx 1{,}359 \text{ m}$$

Çizgiyi geçen çubuğun ortalama uzunluğu

$$E[X_N] = \frac{m(t)}{2} - \int_0^{\min(t,1)} r\, m(t-r)\, dr$$

olur; 1 m için $2 - e/2 \approx 0{,}641$ m eder ve yüksek bir yığında uzunluk yanlı ortalamaya, $E[X^2]/E[X] = 2/3$ m'ye yaklaşır.

### Neleri dışarıda bırakıyor

- Çubuklar bağımsızdır, eni yoktur, kusursuzca üst üste durur; hiçbir şey hatayla ölçülmez.
- Huni her koşu sayısı için ayrı ayrı geçerli bir ifadedir (orada yaklaşık %95); yolun tamamı için birden değil.
- Üç şerit aynı rastgele sayıları paylaşır, yani birbirinden bağımsız değildir. Her biri tek başına kesindir.
- İlk on iki koşudan sonra her kümenin yalnızca son yığını çizilir; yine de her koşu sayılır.

## Bulduklarım

Bütün sayılar `npm run measure` çıktısıdır; aksi yazmıyorsa durum başına bir milyon koşu, tohum 1958.

1. **Ortalama e'ye varıyor, ama yavaş.** Sayfanın varsayılan tohumu, tek deneyin yol boyunca okunan değerleri:

   |      Koşu | Ortalama |     Fark | Standart hata | Doğru basamak |
   | --------: | -------: | -------: | ------------: | ------------: |
   |        10 |  2,90000 | +0,18172 |       0,27673 |             1 |
   |     1.000 |  2,74100 | +0,02272 |       0,02767 |             2 |
   |   100.000 |  2,71905 | +0,00077 |       0,00277 |             3 |
   | 1.000.000 |  2,71911 | +0,00083 |       0,00088 |             3 |

   Son iki satır arasındaki on kat koşu hiçbir şey kazandırmadı: ortalama e'den azıcık uzaklaştı, yine de standart hatasının içinde kaldı.

2. **On koşu bir piyango.** 20.000 farklı tohumda 10 koşuluk şerit, e'nin 0,1 yakınına %27,2 oranında düştü; en uzağı 1,38 şaştı. Bu 10 koşuluk ortalamaların yayılımı 0,2770 çıktı (kuram: 0,875/√10 = 0,2767) ve %95,7'si iki standart hatanın içinde kaldı. 1.000 koşuluk şerit, 20.000 tohumun birkaçı dışında hepsinde e'nin 0,1 yakınındaydı (en uzağı 0,118), %28,4'ünde 0,01 yakınındaydı.
3. **Seri satır satır ortaya çıkıyor.** Bir milyon koşunun %49,93'ü ikiden fazla çubuk gerektirdi (1/2! = %50), %16,58'i üçten fazla (1/3! = %16,67), %4,12'si dörtten fazla (%4,17), %0,83'ü beşten fazla (%0,83). Bu kümenin ortalaması 2,7162 ± 0,0009 çıktı; e'nin iki standart hatadan biraz fazla altında, ki aşağı yukarı elli kümeden biri böyle yapar.
4. **"İki" iki yerde çöküyor.** Aynı kümede yığınlar ortalamada 1 m'de değil 1,3588 m'de bitti (Wald: e/2 = 1,3591); çizginin üstünde duran çubuk ortalama 0,6405 m çıktı (kuram: 2 − e/2 = 0,6409), rastgele seçilen bir çubuk ise 0,5 m'dir.
5. **Doğru neredeyse hemen devralıyor.** Kesin sayı 2t + 2/3 doğrusunun 1 m'de 0,052, 2 m'de 0,0041 üstünde, 3 m'de 0,0001 altında; 10 m'de aradaki fark 2 × 10⁻¹⁰. 2 m'de benzetim: 4,6721 ± 0,0012; e² − e = 4,6708.
6. **e'yi hesaplamak için umutsuz bir yol.** Worker'ın 200 milyon koşusu 2,71834 veriyor: dört doğru basamak. Hata 0,875/√koşu gibi küçülüyor; on basamak için yaklaşık 3 × 10¹⁸ koşu gerekirdi.

![Açık temada bitmiş varsayılan deney: 10 koşudan sonra 2,90, 1.000 koşudan sonra 2,741, 100.000 koşudan sonra 2,7191](docs/media/run-light.png)

![İspat paneli: üç adım, birim karede ve birim küpte örneklenen noktalar ve terim terim seri](docs/media/proof-dark.png)

![İlk üç metre için hedefe karşı beklenen sayı](docs/media/explorer-light.png)

## Kontroller

| Kontrol                          | Ne yapar                                                           |
| -------------------------------- | ------------------------------------------------------------------ |
| Play / Pause, One stick, One run | kendi kendine oynatır, tek çubuk dizer ya da tek koşuyu bitirir    |
| 1,000 more runs, Skip to the end | bin koşu ileri atlar ya da bütün şeritleri sonuna götürür          |
| − / +                            | oynatma hızı; normalin çeyreğinden dört katına                     |
| Restart, Seed, New seed          | sıfır koşudan yeniden başlatır; aynı tohum hep aynı koşuları verir |
| Ayar sütunu                      | her şeridin koşu sayısı; 0,1 ile 10 m arasında hedef               |
| Try                              | dört hazır kurulum                                                 |
| Copy link                        | bütün kurulum adres satırındaki sorgu dizgisindedir                |

| Tuş     | İşlev                                       |
| ------- | ------------------------------------------- |
| `Space` | oynat ya da duraklat (bitince baştan oynat) |
| `.`     | bir çubuk diz                               |
| `/`     | bir koşuyu bitir                            |
| `K`     | 1.000 koşu daha                             |
| `S`     | sona atla                                   |
| `[` `]` | yavaşlat, hızlandır                         |
| `R`     | yeniden başlat                              |
| `N`     | yeni tohum                                  |
| `T`     | açık ya da koyu tema                        |
| `?`     | kısayol listesi                             |

`prefers-reduced-motion` açıksa çubuklar canlandırılmaz: şeritler doğrudan sonuna kadar hesaplanır ve sayfa sonucu gösterir.

## Yerelde çalıştırma

```sh
npm install
npm run dev        # geliştirme sunucusu
npm test           # model kurama karşı
npm run lint
npm run build      # dist/ içinde üretim derlemesi
npm run measure    # yukarıdaki sayılar
npm run capture    # görselleri yeniden kaydeder (Chrome ve ffmpeg ister)
```

Model `src/sim` içindedir ve sayfaya erişemez (bir ESLint kuralı bunu korur); aynı kod sayfada, worker'da, testlerde ve `scripts/measure.ts` içinde çalışır.

## Yol haritası

- İsteğe bağlı bir ek olarak başka uzunluk dağılımları.
- Taşmanın yalnızca ortalaması değil, dağılımı.
- Aynı soru, toplamlar yerine çarpımlar için.

## Kaynaklar

- 18. William Lowell Putnam Matematik Yarışması (1958), A3 problemi: [0, 1] aralığından rastgele sayıların toplamının 1'i geçmesi için gereken sayının beklenen değerinin e olduğunu gösterin.
- ProofWiki, [Number of Random Fractional Reals whose Total Exceeds 1](https://www.proofwiki.org/wiki/Number_of_Random_Fractional_Reals_whose_Total_Exceeds_1) (sonucun ifadesi).
- K. G. Russell, "On the number of uniform random variables which must be added to exceed a given level", _Journal of Applied Probability_ 20 (1983), 172–177.
- B. Ćurgus ve R. I. Jewett, "An unexpected limit of expected values", _Expositiones Mathematicae_ 25 (2007), 1–20.
- J. Geneson, "Asymptotic bounds on renewal process stopping times", [arXiv:1605.00277](https://arxiv.org/abs/1605.00277) (2016); kapalı formülü ve 2t + 2/3 limitini aktarır.

## Lisans

MIT © 2026 Mehmet Burak Taşkaya
