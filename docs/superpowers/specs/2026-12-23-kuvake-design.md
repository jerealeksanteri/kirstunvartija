# Uusi kuvake: vahtiva arkku

Päivitetty 23.12.2026. Tila: hyväksytty 23.12.2026.

## Tarkoitus

Sininen linkkikuvake on ajalta, jolloin sovellus teki vain maksulinkkejä. Uusi kuvake kertoo, mitä nimi tarkoittaa: *kirstu*, joka vahtii itse itseään. Sen pitää olla kuva, jonka muistaa ja jonka tunnistaa myös pienenä.

## Kuva

- Arkku, jonka kansi on vinosti raollaan. Raosta kurkistaa kaksi silmää. Kullanväriset vanteet ja lukkolaatta, jossa on avaimenreikä.
- Pohjana pyöristetty neliö, oletuksena sovelluksen nykyinen sininen `#1d4ed8`.
- Oma piirros. Ei perustu Kitsaan eikä muun tuotteen tunnukseen.

## Missä kuvake on

| Paikka | Nyt | Uusi |
|---|---|---|
| Asennettu sovellus (macOS, Windows, Linux) | Linkki sinisellä | Arkku, aina sinisellä |
| Yläpalkin merkki | Linkki korostusvärillä | Arkku korostusvärillä |
| Selaimen välilehti (esikatselu) | Linkki korostusvärillä | Arkku korostusvärillä |

Pohja käyttää korostusvärin **vaalean teeman sävyä myös tummassa teemassa**. Tumman teeman vaaleat sävyt haalistaisivat arkun, ja näin merkki on sama molemmissa teemoissa. Nyt yläpalkin merkki vaihtaa sävyä teeman mukana.

## Toteutus

- **Yksi lähde:** `src-tauri/app-icon.svg` (sama tiedosto kuin nyt, uusi sisältö).
- **Asennettu sovellus:** `npx tauri icon` tekee tiedostot lähteestä. Kansioon `src-tauri/icons/` jäävät vain ne viisi, jotka `tauri.conf.json` luettelee: `32x32.png`, `128x128.png`, `128x128@2x.png`, `icon.icns` ja `icon.ico`. Muut 12 poistetaan. Windowsin `icon.ico` tehdään ilman macOS:n vaatimaa reunusta, jotta silmät erottuvat 16 pikselissä. Macin `icon.icns` tehdään ilman enintään 32 pikselin kuvia, koska macOS 26 kutistaisi ne harmaalle laatalle. Sama vika oli vanhassa kuvakkeessa.
- **Yläpalkki ja välilehti:** `applyAccent` lukee saman lähteen, vaihtaa pohjan värin, rajaa macOS:n vaatiman reunuksen pois ja antaa kuvan molemmille. Linkkikuvion kopio poistuu tiedostosta `src/ui/appearance.ts`.
- **Kuvakaappaukset:** yläpalkki näkyy kymmenessä kuvassa kahdestatoista. Ne otetaan uudelleen keksityillä tiedoilla. `taxman-mappays.png` ja `taxman-tulokset.png` jäävät ennalleen.
- **Wiki:** ohje siitä, miten kuvakkeet tehdään uudelleen lähteestä.

## Mikä ei muutu

- Sovelluksen tunniste, `productName`, `upgradeCode` ja tallennusavaimet.
- Käyttöliittymän värit ja korostusvärien valikoima.
- Maksulinkit-kortin linkkikuvio. Siinä se tarkoittaa maksulinkkiä.
- Versionumero. Julkaisu on oma päätöksensä.

## Vaihtoehdot

- **Aihe:** valittu vahtiva arkku. Muut: pöllö ja avaimenreikä, pystykorva ja avain, lohikäärme ja kolikko, ritari.
- **Arkun ilme:** valittu kurkistava. Muut: rauhallinen (silmät jäivät pieniksi 16 pikselissä) ja ankara (ilme puuroutui 16 pikselissä).
- **Väri:** valittu korostusväriä seuraava merkki. Toinen vaihtoehto oli aina sininen, jolloin merkki olisi sama kuin asennetun sovelluksen kuvake.
- **Yksi lähde:** toteuttajan valinta. Toinen tapa olisi piirtää arkku myös `index.html`:n kuviokokoelmaan, mutta silloin samaa kuvaa pitäisi ylläpitää kahdessa paikassa.

## Valmis, kun

- vanha linkkikuvake ei ole enää sovelluksen tunnuksena missään;
- testi varmistaa, että yläpalkin ja välilehden kuva tehdään lähteestä ja saa valitun värin, ja että `icons/`-kansiossa on vain käytetyt tiedostot;
- `npm run typecheck && npm test && npm run build` menevät läpi;
- kuvake on katsottu oikeassa työpöytäversiossa, joka on tehty erillisessä kopiossa omalla tunnisteella ja tyhjällä tietokansiolla;
- yläpalkki on katsottu vaaleassa ja tummassa teemassa sekä 390 pikselin leveydellä.
