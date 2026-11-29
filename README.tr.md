# Eulerstick

**Bir metreyi geçmek için rastgele uzunlukta kaç çubuk gerekir?** Çubukları uç uca diz, sıra bir metreyi geçince say, baştan başla. Uzunluklar 0 ile 1 m arasında eşit olasılıkla dağılıyorsa ortalama çubuk yarım metredir, ama ortalama sayı 2 değildir: e = 2,71828…

[English](README.md) | **Türkçe**

![Üç şerit aynı ölçek boyunca çubuk diziyor; her sıra bir metre çizgisini geçince duruyor, çizgiyi geçen çubuk turuncu çiziliyor ve her şeridin o ana kadarki ortalaması üstte yazıyor](docs/media/hero.gif)

**Canlı demo: [mehmetburaktaskaya.github.io/eulerstick](https://mehmetburaktaskaya.github.io/eulerstick/)**

## Neden yaptım

"0 ile 1 arasında rastgele sayıları toplam 1'i geçene kadar topla; ortalamada e tane gerekir" cümlesini birkaç kez görmüş ama hiç tam inanmamıştım. Aklım hep iki diyordu: ortalama sayı yarım, iki yarım bir eder.

Olanı kendi gözümle izlemek, sonra da "iki" akıl yürütmesinin tam olarak nerede bozulduğunu bulmak istedim. İki ayrı yerde bozulduğu ve ikisinin de bir adı olduğu ortaya çıktı. Cevabın, uzunlukların nasıl dağıldığına hiç beklemediğim bir biçimde bağlı olduğu da: her zaman tam yarım metre olan çubuktan üç tane gerekiyor, her zaman 51 cm olandan iki.

## İçinde ne var

- **Üç şerit, tek hedef.** Her şerit kendi çubuk sırasını aynı ölçek boyunca dizer. Varsayılan üçlü: 0 ile 1 m arasında tekdüze uzunluklar, ortalaması 0,5 m olan üstel uzunluklar ve tam 0,5 m'lik çubuklar. Üçünde de ortalama çubuk yarım metredir. Her şerit (0, L) üzerinde tekdüze, üstel, simetrik üçgen, seçilen olasılıkla iki sabit uzunluk ya da tek sabit uzunluk dağılımına çevrilebilir.
- **Her şeritte aynı şans.** Bir tur tek bir rastgele sayı dizisi çeker ve her şerit bu diziyi kendi dağılımıyla uzunluğa çevirir; şeritler yalnızca aynı sayılardan ne çıkardıklarıyla ayrışır.
- **Neden iki değil?** Sıraların gerçekte nerede bittiği ve çizgiyi geçen çubuğun ne kadar uzun olduğu; Wald özdeşliği ve uzunluk yanlı örnekleme (denetim paradoksu) kuramıyla karşılaştırmalı.
- **Ortalama acele etmez.** Her şerit için, logaritmik eksende tur sayısına karşı o ana kadarki ortalama, kesin değerin çevresinde iki standart hatalık huni içinde; altında da çubuk sayısının histogramı, çubukların üstünde kesin olasılıklarla.
- **e nereden geliyor.** İspatın resmi: iki çubuk, birim karede rastgele bir nokta köşegenin altındaysa bir metreye sığar (1/2); üç çubuk, küpte rastgele bir nokta köşedeki piramidin içindeyse (1/6); n çubuk 1/n! olasılıkla; bunların toplamı da e eder.
- **Hedefi oynat.** 0 ile 10 m arasındaki her hedef için kesin beklenen sayı, üstünde benzetim noktalarıyla: bir metreye kadar e^t, orada bir köşe, sonra 2t + 2/3 doğrusu.
- **e'yi hesaplamanın çok yavaş bir yolu.** Çubuk saymaktan başka iş yapmayan bir Web Worker; tahmin, standart hatası ve doğru basamak sayısıyla.

![Üç şeridin ortalamaları iki standart hatalık huniye giriyor, altta histogramlar doluyor](docs/media/settle.gif)

## Model

$X_1, X_2, \dots$ çubukları, ortalaması $\mu$ olan tek bir uzunluk dağılımından bağımsız çekilir ve $S_n = X_1 + \dots + X_n$ olur. $t$ hedefi için sayı, sıranın hedeften kesin olarak uzun olduğu ilk $n$'dir:

$$N = \min\{\, n : S_n > t \,\}$$

Tam hedefin üstüne düşen sıra hedefi geçmiş sayılmaz. Sürekli uzunluklarda bu hiç olmaz; sabit uzunluklarda cevabı bu belirler.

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

### Sıra nerede biter, çizgiyi hangi çubuk geçer

Wald özdeşliği biten sıranın ortalama uzunluğunu, dolayısıyla ortalama taşmayı verir:

$$E[S_N] = E[N]\,\mu, \qquad E[S_N] - t = \text{ortalama taşma}$$

$f$ yoğunluklu uzunluklar için çizgiyi geçen çubuğun ortalama uzunluğu

$$E[X_N] = \mu\, m(t) - \int_0^t r f(r)\, m(t-r)\, dr$$

olur; tekdüze çubuklar ve 1 m hedef için $2 - e/2 \approx 0{,}641$ m, üstel çubuklar için $\mu\,(2 - e^{-t/\mu})$. Uzun bir sırada uzunluk yanlı ortalamaya, $E[X^2]/\mu$'ye yaklaşır.

### Neleri dışarıda bırakıyor

- Çubuklar bağımsızdır, eni yoktur, kusursuzca uç uca durur; hiçbir şey hatayla ölçülmez.
- "Geçmek" için $10^{-9}$ m'lik bir pay vardır; böylece 0,1 m'lik on çubuk kayan noktalı aritmetikte de tam bir metre sayılır.
- Üçgen dağılım yalnızca simetriktir. Sabit ve iki uzunluklu çubuklar santimetre ızgarasındadır.
- Huni her tur sayısı için ayrı ayrı geçerli bir ifadedir (orada yaklaşık %95); yolun tamamı için birden değil.
- Üç şerit aynı rastgele sayıları paylaşır, yani birbirinden bağımsız değildir. Her biri tek başına kesindir.

## Bulduklarım

Bütün sayılar `npm run measure` çıktısıdır: aksi yazmıyorsa durum başına bir milyon tur, tohum 1958.

1. **Gerçekten e, öteki iki şerit de 3 diyor.** Tekdüze çubuklar: tur başına 2,7190 ± 0,0009 çubuk (kesin değer 2,7183). Aynı ortalamalı üstel çubuklar: 2,9975 ± 0,0014 (kesin değer 3). Tam 0,5 m'lik çubuklar: her seferinde 3, çünkü ikisi çizgiye ancak ulaşır. 0,49 m ile yine 3; 0,51 m ile 2.
2. **"İki" iki yerde çöküyor.** Tekdüze sıralar ortalamada 1 m'de değil 1,3591 m'de bitti (Wald: e/2 = 1,3591); çizginin üstünde duran çubuk ortalama 0,6407 m çıktı (kuram: 2 − e/2 = 0,6409), rastgele seçilen bir çubuk ise 0,5 m'dir. Üstel çubuklarda çizgiyi geçen çubuk ortalama 0,9323 m (kuram 0,9323), ortalamanın neredeyse iki katı.
3. **Yayılım tek başına cevapları sıralamıyor.** Ortalaması 0,5 m olan dört dağılım, 1 m hedef: üçgen 2,5866 (kesin 2,5870), tekdüze 2,7179 (2,7183), 0,1 m ile 0,9 m arasında yazı tura 2,9981 (2,9990), üstel 2,9996 (3). Hiç yayılmayan sabit 0,5 m'lik çubuk da 3 veriyor.
4. **Doğru neredeyse hemen devralıyor.** Tekdüze çubuklar için kesin sayı 2t + 2/3 doğrusunun 1 m'de 0,052, 2 m'de 0,0041 üstünde, 3 m'de 0,0001 altında; 10 m'de aradaki fark 2 × 10⁻¹⁰. 2 m'de benzetim: 4,6721 ± 0,0012; e² − e = 4,6708.
5. **e'yi hesaplamak için umutsuz bir yol.** Sayfanın varsayılan tohumuyla tekdüze şerit 10 turdan sonra 2,90, 100 turdan sonra 2,87, 1.000 turdan sonra 2,741, 10.000 turdan sonra 2,7274, bir milyon turdan sonra 2,7191 gösteriyor. Worker'ın 200 milyon turu 2,71834 veriyor: dört doğru basamak. Hata 0,875/√tur gibi küçülüyor; on basamak için yaklaşık 3 × 10¹⁸ tur gerekirdi.

![İspat paneli: birim karede ve birim küpte örneklenen noktalar ve 1/n! tablosu](docs/media/proof-dark.png)

![Açık temada bin turdan sonra sahne](docs/media/run-light.png)

![İlk üç metre için hedefe karşı beklenen sayı](docs/media/explorer-light.png)

## Kontroller

| Kontrol                          | Ne yapar                                                                   |
| -------------------------------- | -------------------------------------------------------------------------- |
| Play / Pause, One stick, One run | kendi kendine oynatır, tek çubuk dizer ya da tek turu bitirir              |
| 1,000 more runs                  | bir seferde bin tur ekler                                                  |
| − / +                            | hız; saniyede 2 çubuktan saniyede 10.000 tura                              |
| Restart, Seed, New seed          | sıfır turdan yeniden başlatır; aynı tohum hep aynı turları verir           |
| Şerit menüleri ve ayar sütunu    | her şeridin uzunluk dağılımı ve parametreleri; 0,1 ile 10 m arasında hedef |
| Try                              | altı hazır kurulum                                                         |
| Copy link                        | bütün kurulum adres satırındaki sorgu dizgisindedir                        |

| Tuş     | İşlev                |
| ------- | -------------------- |
| `Space` | oynat ya da duraklat |
| `.`     | bir çubuk diz        |
| `/`     | bir turu bitir       |
| `K`     | 1.000 tur daha       |
| `[` `]` | yavaşlat, hızlandır  |
| `R`     | yeniden başlat       |
| `N`     | yeni tohum           |
| `T`     | açık ya da koyu tema |
| `?`     | kısayol listesi      |

`prefers-reduced-motion` açıksa hiçbir şey kendiliğinden oynamaz: sayfa, bitmiş bin turluk bir kümenin üstünde duraklatılmış olarak açılır.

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
