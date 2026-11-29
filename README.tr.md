# Eulerstick

**Bir metreyi geçmek için rastgele uzunlukta kaç çubuk gerekir?** Çubukları üst üste diz, yığın bir metreyi geçince say, baştan başla. Uzunluklar 0 ile 1 m arasında eşit olasılıkla dağılıyorsa ortalama sayı 2 değil, e = 2,71828… olur; aynı deneyi 10, 1.000 ve 100.000 kez yapan üç şerit de ortalamanın oraya ne kadar yavaş vardığını gösterir.

[English](README.md) | **Türkçe**

![Üç şerit santimetre ölçeğinin yanında çubukları üst üste diziyor; 10 koşuluk şerit önce duruyor, 1.000 ve 100.000 koşuluk şeritler hızlanıyor, alttaki grafikte ortalama e'ye oturuyor](docs/media/hero.gif)

**Canlı demo: [mehmetburaktaskaya.github.io/eulerstick](https://mehmetburaktaskaya.github.io/eulerstick/)**

## Neden yaptım

Bilinen bir matematiksel sonuç var: 0 ile 1 m arasında rastgele uzunlukta çubukları bir metreyi geçene kadar uç uca dizerseniz, gereken çubuk sayısının beklenen değeri e'dir. İspat ortalamanın nereye varacağını söyler, oraya nasıl vardığını değil. Bunu denemek için yaptım: ortalama 10 koşudan, bin koşudan, yüz bin koşudan sonra neye benziyor ve bir tohumdan ötekine ne kadar değişiyor, görmek istedim.

## İçinde ne var

- **Üç şerit, tek deney.** Her şerit çubukları dikey bir ölçeğin yanında üst üste dizer ve yığın hedefi geçince yenisine başlar. Varsayılan durumda üçü de 0 ile 1 m arasında tekdüze uzunluk çeker; yalnızca koşu sayıları farklıdır: 10, 1.000 ve 100.000 (10 ile 10 milyon arasında ayarlanabilir).
- **İç içe koşular.** k numaralı koşu her şeritte aynı koşudur; aynı tohumla her şeridin ilk 10 koşusu aynı 10 koşudur, uzun iki şeridin ilk 1.000 koşusu da aynı 1.000 koşudur. Üç ortalama, tek bir deneyin üç ayrı andaki hâlidir.
- **Hızlanan oynatma.** İlk on iki koşu çubuk çubuk dizilir; sonrasında koşular bütün hâlinde ve giderek hızlanarak geçer. Şerit, koşu sayısı dolunca durur ve son ortalamasını, e'den uzaklığını ve kaç basamağın tuttuğunu gösterir.
- **Şeritlerin altında tek grafik.** Logaritmik eksende o ana kadarki ortalamalar, kesin değerin çevresinde iki standart hatalık huni içinde; her şeridin durduğu yerde bir direk.
- **Çubukları kesmenin başka yolları.** Her şerit (0, L) üzerinde tekdüze, üstel, simetrik üçgen, seçilen olasılıkla iki sabit uzunluk ya da tek sabit uzunluk dağılımına çevrilebilir; dağılımı farklı şeritler de aynı rastgele sayıları paylaşır. "Three ways to cut the sticks" hazır ayarı tekdüze, üstel ve yarım metrelik sabit çubukları yan yana koyar.
- **Neden iki değil?** Yığınların gerçekte nerede bittiği ve çizgiyi geçen çubuğun ne kadar uzun olduğu; Wald özdeşliği ve uzunluk yanlı örnekleme (denetim paradoksu) kuramıyla karşılaştırmalı.
- **Ortalama acele etmez.** Aynı grafik şerit şerit; altında da çubuk sayısının histogramı, çubukların üstünde kesin olasılıklarla.
- **e nereden geliyor.** İspatın resmi: iki çubuk, birim karede rastgele bir nokta köşegenin altındaysa bir metreye sığar (1/2); üç çubuk, küpte rastgele bir nokta köşedeki piramidin içindeyse (1/6); n çubuk 1/n! olasılıkla; bunların toplamı da e eder.
- **Hedefi oynat.** 0 ile 10 m arasındaki her hedef için kesin beklenen sayı, üstünde benzetim noktalarıyla: bir metreye kadar e^t, orada bir köşe, sonra 2t + 2/3 doğrusu.
- **e'yi hesaplamanın çok yavaş bir yolu.** Çubuk saymaktan başka iş yapmayan bir Web Worker; tahmin, standart hatası ve doğru basamak sayısıyla.

![Şerit şerit grafikler: ortalamalar iki standart hatalık huniye giriyor, altta histogramlar doluyor](docs/media/settle.gif)

## Model

$X_1, X_2, \dots$ çubukları, ortalaması $\mu$ olan tek bir uzunluk dağılımından bağımsız çekilir ve $S_n = X_1 + \dots + X_n$ olur. $t$ hedefi için sayı, yığının hedeften kesin olarak yüksek olduğu ilk $n$'dir:

$$N = \min\{\, n : S_n > t \,\}$$

Tam hedefe denk gelen yığın hedefi geçmiş sayılmaz. Sürekli uzunluklarda bu hiç olmaz; sabit uzunluklarda cevabı bu belirler.

### (0, 1) üzerinde tekdüze uzunluklar

$x \le 1$ hedefi için ilk $n$ çubuk, $n$ boyutlu birim küpün bir köşesinin hacmi kadar olasılıkla sığar; bir sayının ortalaması da kuyruk olasılıklarının toplamıdır:

$$P(N > n) = P(S_n \le x) = \frac{x^n}{n!}, \qquad E[N] = \sum_{n \ge 0} \frac{x^n}{n!} = e^x$$

$x = 1$ için $E[N] = e$ çıkar ve

$$P(N = n) = \frac{n-1}{n!}, \qquad \operatorname{Var}(N) = 3e - e^2 \approx 0{,}766$$

Daha uzun hedeflerde beklenen sayı $m(t) = E[N]$, $m(t) = 1 + \int_0^1 m(t-u)\,du$ yenileme denklemini sağlar (negatif argümanlarda $m = 0$); çözümü

$$m(t) = \sum_{k=0}^{\lfloor t \rfloor} \frac{(-1)^k (t-k)^k e^{\,t-k}}{k!}, \qquad m(2) = e^2 - e, \qquad m(t) \to 2t + \tfrac{2}{3}$$

Bu limit, bir ızgaraya yığılmamış her uzunluk dağılımı için geçerli olan $m(t) \to t/\mu + E[X^2]/(2\mu^2)$ sonucunun özel hâlidir.

İşaret değiştiren toplam on metre dolayından sonra basamaklarını sadeleşmeye kaptırır; sayının dağılımında bu çok daha erken olur. Bu yüzden `src/sim/theory.ts`, $S_n$'nin dağılım fonksiyonunu her birim aralık için Bernstein biçiminde bir polinom olarak tutar ve bir sonrakini integral alarak bulur; bunda sadeleşme yoktur. Testler bunu 10 m'ye kadar kapalı formülle karşılaştırır.

### Öteki dağılımlar

| Uzunluklar                       | Sayı                                                                                                           |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Üstel, ortalama $\mu$            | $N - 1$, ortalaması $t/\mu$ olan Poisson'dur; her hedef için $E[N] = 1 + t/\mu$                                |
| Sabit, $c$                       | her seferinde $N = \lfloor t/c \rfloor + 1$                                                                    |
| $(0, W)$ üzerinde simetrik üçgen | böyle bir çubuk $(0, W/2)$ üzerinde iki tekdüze çubuğun toplamıdır; $P(N > n)$, $2n$ çubuklu tekdüze kuyruktur |
| İki uzunluk                      | birinci uzunluktaki çubukların binom sayısı üzerinden sonlu bir toplam                                         |

### Kaç koşudan sonra ne kadar yakın

$n$ koşunun ortalaması kesin değeri yaklaşık bir standart hata kadar ıskalar:

$$\mathrm{SE} = \frac{\sigma}{\sqrt{n}}, \qquad \sigma = \sqrt{3e - e^2} \approx 0{,}875$$

Bu, 10 koşu için 0,28, 1.000 koşu için 0,028, 100.000 koşu için 0,0028 eder: bir basamak daha için yüz kat koşu.

### Yığın nerede biter, çizgiyi hangi çubuk geçer

Wald özdeşliği biten yığının ortalama yüksekliğini, dolayısıyla ortalama taşmayı verir:

$$E[S_N] = E[N]\,\mu, \qquad E[S_N] - t = \text{ortalama taşma}$$

$f$ yoğunluklu uzunluklar için çizgiyi geçen çubuğun ortalama uzunluğu

$$E[X_N] = \mu\, m(t) - \int_0^t r f(r)\, m(t-r)\, dr$$

olur; tekdüze çubuklar ve 1 m hedef için $2 - e/2 \approx 0{,}641$ m, üstel çubuklar için $\mu\,(2 - e^{-t/\mu})$. Yüksek bir yığında uzunluk yanlı ortalamaya, $E[X^2]/\mu$'ye yaklaşır.

### Neleri dışarıda bırakıyor

- Çubuklar bağımsızdır, eni yoktur, kusursuzca üst üste durur; hiçbir şey hatayla ölçülmez.
- "Geçmek" için $10^{-9}$ m'lik bir pay vardır; böylece 0,1 m'lik on çubuk kayan noktalı aritmetikte de tam bir metre sayılır.
- Üçgen dağılım yalnızca simetriktir. Sabit ve iki uzunluklu çubuklar santimetre ızgarasındadır.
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
3. **"İki" iki yerde çöküyor.** Tekdüze yığınlar ortalamada 1 m'de değil 1,3591 m'de bitti (Wald: e/2 = 1,3591); çizginin üstünde duran çubuk ortalama 0,6407 m çıktı (kuram: 2 − e/2 = 0,6409), rastgele seçilen bir çubuk ise 0,5 m'dir.
4. **Çubukların nasıl kesildiği önemli, yayılım tek başına cevapları sıralamıyor.** Ortalama 0,5 m ve 1 m hedefle: üçgen 2,5866 (kesin 2,5870), tekdüze 2,7179 (2,7183), 0,1 m ile 0,9 m arasında yazı tura 2,9981 (2,9990), üstel 2,9996 (3). Tam 0,5 m'lik çubuklardan her seferinde 3 gerekiyor, çünkü ikisi çizgiye ancak ulaşıyor; 0,49 m ile yine 3, 0,51 m ile 2.
5. **Doğru neredeyse hemen devralıyor.** Tekdüze çubuklar için kesin sayı 2t + 2/3 doğrusunun 1 m'de 0,052, 2 m'de 0,0041 üstünde, 3 m'de 0,0001 altında; 10 m'de aradaki fark 2 × 10⁻¹⁰. 2 m'de benzetim: 4,6721 ± 0,0012; e² − e = 4,6708.
6. **e'yi hesaplamak için umutsuz bir yol.** Worker'ın 200 milyon koşusu 2,71834 veriyor: dört doğru basamak. Hata 0,875/√koşu gibi küçülüyor; on basamak için yaklaşık 3 × 10¹⁸ koşu gerekirdi.

![Açık temada bitmiş varsayılan deney: 10 koşudan sonra 2,90, 1.000 koşudan sonra 2,741, 100.000 koşudan sonra 2,7191](docs/media/run-light.png)

![Çubukları kesmenin üç yolu: tekdüze, üstel ve yarım metrelik sabit çubuklar, her biri 1.000 koşu](docs/media/cuts-dark.png)

![İspat paneli: birim karede ve birim küpte örneklenen noktalar ve 1/n! tablosu](docs/media/proof-dark.png)

![İlk üç metre için hedefe karşı beklenen sayı](docs/media/explorer-light.png)

## Kontroller

| Kontrol                          | Ne yapar                                                                                |
| -------------------------------- | --------------------------------------------------------------------------------------- |
| Play / Pause, One stick, One run | kendi kendine oynatır, tek çubuk dizer ya da tek koşuyu bitirir                         |
| 1,000 more runs, Skip to the end | bin koşu ileri atlar ya da bütün şeritleri sonuna götürür                               |
| − / +                            | oynatma hızı; normalin çeyreğinden dört katına                                          |
| Restart, Seed, New seed          | sıfır koşudan yeniden başlatır; aynı tohum hep aynı koşuları verir                      |
| Şerit menüleri ve ayar sütunu    | her şeridin koşu sayısı, uzunluk dağılımı ve parametreleri; 0,1 ile 10 m arasında hedef |
| Try                              | sekiz hazır kurulum                                                                     |
| Copy link                        | bütün kurulum adres satırındaki sorgu dizgisindedir                                     |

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

- Simetrik olmayan üçgen dağılım ve elle çizilen bir uzunluk histogramı.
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
