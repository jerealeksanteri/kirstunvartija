# The Taxman: tapahtumamaksujen valvonta

Päivitetty 17.12.2026. Tila: hyväksytty 17.12.2026 tarkennuksin (ks. Hyväksynnän tarkennukset).

## Tarkoitus

Sähkökillan tapahtumiin ilmoittaudutaan MS Formsilla. Lipun maksaa noin 90 % ilmoittautuneista MobilePaylla (myyntipaikka "Tapahtumat") ja noin 10 % tilisiirtona OP:n tilille. Kummassakin kanavassa tapahtuma tunnistetaan Kitsaan vakioviitteestä.

Nyt ilmoittautuneille lähetetään eräpäivän jälkeen erillinen Forms-maksulomake, johon liitetään kuva kuitista, ja rahastonhoitaja vertaa kahta Exceliä käsin. Työ on hidasta, ja virheitä tulee helposti.

MobilePay Helperiin tulee kolmas työkalu, **The Taxman**. Rahastonhoitaja valitsee tapahtumat, joiden eräpäivä on mennyt, ja pudottaa työkaluun MobilePayn raportin, OP:n tiliotteen ja Formsin ilmoittautumisviennin. Työkalu täsmäyttää ilmoittautumiset maksuihin ja kertoo, ketkä ovat maksaneet ja keneltä maksu pitää periä. Erillistä maksulomaketta ei enää tarvita.

Lipunmyynnin ehdot, jotka määräävät logiikan:

- Jokainen ilmoittautunut on maksuvelvollinen. Ilmoittautuja hyväksyy, että lippu maksetaan joka tapauksessa.
- Palautuksia, peruutuksia ja varasijoja ei ole.
- Lipun saa myydä eteenpäin, joten maksaja voi olla joku, joka ei ole ilmoittautunut. Näitä ei arvata: työkalu listaa ne, ja rahastonhoitaja selvittää jokaisen.

Työkalua käyttää vain rahastonhoitaja.

## Tavoitteet

- Rahastonhoitaja näkee yhdellä ajolla jokaisesta valitusta tapahtumasta, ketkä ovat maksaneet, ketkä eivät ja mitkä maksut vaativat selvitystä.
- Vain varmat parit kohdistetaan automaattisesti. Kaikki muu esitetään ehdotuksena tai listana, ja rahastonhoitaja päättää.
- Maksamattomien sähköpostit ja muistutus- ja perintäviestit saa kopioitua suoraan sähköpostiin.
- Saadun summan voi verrata kirjanpidossa tapahtumaprojektin myyntiin.
- Sama syöte tuottaa aina saman tuloksen.

## Ei tavoitteena

- Kitsas-, Microsoft Graph-, MS Forms API- ja sähköpostiintegraatiot. Tiedostot tuodaan sisään ja listat kopioidaan ulos.
- Kide.app.
- Bookkeeper's Helperin laskennan tai tulosteiden muuttaminen.
- Automaattinen kohdistus muille kuin varmoille pareille, joissa on tapahtuman viite.
- Henkilökohtaisten viestien lähettäminen (joukkopostitus). Viestit kopioidaan käsin.

## Epäonnistumista, vaikka koodi toimisi

- Maksu kohdistuu automaattisesti väärälle ilmoittautujalle, ja maksamaton jää perimättä. Tämä on pahin virhe: väärä "maksettu" on hiljainen, väärä "maksamatta" huomataan.
- Joku saa perintäviestin, vaikka on maksanut, koska maksu ei osunut ilmoittautumiseen eikä se näkynyt tunnistamattomien listalla.
- Henkilötietoja jää tallennukseen muualle kuin käsin tehtyihin päätöksiin, tai ne päätyvät asetustiedostoon, joka annetaan seuraavalle rahastonhoitajalle.
- Bookkeeper's Helperin tuloste muuttuu tavunkin verran.
- Sama maksu lasketaan kahdesti, koska raportit tai ajot menevät päällekkäin.

## Rajoitteet

- Repon käytännöt (ks. wikin [Architecture](../../wiki/Architecture.md) ja [Development](../../wiki/Development.md)):
  - logiikka on puhtaina funktioina `src/domain/`-kansiossa (ei DOMia eikä kelloa, vaan "tänään" annetaan parametrina);
  - UI on `src/ui/`-kansiossa eikä laske mitään;
  - summat ovat kokonaislukusentteinä;
  - käyttäjälle näkyvät tekstit ovat suomeksi;
  - jokainen viesti selitetään käyttöohjeessa ja lisätään `MESSAGES`-listaan.
- Julkinen repo: testiaineisto on keksittyä. Nimet ovat esimerkiksi "Testi Asiakas" tai "Matti Meikäläinen", myyntipaikat 12345, 23456 ja 34567, ja sähköpostit ovat muotoa `@example.com`.
- Tiedostojen sisältö on vain muistissa. Mitään ei lähetetä verkkoon.
- Toimii sekä työpöytäsovelluksessa (Tauri) että selaimessa.
- Uusi riippuvuus kiinnitetään tarkkaan versioon (kuten `marked`).

## Toteutustapa

Harkitut vaihtoehdot:

- **A. Valittu: uusi työkalu omalle sivulleen ja oma domain-kansio `src/domain/taxman/`.** Tiedostot luetaan Bookkeeper's Helperin `readCsv`-, `detectKind`-, `parseStatement`- ja `parseReport`-funktioilla. Lisäkentät luetaan samasta `CsvTable`-taulusta riveittäin. Bookkeeper's Helperin koodiin ei kosketa, joten sen tulosteet eivät voi muuttua.
- B. Laajennetaan Bookkeeper's Helperin malleja (`ReportRow` ja `StatementRow`) uusilla kentillä. Hylätty: asiakkaan nimi päätyisi Bookkeeper's Helperin malliin, mikä on vastoin sen tietosuojaperiaatetta, ja uudet sarakkeet pitäisi lisätä `mpColumns`-asetuksiin. `detectKind` vaatii kaikki ne sarakkeet, joten raportti ilman `PSP-viite`-saraketta muuttuisi Bookkeeper's Helperissä tuntemattomaksi tiedostoksi.
- C. Erillinen sovellus tai taulukkolaskentamalli. Hylätty samoista syistä kuin aiemmassa specissä: tallennetut linkit ovat jo tässä sovelluksessa, ja malli ei kerro, mitä se teki.

XLSX-lukijan vaihtoehdot on käsitelty kohdassa [Ratkaistut kysymykset](#ratkaistut-kysymykset).

## 1. Muutokset Link Generatoriin

### Tallennetun linkin uudet kentät

`SavedLink` (`services/storage.ts`) saa kolme uutta kenttää:

| Kenttä | Tyyppi | Merkitys | Oletus uudelle linkille |
|---|---|---|---|
| `id` | `string` | Pysyvä tunniste (`newId()`) | uusi |
| `start` | ISO-päivä | Maksuohjeen aloituspäivä: tästä alkaen maksuja voi tulla | tallennuspäivä |
| `status` | `'unchecked' \| 'checked'` | Onko tapahtuma tarkistettu The Taxmanissa | `'unchecked'` |

- **Aloituspäivä ei voi olla eräpäivän jälkeen.** Tehtävänannossa lukee "aikaisintaan eräpäivänä", mutta se tarkoittaa käytännössä "viimeistään eräpäivänä": aloitus ≤ eräpäivä. *(Rakentajan tulkinta.)* Jos eräpäivää ei ole, aloitusta ei rajoiteta.
- Aloituspäivä on tallennetun linkin tieto. Se ei kuulu maksulinkkiin, maksuohjeeseen eikä `Payment`-malliin. Lomakkeessa on kenttä **Maksuohjeen aloituspäivä**, joka on oletuksena tyhjä. Tyhjä tarkoittaa tallennuspäivää, joka annetaan funktiolle parametrina, koska domainissa ei ole kelloa. Virhe: `Aloituspäivä ei voi olla eräpäivän jälkeen.`
- **Pysyvä `id`.** Tapahtuma on vakioviite (ks. alla), joten The Taxmanin päätökset ja kenttämäppäykset tallennetaan viitteen alle. `id`:tä tarvitaan, jotta tila vaihdetaan oikeisiin linkkeihin, ja jotta saman linkin tallentaminen uudelleen ei hävitä linkin tilaa. *(Rakentajan päätös: tehtävänannossa `id` mainittiin päätösten avaimeksi, mutta koska tapahtuma koostuu useista linkeistä, viite on luontevampi avain. `id` lisätään silti.)*
- **Saman linkin tallentaminen uudelleen** (`isSameLink` ennallaan) säilyttää vanhan linkin `id`:n ja `status`-tilan, ja `start` päivittyy lomakkeelta. Muut tallennukset saavat uuden `id`:n ja tilan `'unchecked'`.
- **Migraatio** `normalise()`-funktiossa vanhoille linkeille:
  - `id`: uusi `newId()`, ja lista tallennetaan heti latauksen jälkeen, jotta `id` pysyy samana;
  - `start`: `savedAt` ISO-päivänä, jos se on olemassa (> 0) eikä ole eräpäivän jälkeen, muuten eräpäivä ja ilman eräpäivää tyhjä;
  - `status`: `'unchecked'`.

  Migraatio on puhdas funktio, jolle "uusi id" annetaan parametrina, jotta sitä voi testata.
- **Tallennettujen lista** saa sarakkeet *Aloitus* ja *Tila*. Tila näytetään vain luettavana merkkinä: "Tarkistettu" (ok-väri) tai ei mitään. Tila vaihdetaan vain The Taxmanissa.

### Tapahtuma = vakioviite

The Taxman ryhmittelee tallennetut linkit viitteen mukaan (`groupEvents(links, today)` tiedostossa `domain/taxman/events.ts`):

| Tapahtuman tieto | Lähde |
|---|---|
| avain | viite |
| nimi | yleisin `event` (tasatilanteessa uusimman linkin) |
| hinnat | linkkien `amount`-arvot sentteinä, eri arvot nousevassa järjestyksessä |
| aloitus | aikaisin `start` |
| eräpäivä | myöhäisin `due` |
| myyntipaikat | linkkien `phone`-arvot |
| tila | `checked` vain, jos kaikki viitteen linkit ovat `checked` |
| varoitukset | `Saman viitteen linkeillä on eri tapahtumanimiä: …` ja `Saman viitteen linkeillä on eri eräpäiviä – käytetään myöhäisintä.` |

- Linkit ilman viitettä näytetään harmaina, ja syy kerrotaan: `Ei vakioviitettä – ei voi tarkistaa.`
- Linkki, jolla on viite mutta ei eräpäivää, näytetään valintakelvottomana: `Ei eräpäivää – lisää eräpäivä Link Generatorissa.`
- Kun tapahtuma merkitään tarkistetuksi, kaikkien sen viitteen linkkien tilaksi tulee `checked`. Kun se avataan uudelleen, kaikkien tilaksi tulee `unchecked`.

## 2. Näkymä

- Reitti on `#/perinta`, ja `<main id="taxman-view">`. Alkuvalikkoon tulee kortti "The Taxman" kuvauksella "Tarkista, ketkä ilmoittautuneista ovat maksaneet, ja kopioi muistutukset." Yläpalkissa näkyy työkalun nimi.
- Tiedostot ja tulokset unohdetaan, kun reitti vaihtuu (paitsi käyttöohjeeseen), samalla tavalla kuin Bookkeeper's Helperissä. Tallennetut päätökset säilyvät (ks. kohta 6).

Näkymä etenee ylhäältä alas viidessä vaiheessa:

```
The Taxman
──────────────────────────────────────────────
1  Valitse tapahtumat
   Tarkistamattomat
   [x] Pikkujoulut (viite 1834) · 15,00 € / 20,00 € · 1.11.–30.11.2026
   [ ] Sitsit (viite 1847) · 12,00 € · eräpäivä 20.12.2026 – ei vielä mennyt
   ░░ Kevätretki · Ei vakioviitettä – ei voi tarkistaa.
   Tarkistetut (2)                                         [näytä]
2  Lataa tiedostot ajalta 1.11.–17.12.2026
   • OP: tilin tapahtumat CSV:nä tältä aikaväliltä (valinnainen)
   • MobilePay: myyntipaikan Tapahtumat (12345) raportti samalta ajalta,
     valitse latauksessa Henkilökohtaiset tiedot
   Tämän päivän maksut voivat puuttua vielä – aja uudelleen huomenna, jos odotat niitä.
3  Pudota tiedostot  [OP- ja MobilePay-tiedostot]
   Pikkujoulut: Ilmoittautumiset  [Pudota Formsin vienti (.xlsx tai .csv)]
4  Kenttien mäppäys (per tapahtuma, ks. kohta 3)
5  Tulokset (per tapahtuma, ks. kohta 5)
```

### Lista ja valinta

- Tapahtumat näytetään kahdessa ryhmässä, **Tarkistamattomat** ja **Tarkistetut**. Ryhmän sisällä järjestys on eräpäivän mukaan, vanhin ensin. Tarkistetut ovat oletuksena suljettuna, ja niissä on painike **Avaa uudelleen**.
- Valittavissa ovat vain tarkistamattomat tapahtumat, joiden eräpäivä on ennen tätä päivää. Valita voi useita yhtä aikaa. Muiden kohdalla lukee syy, esimerkiksi `Eräpäivä ei ole vielä mennyt.`

### Latausohje

- **Aikaväli:** alku on valittujen tapahtumien aikaisin aloituspäivä, ja loppu on tämä päivä (ks. Ratkaistut kysymykset, kohta 6).
- **MobilePay:** ohjeessa luetellaan tapahtumamyynnin myyntipaikka asetuksista ja lisäksi valittujen tapahtumien linkkien myyntipaikat, jos ne eroavat siitä. Raportti ladataan valinnalla **Henkilökohtaiset tiedot**.
- **OP:** tilin tapahtumat CSV:nä samalta aikaväliltä. Ohjeessa mainitaan, että OP:n tiliote on valinnainen.
- **Tapahtumamyynnin myyntipaikka** on asetus, joka valitaan olemassa olevista myyntipaikoista (ks. kohta 7). *(Rakentajan päätös: lisäksi otetaan mukaan valittujen tapahtumien linkkien myyntipaikat, jotta myös muulla numerolla tehdyn linkin viitteelliset maksut löytyvät. Viitteettömiä maksuja verrataan vain tapahtumamyynnin myyntipaikalta, ks. kohta 4.)*

### Syötteet

- **Yhteinen pudotusalue** on OP:n ja MobilePayn tiedostoille. Tiedoston tyyppi tunnistetaan Bookkeeper's Helperin `detectKind`-funktiolla.
  - Toisin kuin Bookkeeper's Helperissä, OP:n tiliotteita saa olla useita, koska aikavälit voivat mennä päällekkäin. Rivit poistetaan päällekkäisinä arkistointitunnuksen perusteella.
  - Myös MobilePayn raportteja saa olla useita, ja ne poistetaan päällekkäisinä PSP-viitteen perusteella. *(Rakentajan päätös.)*
- **Jokaisella valitulla tapahtumalla on oma ilmoittautumisten pudotuskohta** (`.xlsx` tai `.csv`), jotta tiedostoa ei tarvitse arvata oikealle tapahtumalle.
- Tiedostolistassa näkyy jokaisesta tiedostosta tyyppi, rivimäärä ja kirjauspäivien aikaväli samaan tapaan kuin Bookkeeper's Helperissä.
  - Jos tiedoston rivit alkavat yli 7 päivää aikavälin alun jälkeen tai loppuvat yli 7 päivää ennen tätä päivää, näytetään pehmeä huomautus: `Tiedoston rivit kattavat vain ajan … – tarkista, että latasit koko aikavälin.` *(Rakentajan päätös: hiljaisina viikkoina rivejä ei ole, joten tämä ei voi olla virhe.)*
- **Ilman OP:n tiliotetta** ajo tehdään pelkillä MobilePay-maksuilla, ja tulosten yläpuolella on huomautus `Tilisiirtoja ei tarkistettu, koska OP:n tiliotetta ei ole lisätty. Tilisiirrolla maksaneet näkyvät maksamattomina.` Lisäksi maksamattomien BCC-kopiointi kysyy vahvistuksen, ennen kuin se kopioi listan.
- **Ilman MobilePayn raporttia** huomautus on `MobilePay-maksuja ei tarkistettu, koska MobilePayn raporttia ei ole lisätty.` Ilman yhtään maksutiedostoa tuloksia ei lasketa: `Lisää MobilePayn raportti tai OP:n tiliote.`

### Tiedostojen jäsennys

`domain/taxman/payments.ts` muodostaa yhteisen maksumallin:

```ts
interface Payment {
  id: string;               // 'op:<Arkistointitunnus>' tai 'mp:sale:<PSP-viite>' / 'mp:refund:<PSP-viite>'
  channel: 'mobilepay' | 'transfer';
  date: string;             // ISO; MP: Kirjauspäivä, OP: Kirjauspäivä
  amountCents: number;      // maksu positiivinen, hyvitys negatiivinen
  kind: 'payment' | 'refund';
  payerName: string;        // MP: Asiakkaan nimi, OP: Saaja/Maksaja
  texts: string[];          // MP: [Viesti], OP: [Viite, Viesti]
  salesPoint: string | null;// vain MP
}
```

- Tiedosto luetaan ensin Bookkeeper's Helperin `parseStatement`- tai `parseReport`-funktiolla. Ne tarkistavat sarakkeet, päivät ja summat ja antavat samat virheilmoitukset kuin Bookkeeper's Helperissä. Molemmat tuottavat täsmälleen yhden rivin jokaista `table.records`-tietuetta kohden ja samassa järjestyksessä, joten The Taxman lukee lisäkentät samasta tietueesta indeksin perusteella. Tästä lisätään testi, joka varmistaa vastaavuuden.
- **OP:lta luetaan lisäksi** `Saaja/Maksaja`, `Viesti` ja `Arkistointitunnus` (sarakenimet ovat jo `opColumns`-asetuksissa). Mukaan otetaan vain saapuvat maksut (`amountCents > 0`), joiden `kind` on `'other'`. MobilePay-tilitykset ja niitä muistuttavat rivit ohitetaan olemassa olevilla tunnistussäännöillä.
- **MobilePayn raportilta luetaan lisäksi** `Asiakkaan nimi` ja `PSP-viite`. Niiden sarakenimet ovat The Taxmanin asetuksissa eivätkä `mpColumns`-asetuksissa (ks. vaihtoehto B). Jos jompikumpi puuttuu, tiedostoa ei käytetä: `Raportista puuttuu sarake <nimi>, jota The Taxman tarvitsee. Lataa raportti uudelleen ja valitse latauksessa Henkilökohtaiset tiedot.`
- **Bookkeeper's Helper ei muutu.** `ReportRow` ei saa nimikenttää, eikä mikään Bookkeeper's Helperin tiedosto muutu.
- **Tiliotteen tai raportin virhe** estää vain kyseisen tiedoston käytön samaan tapaan kuin Bookkeeper's Helperissä.

### XLSX ja ilmoittautumisten luku

`domain/taxman/xlsx.ts` on oma pieni lukija [fflate](https://github.com/101arrowz/fflate)-kirjaston `unzipSync`-funktion päälle (ks. Ratkaistut kysymykset, kohta 3).

- Lukija lukee työkirjan ensimmäisen taulukon `xl/workbook.xml`-, `xl/_rels/workbook.xml.rels`-, `xl/sharedStrings.xml`- ja `xl/worksheets/sheetN.xml`-tiedostoista.
- Solutyypeistä tuetaan jaettu merkkijono (`t="s"`), upotettu merkkijono (`inlineStr`), kaavan tulos (`str`), totuusarvo (`b`) ja luku. Lisäksi tuetaan rich text -ajot (`<r><t>`, foneettinen `<rPh>` ohitetaan), XML-entiteetit (myös numeeriset) ja tyhjät solut sarakeviitteen (`r="C5"`) mukaan.
- XML jäsennetään pienellä omalla skannerilla, koska `DOMParser` ei ole käytettävissä Node-testiympäristössä ja domainissa ei käytetä DOMia.
- Päivämääriä ei muunneta. Formsin aikasarakkeet (aloitus- ja valmistumisaika) näkyvät lukuina, ja ne ohitetaan oletuksena. *(Rakentajan päätös: niitä ei tarvita täsmäytyksessä.)*
- Tulos on sama `{ header, rows }`-muoto kuin CSV:llä. CSV luetaan `readCsv`-funktiolla.
- Vanhaa `.xls`-muotoa tai muuta kuin zip-tiedostoa ei lueta: `Ilmoittautumistiedostoa ei voitu lukea. Tallenna se Excel-muodossa (.xlsx) tai CSV:nä.`

## 3. Formsin kenttien mäppäys

Mäppäys tehdään tapahtumakohtaisesti heti, kun ilmoittautumistiedosto on pudotettu. Logiikka on tiedostossa `domain/taxman/mapping.ts` ja näkymä tiedostossa `ui/taxman/mapping.ts`.

```
Pikkujoulut – ilmoittautumiset (42 vastausta)
Sarake               Esimerkit                          Rooli
Tunnus               1 · 2 · 3                          [Ohita ▾]
Aloitusaika          46336,51 · 46336,52                [Ohita ▾]
Sähköposti           testi.asiakas@example.com · …      [Sähköposti ▾]   (kirjautuminen)
Nimi                 Testi Asiakas · …                  [Nimi, lähde 1 ▾] (kirjautuminen)
Etunimet             Matti · Anna-Liisa                 [Nimi, lähde 2 ▾]
Sukunimi             Meikäläinen · Virtanen             [Nimi, lähde 2 ▾]
Jäsenyys             Jäsen · Ei-jäsen                   [Hintaluokka ▾]
Maksaja, jos eri     — · Pekka Virtanen                 [Maksajan nimi ▾]
```

1. Jokainen sarake näytetään otsikkoineen ja kolmen ensimmäisen ei-tyhjän arvon kanssa. Esimerkkiarvot ovat henkilötietoja, joten ne piilotetaan tulosteesta (`.bk-private`).
2. **Roolit:** *Ohita*, *Sähköposti*, *Nimi (lähde 1–3)*, *Hintaluokka*, *Maksajan nimi* ja *Tunnus*.
   - **Nimi:** samaan lähteeseen voi yhdistää useita sarakkeita (etunimet ja sukunimi). Sarakkeiden järjestyksellä ei ole väliä, koska nimet verrataan sanajoukkoina.
   - **Useita nimilähteitä** voi olla rinnakkain, esimerkiksi kirjautumisen `Nimi` (lähde 1) ja itse kirjoitettu nimi (lähde 2). Täsmäytys käyttää niistä parasta osumaa.
   - **Sähköposti:** voi olla useita sarakkeita (kirjautuminen ja lomakkeen kenttä). Niistä käytetään ensimmäistä ei-tyhjää arvoa, joka ei ole "anonymous".
   - **Maksajan nimi** on lisänimilähde, jota verrataan vain maksajan nimeen.
   - **Tunnus** *(rakentajan lisäys)* on Formsin vastausnumero (`ID`/`Tunnus`). Sitä käytetään ilmoittautuneen tunnisteena, kun sähköpostia ei ole (ks. kohta 4).
3. **Hintaluokka:** valitun sarakkeen jokaiselle eri arvolle annetaan summa. Usean hintaluokkasarakkeen summat lasketaan yhteen (perushinta ja lisävalinta). Tyhjällä arvolla ei ole oletussummaa: myös tyhjälle vastaukselle annetaan summa käsin, esimerkiksi 0 €. *(Muutettu 18.12.2026, ks. Toteutuksen tarkennukset.)*
   - **Ehdotus:** jos arvossa on euromäärä, joka on tapahtuman jokin hinta (esim. "Jäsen (15 €)"), se ehdotetaan valmiiksi. Jos hintoja on kaksi ja arvoja kaksi ilman euromääriä, mitään ei ehdoteta.
   - **Yksi hinta:** vaihe ohitetaan, ja jokaisen odotettu summa on se hinta.
   - **Hinta ei voi olla yksikään tapahtuman hinnoista** silloin, kun summat lasketaan yhteen. Siksi summa, joka ei vastaa yhtäkään linkin hintaa, ei ole virhe vaan huomautus: `Odotettu summa … ei ole yksikään tapahtuman linkkien hinnoista.`
4. **Automaattiset ehdotukset otsikoista** (vertailu pienillä kirjaimilla ja ilman tarkkeita, osittainen osuma):
   - nimi: `nimi`, `name`, `etunimi`, `first`, `sukunimi`, `last`, `surname`;
   - sähköposti: `sähköposti`, `email`, `e-mail`;
   - tunnus: `id`, `tunnus` (tarkka osuma);
   - ohitettavat: `aloitusaika`, `start time`, `valmistumisaika`, `completion time`, `viimeksi muokattu`, `last modified`.

   Formsin kirjautumissarakkeiksi tunnistetaan otsikot `Sähköposti`/`Email` ja `Nimi`/`Name` heti aikasarakkeiden jälkeen. Kirjautumisen nimi saa lähteen 1 ja lomakkeen omat nimikentät lähteen 2.
   - **Anonyymi lomake:** jos kirjautumissarakkeet puuttuvat tai yli puolet sähköposteista on "anonymous", näytetään huomautus `Lomake ei vaadi kirjautumista – nimet otetaan lomakkeen kentistä, eikä sähköpostia ole kaikilla.`
   - **Hintaluokka:** sitä ei ehdoteta automaattisesti otsikosta, mutta jos sarakkeen arvoissa on tapahtuman hintoja, se ehdotetaan.
5. **Esikatselu:** lista ilmoittautuneista (nimilähteet, sähköposti ja odotettu summa) sekä varoitukset:
   - `Ilmoittautuneella ei ole nimeä.` (rivi n)
   - `Sama sähköposti on ilmoittautunut useammin kuin kerran.` Molemmat rivit pidetään, ja rahastonhoitaja voi merkitä toisen selvitetyksi.
   - `Hintaluokalle "…" ei ole annettu summaa.`

   Täsmäytys lasketaan vasta, kun pakolliset roolit ovat kunnossa: vähintään yksi nimilähde ja hintaluokka, jos hintoja on useita. Muuten tapahtuman kohdalla lukee `Valitse sarakkeille roolit, niin maksut tarkistetaan.`
6. **Tallennus:** mäppäys tallennetaan tapahtumalle (viitteen alle) heti muutoksen jälkeen. Se tallennetaan sarakeotsikoiden perusteella, joten seuraava saman lomakkeen vienti käyttää sitä suoraan.
   - **Tallenna pohjaksi:** rahastonhoitaja nimeää pohjan. Pohja tallentaa vain roolit sarakeotsikoittain, ei hintoja eikä arvoja, koska hinnat vaihtelevat tapahtumittain.
   - Kun uudelle tapahtumalle pudotetaan lomake, jolla ei ole omaa mäppäystä, sille tarjotaan pohjaa, jonka kaikki sarakeotsikot löytyvät tiedostosta. Jos sopivia pohjia on useita, tarjotaan sitä, jolla on eniten osumia: `Käytetään pohjaa "…".`
   - Pohjat ovat asetuksissa ja kulkevat asetustiedoston mukana, koska niissä ei ole henkilötietoja.

## 4. Täsmäytys

Logiikka on tiedostossa `domain/taxman/match.ts`. Tulos on deterministinen: kaikki listat järjestetään vakaasti päivän, summan ja tunnisteen mukaan ennen käsittelyä.

### Maksujen tunnisteet ja päällekkäisyys

- OP: `op:<Arkistointitunnus>`.
- MobilePay: `mp:sale:<PSP-viite>` maksulle ja `mp:refund:<PSP-viite>` hyvitykselle (ks. Ratkaistut kysymykset, kohta 1).
- Saman ajon päällekkäiset rivit (sama tunniste) lasketaan kerran, ja tiedostolistassa kerrotaan ohitettujen rivien määrä.
- Jos tunniste puuttuu (tyhjä solu), tunnisteena käytetään tiivistettä (uusi `fnv1a`-funktio): MobilePayssa Bookkeeper's Helperin `ReportRow.key` (kaikki kentät paitsi nimi ja puhelinnumero) → `mp#<tiiviste>`, OP:lla kirjauspäivä, summa, viite, viesti ja maksaja → `op#<tiiviste>`. *(Rakentajan päätös: OP-riveillä ei ole valmista avainta.)*
- Aiemmat päätökset kohdistuvat tunnisteeseen, joten ne säilyvät, vaikka aikaväli muuttuu.

### Mitkä rivit ovat maksuja

- **MobilePay:** `Toteutunut`-rivit ovat maksuja ja `Hyvitys`-rivit hyvityksiä. Ne otetaan mukaan vain tapahtumamyynnin myyntipaikalta ja valittujen tapahtumien linkkien myyntipaikoilta. Muut tyypit (palkkiot, tilitykset, saldon korotus, hyvityslasku, korjaus) ohitetaan. Tuntemattomista tyypeistä kerrotaan huomautuksella `Raportissa on N riviä tuntematonta tyyppiä, joita ei tarkistettu.`
- **OP:** saapuvat maksut, jotka eivät ole MobilePay-tilityksiä eivätkä niitä muistuttavia rivejä.

### Vaihe 1: viitteen tunnistus tekstistä

`findReferences(text, known)` etsii tekstistä tunnettuja viitteitä:

1. Tekstistä etsitään numeroryhmiä, jotka voi erottaa toisistaan yksittäinen välilyönti tai sitova välilyönti: `\d+(?:[  ]\d+)*`.
2. Jokaisesta ryhmäjonosta kokeillaan kaikki peräkkäiset osajonot yhteen liitettyinä, ja etunollat poistetaan. Siten `18 34` ja `1834 2026` löytävät viitteen `1834`, mutta `118340` ei löydä sitä.
3. Osumaksi kelpaavat vain tunnetut viitteet eli kaikkien tallennettujen linkkien viitteet. Mielivaltaisia tarkistenumeroltaan kelvollisia lukuja ei kelpuuteta, jotta esimerkiksi puhelinnumero tai summa ei näytä viitteeltä.
4. Kirjaimet saavat olla kiinni numerossa (`1834Matti`).

Tekstit ovat MobilePayn `Viesti` sekä OP:n `Viite` ja `Viesti`. Jos maksusta löytyy useampi eri viite, kyseessä on `Maksussa on useamman tapahtuman viite.` Se ei kohdistu automaattisesti mihinkään, ja se listataan jokaisen löydetyn valitun tapahtuman ❓-listaan.

**Viestissä oleva nimi:** kun viite ja numerot on poistettu viestistä, loput sanat ovat toinen nimilähde maksajan nimen rinnalla. Ylimääräiset sanat ("pikkujoulut") eivät haittaa, koska ilmoittautujan nimen pitää löytyä maksajan sanoista eikä päinvastoin.

**Ero Bookkeeper's Helperiin:** Bookkeeper's Helper kelpuuttaa viitejaossa vain maksun, jonka koko viesti on viite. The Taxman sallii ympäröivän tekstin. Siksi The Taxmanin saama summa voi olla suurempi kuin Bookkeeper's Helperin viitejaon summa samalle viitteelle. Erotus näkyy kirjanpidossa "ilman viitettä" -rivillä. Tämä kerrotaan yhteenvedossa ja käyttöohjeessa (ks. kohta 5).

### Nimien normalisointi

`domain/taxman/names.ts`:

- pienet kirjaimet;
- tarkkeet pois (`normalize('NFD')`, yhdistyvät merkit poistetaan), jolloin ä → a, ö → o, å → a ja é → e. Tehtävänannossa viitattu `domain/accents.ts` sisältää sovelluksen korostusvärit eikä kirjainvertailua, joten tämä on uusi funktio;
- välimerkit ja numerot korvataan välilyönnillä, ja yhdysmerkki jakaa nimen (Anna-Liisa → anna, liisa);
- tuloksena on sanajoukko, josta tyhjät sanat on poistettu.

Siten `Etunimi Toiset Nimet Sukunimi`, `SUKUNIMI ETUNIMI TOISET NIMET` ja `ETUNIMI SUKUNIMI` ovat sama nimi, eivätkä maksajan ylimääräiset sanat haittaa.

### Varmuustasot

Jokaista ilmoittautujan nimilähdettä R verrataan jokaiseen maksajan nimilähteeseen P (maksajan nimi ja viestissä oleva nimi). Paras taso jää voimaan.

| Taso | Ehto | Käsittely |
|---|---|---|
| Varma | R:ssä on vähintään kaksi sanaa, ja jokainen löytyy P:stä täsmälleen | kohdistuu automaattisesti, jos maksussa on tämän tapahtuman viite ja pari on yksiselitteinen |
| Todennäköinen | R:ssä on vähintään kaksi sanaa, ja kaikki paitsi yksi löytyvät täsmälleen. Se yksi eroaa yhdellä merkillä (Levenshtein 1, kun sana on vähintään 4 merkkiä) tai on P:n sanan alku tai päinvastoin (vähintään 3 merkkiä, Jere ~ Jeremias) | ehdotus, rahastonhoitaja kuittaa |
| Heikko | vähintään yksi R:n vähintään 3-merkkinen sana löytyy P:stä täsmälleen | ehdotus, näytetään erikseen |
| Ei osumaa | – | maksanut ilman ilmoittautumista |

*(Rakentajan päätös: nimi on sanajoukko, joten sovellus ei tiedä, mikä sana on sukunimi. "Vain sukunimi täsmää" yleistyy siksi muotoon "vain osa nimestä täsmää". Yksisanainen nimi ei voi olla varma, koska yksi sana osuu liian moneen.)*

### Kohdistus tapahtuman sisällä

Yksi maksu kohdistuu yhteen ilmoittautujaan. Yhdellä ilmoittautujalla voi olla useita maksuja, ja niiden yhteissumma lasketaan.

1. **Kandidaatit:** tapahtuman maksut ovat maksut, joissa on tapahtuman viite, sekä vaiheen 2 ehdokkaat. Jokaiselle parille (maksu, ilmoittautuja) lasketaan taso.
2. **Järjestys:** maksut käsitellään parhaan tasonsa mukaan (varma ensin), ja tason sisällä päivän ja tunnisteen mukaan. Näin varmimmat parit lukitaan ensin.
3. **Valinta:** maksun parhaalla tasolla olevista ilmoittautujista
   - jätetään pois ne, joiden odotettu summa on jo kokonaan katettu aiemmin lukituilla maksuilla, jos joku jää jäljelle;
   - jos jäljelle jää yksi, se valitaan;
   - jos useita, summa ratkaisee: jos tasan yhden jäljellä oleva summa on maksun summa, se valitaan;
   - muuten kumpaakaan ei valita, ja maksu on ehdotus, jossa näkyvät kaikki yhtä hyvät vaihtoehdot (sisarukset, sama sukunimi).
4. **Automaattinen kohdistus** tapahtuu vain, kun taso on varma, maksussa on tämän tapahtuman viite (ei ristikohdistus) ja valinta on yksiselitteinen kohdan 3 mukaan. Kaikki muu on ehdotus.
5. **Päätökset ohittavat laskennan:** käsin hyväksytty tai liitetty maksu lukitaan ensin, ja hylätty pari jätetään pois kandidaateista.

### Summan tarkistus

Ilmoittautujan kohdistettujen (automaattinen, hyväksytty tai liitetty) maksujen yhteissummaa verrataan odotettuun summaan:

| Tila | Ehto |
|---|---|
| maksettu | yhteissumma = odotettu |
| vajaa | 0 < yhteissumma < odotettu: `Maksettu … / odotettu … – puuttuu ….` |
| tuplamaksu | vähintään kaksi maksua, ja yhteissumma on odotetun monikerta: `Maksettu kahdesti – palauta ylimääräinen maksu.` |
| useampi lippu? | yksi maksu, joka on tapahtuman jonkin hinnan monikerta (≥ 2×): `Maksu on … – maksoiko useammasta lipusta?` |
| liian suuri | muu yhteissumma > odotettu |
| summa tarkistamatta | odotettua summaa ei saatu mäpättyä |

Hyvitys (negatiivinen) vähentää yhteissummaa, kun se on liitetty ilmoittautujaan. Hyvityksiä ei kohdisteta automaattisesti (ks. Ratkaistut kysymykset, kohta 2).

### Vaihe 2: maksut ilman tunnistettua viitettä

- **MobilePay:** jokainen tapahtumamyynnin myyntipaikan maksu ilman tunnettua viitettä on ehdokas. Sitä verrataan kaikkien valittujen tapahtumien vielä maksamattomiin ilmoittautujiin nimen perusteella, ja summa ratkaisee tasatilanteen.
- **OP:** ehdokkaita ovat vain saapuvat maksut, joissa ei ole minkään tallennetun linkin viitettä ja joiden summa on jonkin valitun tapahtuman hinta tai sen monikerta. Muita viitteettömiä OP-rivejä ei näytetä missään.
- **Aikaikkuna:** viitteetön maksu on tapahtuman ehdokas vain, jos sen päivä on tapahtuman aloituspäivän ja tämän päivän välillä. Ikkunan ulkopuoliset viitteettömät maksut eivät ole ehdokkaita eivätkä näy listoissa. Viitteellisiä maksuja ei rajata päivän perusteella, koska viite ratkaisee. *(Rakentajan päätös: tiedostot voivat kattaa pidemmän ajan kuin ohjeessa pyydettiin.)*
- Vaiheen 2 ehdotukset ovat **aina ehdotuksia**, eikä niitä kohdisteta automaattisesti.
- Jos maksu sopii useamman tapahtuman ilmoittautujalle, se näytetään ehdotuksena kaikissa, ja kun se hyväksytään yhdessä, se poistuu muista.
- **Ehdottamatta jääneet viitteettömät maksut** listataan ajon yhteisenä listana: `Viitteettömät maksut, joille ei löytynyt ilmoittautunutta`. Listassa ovat tapahtumamyynnin MobilePay-maksut ja ne tilisiirrot, jotka olivat ehdokkaita (summa on hinnan monikerta ja päivä tapahtuman aikaikkunassa). *(Tarkennettu toteutuksessa, ks. Toteutuksen tarkennukset.)* Niistä voi liittää maksun minkä tahansa valitun tapahtuman ilmoittautuneeseen tai merkitä sen selvitetyksi.
- MobilePay-maksut, joissa on valitsematta jääneen tapahtuman viite, ohitetaan. Niistä kerrotaan yksi rivi: `N maksua kuuluu tapahtumiin, joita ei valittu.`

### Väärä viite (ristikohdistus)

Jos maksussa on valitun tapahtuman X viite, mutta maksajan nimi ei osu yhteenkään X:n ilmoittautujaan (taso heikompi kuin todennäköinen) ja osuu samassa ajossa valitun tapahtuman Y ilmoittautujaan vähintään tasolla todennäköinen, maksu ehdotetaan Y:lle merkinnällä `Maksussa on tapahtuman X viite.` Jos ehdotus hylätään, maksu palaa X:n ❓-listaan.

### Ilmoittautuneen tunniste

Päätökset tallennetaan ilmoittautuneen tunnisteen alle:

1. sähköposti pienillä kirjaimilla, jos se on olemassa eikä ole "anonymous";
2. muuten Formsin tunnus (`id:<arvo>`);
3. muuten ensimmäisen nimilähteen normalisoitu sanajoukko aakkosjärjestyksessä (`nimi:<sanat>`).

Jos sama tunniste esiintyy useammin, toiselle ja sitä seuraaville lisätään järjestysnumero (`#2`).

## 5. Tulokset ja toiminnot

Jokainen valittu tapahtuma saa oman korttinsa. Kortissa on yhteenveto ylimpänä ja sen alla listat.

```
Pikkujoulut (viite 1834)                       [Merkitse tarkistetuksi]
Odotettu 840,00 € (48 ilmoittautunutta)   Saatu 795,00 €
  MobilePay 41 kpl 705,00 € · tilisiirto 5 kpl 90,00 €
  ✅ 44 maksettu  ⚠️ 3 kuitattavaa  ❌ 2 maksamatta  ❓ 1 ilman ilmoittautumista
⚠️ Kuitattavat ehdotukset           [Hyväksy] [Hylkää]
❌ Maksamatta                       [Kopioi sähköpostit (BCC)] [Muistutus] [Perintä]
❓ Maksaneet ilman ilmoittautumista [Liitä ilmoittautuneeseen…] [Merkitse selvitetyksi…]
Summapoikkeamat
✅ Maksettu (suljettu oletuksena)
```

### Listat

- **✅ Maksettu:** nimi, sähköposti, odotettu summa, maksut (päivä, kanava ja summa) sekä tieto siitä, kohdistuiko maksu automaattisesti vai päätöksellä.
- **⚠️ Kuitattavat ehdotukset:** taso (todennäköinen tai heikko omana ryhmänään), maksaja, viestissä oleva nimi, summa, päivä, kanava ja syy (esim. `Maksussa on tapahtuman X viite.` tai `Kaksi yhtä hyvää vaihtoehtoa.`). Jos vaihtoehtoja on useita, jokaisella on oma *Hyväksy*-painike.
- **❌ Maksamatta:** nimi, sähköposti ja odotettu summa.
- **❓ Maksaneet ilman ilmoittautumista:** nimi, summa, päivä, kanava (MobilePay/tilisiirto) ja viesti.
- **Summapoikkeamat:** vajaa, tuplamaksu, useampi lippu?, liian suuri ja summa tarkistamatta. Rivit näkyvät myös omassa listassaan merkinnän kanssa.
- **Selvitetyt:** käsin selvitetyksi merkityt maksut ja ilmoittautuneet huomautuksineen.

### Käsin tehtävät päätökset

| Päätös | Vaikutus |
|---|---|
| Hyväksy ehdotus | maksu kohdistuu ilmoittautuneeseen |
| Hylkää ehdotus | pari jätetään pois. Maksu palaa ❓-listaan (viitteellinen) tai viitteettömien listaan |
| Liitä ilmoittautuneeseen | ❓- tai viitteetön maksu kohdistuu valittuun ilmoittautuneeseen (esim. myyty lippu), ja ilmoittautunut poistuu maksamattomista |
| Merkitse selvitetyksi (maksu) | maksu siirtyy Selvitetyt-listaan vapaan huomautuksen kanssa |
| Merkitse selvitetyksi (ilmoittautunut) | ilmoittautunut poistuu maksamattomista ja BCC-listalta, ja huomautus näkyy |
| Kumoa | mikä tahansa päätös voidaan perua |

Jokainen päätös tallennetaan heti (ks. kohta 6), ja tulokset lasketaan uudelleen.

### Yhteenveto

- **Odotettu:** ilmoittautuneiden odotettujen summien summa. Selvitetyksi merkityt näytetään erikseen, ja mäppäämättömistä kerrotaan määrä.
- **Saatu:** kaikkien tapahtumalle kohdistettujen maksujen summa (automaattiset, hyväksytyt ja liitetyt) sekä ❓-listan maksut, joissa on tapahtuman viite. Saatu summa erotellaan kanavittain kappalemäärineen:
  - MobilePay viitteellä,
  - MobilePay ilman viitettä,
  - tilisiirto.

  Kirjanpidon vertailua varten näytetään huomautus: `Kirjanpidon viitejaossa MobilePay-maksut, joiden viestissä on muutakin kuin viite, ovat ilman viitettä -rivillä.` Luvuissa on kopiointipainike ja sama muoto kuin Bookkeeper's Helperissä (`centsForClipboard`).
- **Kappalemäärät:** maksettu, kuitattavat, maksamatta, ilman ilmoittautumista ja summapoikkeamat.

### Kopioitavat tulosteet

- **Maksamattomien sähköpostit** BCC-rivinä, puolipisteellä ja välilyönnillä erotettuina. Erillinen painike kopioi vajaasti maksaneiden sähköpostit. Ilmoittautuneet ilman sähköpostia luetellaan painikkeen alla: `N maksamattomalla ei ole sähköpostia: …`.
- **Maksaneet ilman ilmoittautumista:** sarkaimilla eroteltu teksti (nimi, summa, päivä, kanava ja viesti), joka liittyy suoraan taulukkoon.
- **Muistutus- ja perintäviestit:** pohja täytetään tapahtuman tiedoilla ja kopioidaan pelkkänä tekstinä. Lisäksi jokaisen maksamattoman ja vajaasti maksaneen rivillä on *Kopioi viesti*, joka täyttää myös henkilökohtaiset paikkamerkinnät (ks. Ratkaistut kysymykset, kohta 5).

### Tila

- **Merkitse tarkistetuksi** kysyy vahvistuksen: `Merkitäänkö … tarkistetuksi? Tapahtuman tallennetut päätökset (N kpl) poistetaan.` Kun käyttäjä vahvistaa, kaikkien viitteen linkkien tilaksi tulee `checked`, tapahtuman päätökset poistetaan ja tapahtuma siirtyy Tarkistetut-ryhmään.
- **Avaa uudelleen** vaihtaa tilaksi `unchecked`. Vanhoja päätöksiä ei ole enää.

## 6. Tallennus ja tietosuoja

### Mitä tallennetaan

| Tieto | Henkilötietoa? | Missä | Viedäänkö asetustiedostoon |
|---|---|---|---|
| Käsin tehdyt päätökset: maksun tunniste, ilmoittautuneen tunniste (sähköposti, Formsin tunnus tai normalisoitu nimi), päätöksen tyyppi ja huomautus | kyllä | `localStorage`, avain `mph-taxman-v1` | ei |
| Tapahtumakohtainen kenttämäppäys: sarakeotsikot, roolit, hintaluokkien arvot ja summat | ei (hintaluokkien arvot ovat lomakkeen vastausvaihtoehtoja) | `mph-taxman-v1` | ei |
| Mäppäyspohjat: nimi, sarakeotsikot ja roolit | ei | asetukset (`mph-settings-v1`) | kyllä |
| Viestipohjat, tapahtumamyynnin myyntipaikka, sarakenimet | ei | asetukset | kyllä |
| Linkkien `start`, `status`, `id` | ei | tallennetut linkit | ei (linkkejä ei viedä nytkään) |

Pudotettuja tiedostoja, ilmoittautuneiden listoja, maksajien nimiä ja tuloksia ei tallenneta. Ne ovat vain näkymän muistissa.

### Päätösten elinkaari

1. Päätös tallennetaan heti, kun se tehdään, jotta keskeytynyt tarkistus voi jatkua myöhemmin.
2. Päätökset poistetaan, kun tapahtuma merkitään tarkistetuksi. Vahvistuskysymyksessä kerrotaan, että päätökset poistetaan. Poisto koskee kaikkia viitteen päätöksiä, jotta henkilötietoja ei jää pysyvästi ja jotta mahdollinen myöhempi saman viitteen tapahtuma ei peri vanhoja päätöksiä.
3. Tapahtuman kortissa on **Poista tallennetut päätökset**, joka kysyy vahvistuksen.
4. **Tyhjennä** poistaa tiedostot ja tulokset muistista samalla tavalla kuin Bookkeeper's Helperissä. Se ei poista päätöksiä. *(Rakentajan päätös: jos Tyhjennä poistaisi myös päätökset, vahinkopainallus hävittäisi keskeneräisen työn. Päätökset poistetaan omalla painikkeellaan.)*
5. Jos viitteellä ei ole enää yhtään tallennettua linkkiä (linkit poistettu Link Generatorissa), sen päätökset ja mäppäys poistetaan, kun The Taxman avataan.
6. Tapahtuman avaaminen uudelleen aloittaa ilman päätöksiä. Mäppäys säilyy, koska siinä ei ole henkilötietoja.

### Tulostus

Nimet, sähköpostit, viestit ja mäppäyksen esimerkkiarvot merkitään `.bk-private`-luokalla, joten niitä ei tulosteta. Summat, määrät ja tilat tulostuvat. Tämä on johdonmukaista Bookkeeper's Helperin kanssa.

## 7. Asetukset

Asetussivulle tulee uusi osio **The Taxman**, joka on oletuksena suljettuna ja jossa on "Palauta oletukset". Se ei kuulu ensimmäisen käynnistyksen pakollisiin tietoihin.

| Asetus | Oletus |
|---|---|
| Tapahtumamyynnin myyntipaikka (valinta asetusten myyntipaikoista) | ensimmäinen myyntipaikka, jonka nimessä on "tapahtum", muuten ensimmäinen |
| MobilePayn sarake: asiakkaan nimi | `Asiakkaan nimi` |
| MobilePayn sarake: maksun tunniste | `PSP-viite` |
| Muistutuspohja | ks. alla |
| Perintäpohja | ks. alla |
| Mäppäyspohjat (lista: nimi, poista) | tyhjä |

- Asetustiedoston versio nousee 3:een, ja mukaan tulee `taxman`-osio. Versiot 1 ja 2 tuodaan edelleen (v2-tiedosto, jossa on kirjanpito-osio mutta ei The Taxmania, toimii sellaisenaan, ja tästä tehdään testi), ja The Taxmanin osio saa silloin oletukset. Toleranssi noudattaa `parseBookkeeping`-funktion mallia kenttä kerrallaan.
- Jos tallennettua myyntipaikkaa ei enää löydy asetusten myyntipaikoista (poistettu tai tuotu toisesta asetustiedostosta), The Taxman käyttää oletusta. Asetuksissa näytetään silloin huomautus `Tapahtumamyynnin myyntipaikkaa ei enää löydy myyntipaikoista, joten tilalle on valittu <nimi> (<numero>). Tarkista valinta ja tallenna.` The Taxmanin osio avautuu, jotta huomautus näkyy. Tallennettu arvo säilyy, kunnes käyttäjä tallentaa valinnan, joten korvaus ei katoa huomaamatta. Ilman yhtään myyntipaikkaa: `Lisää myyntipaikka, niin The Taxman tietää, mistä tapahtumamaksut tulevat.` Erillistä kenttävirhettä ei tarvita, koska valintalistassa on aina arvo.

**Muistutuspohjan oletus** (kaksikielinen kuten maksuohje):

```
Hei[ {nimi}],

muistutus: maksua tapahtumasta {tapahtuma} ei ole vielä näkynyt. Maksu oli määrä maksaa viimeistään {erapaiva}.

- Summa: {summa}
- Viite: {viite}
- Saaja: {saaja}
- Tilinumero: {tilinumero}
[MobilePay: {linkki}]

Jos olet jo maksanut, vastaa tähän viestiin ja kerro maksupäivä ja maksajan nimi.

---

Hi[ {nimi}],

this is a reminder that we have not yet received your payment for {tapahtuma}, which was due on {erapaiva}.
(… sama rakenne englanniksi …)
```

**Perintäpohjan oletus** viittaa ilmoittautumisehtoon:

```
Hei[ {nimi}],

ilmoittautuessasi tapahtumaan {tapahtuma} hyväksyit, että lippu maksetaan joka tapauksessa. Maksua ei ole vielä näkynyt, vaikka eräpäivä {erapaiva} on mennyt ja sinua on muistutettu.

Maksa {summa} viipymättä:
(… maksutiedot kuten muistutuksessa, sama englanniksi …)
```

Lopullinen teksti viimeistellään toteutuksessa, ja se näytetään käyttöohjeessa.

## 8. Rakenne (rakentajan hienosäädettävissä)

- `src/domain/taxman/`
  - `events.ts`: linkkien ryhmittely tapahtumiksi, valittavuus, latausohjeen aikaväli
  - `xlsx.ts`: XLSX → `{ header, rows }`
  - `registrations.ts`: ilmoittautumistaulu ja mäppäys → ilmoittautuneet (tunniste, nimilähteet, sähköposti, odotettu summa, varoitukset)
  - `mapping.ts`: roolien ehdotukset otsikoista, hintaluokkien ehdotukset, pohjien tunnistus
  - `payments.ts`: OP- ja MP-tiedostot → `Payment[]`, deduplikointi, kanavasuodatus
  - `names.ts`: normalisointi, sanajoukot, tasot
  - `references.ts`: `findReferences`
  - `match.ts`: kandidaatit, kohdistus, ristikohdistus, vaihe 2, päätösten soveltaminen, summatarkistus
  - `messages.ts`: viestipohjien arvot (tapahtuman ja henkilön tasolla), BCC-rivi, sarkainlista
  - `store.ts`: `mph-taxman-v1`-tilan malli, tolerantti jäsennys, karsinta (puhdas, ei `localStorage`a)
  - `settings.ts`: asetusosion tyypit, oletukset, validointi, jäsennys
  - `index.ts`: `runTaxman(input, today)`, orkestroija, joka palauttaa yhden `TaxmanRun`-olion
  - `fixtures.ts`: Formsin xlsx- ja csv-tiedostojen rakentajat (xlsx rakennetaan fflaten `zipSync`-funktiolla) sekä oma OP-rakentaja, jossa arkistointitunnuksen voi antaa (Bookkeeper's Helperin `opCsv` numeroi tunnukset itse, eikä sitä muuteta). MobilePay-raportit rakennetaan Bookkeeper's Helperin `mpCsv`-funktiolla, jos sillä voi antaa nimen ja PSP-viitteen, muuten omalla rakentajalla
- `src/domain/template.ts`: paikkamerkintöjen avainjoukko parametriksi (ks. Ratkaistut kysymykset, kohta 5). Maksuohjeen julkiset funktiot ja tulosteet pysyvät ennallaan, ja niiden testit menevät läpi muuttamattomina.
- `src/services/storage.ts`: `SavedLink`-kentät, migraatio, `loadTaxmanState`/`storeTaxmanState`.
- `src/ui/taxman/`: `view.ts` (lista, valinta, latausohje, tiedostot), `mapping.ts`, `results.ts` (kortit, listat, päätökset), `copy.ts`.
- `src/ui/saved-list.ts` ja `payment-form.ts`: aloituspäivä ja tila.
- `src/routing.ts`: `#/perinta` → `{ view: 'taxman' }`.
- `index.html`: valikkokortti, `<main id="taxman-view">` ja ikoni spriteen.
- `package.json`: `"fflate": "0.8.3"` dependenciesiin.

## 9. Testit

Yksikkötestit (Vitest, node), kaikki data keksittyä:

- **Linkit:** migraatio (`savedAt` → `start`, ilman `savedAt`:ia → eräpäivä, `id` ja `status`), aloituspäivän validointi, saman linkin uudelleentallennus säilyttää `id`:n ja tilan.
- **Tapahtumat:** ryhmittely viitteellä, hinnat, aikaisin aloitus ja myöhäisin eräpäivä, nimi- ja eräpäivävaroitukset, linkit ilman viitettä tai eräpäivää, valittavuus suhteessa `today`-parametriin, latausohjeen aikaväli, tila (kaikki checked / osa).
- **XLSX:** jaetut ja upotetut merkkijonot, rich text, entiteetit, tyhjät solut sarakeviitteen mukaan, ensimmäinen taulukko relaatioiden kautta, ei-zip-tiedosto ja `.xls`.
- **Mäppäys:** otsikkoehdotukset suomeksi ja englanniksi, kirjautumissarakkeet, anonyymi lomake, yhdistetyt nimisarakkeet, useampi nimilähde, hintojen summautuminen kahdesta sarakkeesta, hintaehdotus arvon euromäärästä, yksi hinta ohittaa vaiheen, mäppäämätön arvo, tyhjä nimi, tuplailmoittautuminen, pohjan tunnistus otsikoista.
- **Normalisointi ja tasot:** isot kirjaimet, tarkkeet, yhdysmerkki, välimerkit, järjestys, ylimääräiset sanat, Levenshtein 1, etuliite (Jere ~ Jeremias), heikko, yksisanainen nimi ei ole varma.
- **Viitteet tekstistä:** `1834`, `18 34`, `1834 Matti Meikäläinen`, `Matti 1834`, `1834Matti`, `1834 2026`, ei osumaa `118340`:ssa, OP-viite etunollilla, kaksi eri viitettä.
- **Kohdistus:** varma ja viitteellinen kohdistuu automaattisesti, varma ilman viitettä on ehdotus, todennäköinen on ehdotus, tasapeli sisarusten välillä (ei valintaa), summa ratkaisee tasapelin, jo katettu ilmoittautuja väistyy, sama syöte tuottaa saman tuloksen myös toisessa syötejärjestyksessä.
- **Summat:** maksettu, vajaa, liian suuri, useampi lippu?, tuplamaksu, hyvitys liitettynä, summa tarkistamatta.
- **Vaihe 2:** viitteetön MobilePay-ehdokas, OP-ehdokas vain hinnan tai sen monikerran summalla, OP-rivi toisen linkin viitteellä ei ole ehdokas, ehdottamattomien MobilePay-maksujen lista, toisen myyntipaikan maksu ohitetaan.
- **Ristikohdistus:** X:n viite ja Y:n ilmoittautuja, hylkäys palauttaa X:n ❓-listaan.
- **Deduplikointi:** päällekkäiset raportit ja tiliotteet, puuttuva PSP-viite → tiiviste, päätös säilyy uudessa ajossa eri aikavälillä.
- **Päätökset:** hyväksy, hylkää, liitä, selvitetty (maksu ja ilmoittautunut), kumoa, karsinta poistettujen linkkien viitteillä, tarkistetuksi merkitseminen poistaa päätökset.
- **Lukeminen:** OP-rivi ↔ `table.records` -vastaavuus, MobilePay-tilitysrivit ohitetaan, puuttuva `Asiakkaan nimi` tai `PSP-viite`, ilman OP:ta, ilman MobilePayta.
- **Viestit:** BCC-rivi, henkilökohtainen viesti, rivit ilman arvoa jäävät pois, `{linkki}` vain yksihintaisessa tapahtumassa.
- **Asetukset:** v3:n edestakainen vienti ja tuonti, v1 ja v2 saavat oletukset, päätöksiä ei ole asetustiedostossa.
- **Bookkeeper's Helper:** kaikki nykyiset testit menevät läpi muuttamattomina. Lisäksi tehdään tarkistus, että `src/domain/bookkeeping/` ei muutu tässä haarassa (`git diff --stat main -- src/domain/bookkeeping` on tyhjä, paitsi testiaineiston rakentajien mahdollinen vienti).

Dokumentaatio:

- Käyttöohjeeseen tulee osio "The Taxman" (vaiheittain kuten Bookkeeper's Helper), ja jokainen uusi viesti selitetään kohdassa "Viestit ja niiden korjaaminen". Lisäksi päivitetään "Tietosuoja" (päätökset tallennetaan) ja Link Generatorin osio (aloituspäivä ja tila). `docs.test.ts` saa uudet `MESSAGES`-katkelmat ja tarkistuksen osiolle `the-taxman`.
- Wikiin tulee uusi sivu `Payment-Tracking.md` (täsmäytyssäännöt, tasot, tallennus). Lisäksi päivitetään Architecture (reitti, data flow, muisti ja tallennus), File-Formats (Formsin vienti, uudet luetut sarakkeet), Recognition-Rules (viitteen poiminta tekstistä verrattuna Bookkeeper's Helperin tiukkaan sääntöön), Settings (osio ja v3), Testing (uudet testitiedostot) ja Glossary (esim. *ilmoittautuminen*, *ristikohdistus*). `WIKI_PAGES` ja sivupalkki päivitetään.
- Kuvakaappaukset tehdään keksityillä tiedostoilla. `scripts/help-fixtures.ts` saa Formsin esimerkkiviennin.

## Vahvistetut lähtöoletukset

Rahastonhoitaja vahvisti 17.12.2026:

- **MobilePayn `Asiakkaan nimi` on maksajan koko nimi** (ei lyhennetty tai peitetty). Varmuustasot perustuvat tähän.
- **Jokainen tapahtuma saa oman vakioviitteen**, eikä viitettä käytetä uudelleen myöhemmissä tapahtumissa. Siksi viite on tapahtuman avain.
- **Ryhmämaksulle ei tehdä maksun jakoa.** Jos yksi maksaa usean lipun, maksu liitetään yhdelle ilmoittautuneelle, ja muut merkitään selvitetyiksi huomautuksella (esim. "maksoi X:n kanssa"). Maksajalla näkyy silloin "useampi lippu?", mikä on oikein.

## Hyväksynnän tarkennukset

Rahastonhoitaja hyväksyi specin 17.12.2026 näillä tarkennuksilla:

1. **Tarkistetuksi merkitseminen poistaa viitteen kaikki päätökset vahvistuksen jälkeen** (kohta 6, elinkaaren kohta 2). Näin uudelleenkäytetty viite ei peri vanhoja päätöksiä, eikä henkilötietoja jää pysyvästi.
2. **Asetustiedoston v2 tuodaan edelleen** (kohta 7). The Taxmanin osio saa silloin oletukset.
3. **XLSX-lukija testataan oikealla Formsin viennillä** heti lukijan valmistuttua, ennen mäppäystä. Tiedostoa ei commitoida eikä sen sisältöä kirjoiteta repoon, testeihin tai commit-viesteihin. Testi ajetaan paikallisesti tiedostolla, joka on repon ulkopuolella, ja siitä raportoidaan vain rakenne (sarakkeiden määrä, otsikot ilman vastauksia, rivimäärä).

4. **Hyväksymistesti oikeilla tiedostoilla** tehdään toteutuksen lopuksi paikallisesti. 1–2 mennyttä tapahtumaa ajetaan koko ketjun läpi oikeilla tiedostoilla, ja tulosta verrataan vanhan maksulomakkeen ("maksukilke") tietoon. Raportoidaan vain määrät: oikein kohdistetut, ehdotukset, väärät "maksettu" ja maksamattomat (joista maksukilkkeen mukaan maksaneet). **Väärien "maksettu"-merkintöjen pitää olla nolla.** Mitään ei commitoida, ja skripti ei tulosta nimiä, sähköposteja eikä viestejä.
5. **Asetuksissa näytetään huomautus, jos tapahtumamyynnin myyntipaikka on korvattu oletuksella** (kohta 7).

## Ratkaistut kysymykset

1. **MobilePayn maksun tunniste: `PSP-viite`.** Vipps MobilePayn Report API:n mukaan capture-merkinnän `pspReference` viittaa "this specific capture" ja on eri usealla capturella. Refund-merkinnän `pspReference` viittaa "this specific refund", joten hyvityksellä on oma tunnisteensa eikä alkuperäisen maksun tunniste. `Maksunumero` (Payout number) täytetään vain *Maksu suunniteltu* -riveillä, ja se on sama koko tilitykselle, joten se ei käy maksun tunnisteeksi. Lähde: [Entry type reference](https://developer.vippsmobilepay.com/docs/APIs/report-api/api-guide/entry-types/) ja [Settlements](https://developer.vippsmobilepay.com/docs/knowledge-base/settlements/), luettu 17.12.2026. Dokumentaatio ei sano suoraan, että refund-tunniste on yksilöllinen. Tunnisteeseen lisätään siksi rivin tyyppi (`mp:sale:<PSP-viite>`, `mp:refund:<PSP-viite>`), jolloin hyvitys ei voi koskaan törmätä maksuun. Puuttuva tunniste korvataan tiivisteellä (kohta 4). Avoimeksi jää oikean raportin tarkistus rakennetasolla ([When formats change](../../wiki/When-Formats-Change.md), vaihe 2) ennen julkaisua.
2. **Raportin rivityypit:** maksuja ovat `Toteutunut` (`types.sale`) ja hyvityksiä `Hyvitys` (`types.refund`). Molemmat luetaan Bookkeeper's Helperin rivityyppiasetuksista, joten portaalin nimimuutos korjataan yhdestä paikasta. Hyvitykset näytetään maksujen tapaan listassa negatiivisina. Niitä ei kohdisteta automaattisesti, koska ehtojen mukaan palautuksia ei ole, ja hyvitys liittyy käytännössä tuplamaksun palautukseen. Hyvityksen voi liittää ilmoittautuneeseen, jolloin se vähentää yhteissummaa. Palkkiot (`Palkkiot vähennetty`), tilitykset, saldon korotukset, hyvityslaskut ja korjaukset ohitetaan. Tuntemattomista kerrotaan määrä.
3. **XLSX-lukija: fflate 0.8.3 (MIT, ei riippuvuuksia) ja oma ~150 rivin lukija.** fflate on tarkoitettu selaimeen, toimii offline ja on synkroninen (`unzipSync`), joten domain pysyy puhtaana ja testattavana Nodessa. Puun karsinnan jälkeen pakettiin tulee vain purkukoodi (muutama kB). Versio kiinnitetään tarkasti. 0.8.4 julkaistiin 7.12.2026 eli vasta 10 päivää sitten, joten valitaan 0.8.3 (16.5.2026). Hylätyt vaihtoehdot:
   - `xlsx` (SheetJS): npm-versio 0.18.5 on vanha ja tunnetusti haavoittuvainen, ja uudet versiot jaetaan vain SheetJS:n omalta CDN:ltä;
   - `exceljs`: Node-riippuvuuksia (tmp, archiver, unzipper), raskas;
   - `read-excel-file`: neljä riippuvuutta (fflate, saxen, worker-f, unzipper-esm) ja 2,9 MB, vaikka tarvitaan vain solujen tekstit;
   - selaimen `DecompressionStream('deflate-raw')` ilman riippuvuutta: asynkroninen, eikä tuesta Linuxin WebKitGTK-versioissa ole varmuutta.
4. **Päätösten tallennus: `localStorage`, avain `mph-taxman-v1`.** Sovellus tallentaa jo kaiken `localStorage`en, ja `services/storage.ts` sietää sen puuttumisen. Erillinen tilatiedosto vaatisi Taurin fs-oikeuksien laajentamista (nyt sallitaan vain käyttäjän valitseman tiedoston kirjoitus), selaimelle oman vaihtoehdon ja tiedostopolun hallinnan. Tietomäärä on pieni, ja päätökset elävät vain tarkistukseen asti. Haittana on, että selainversion ja työpöytäsovelluksen päätökset ovat erillään, kuten tallennetut linkit nytkin. Elinkaari on kuvattu kohdassa 6.
5. **Viestipohjien paikkamerkinnät:** maksuohjeen `{tapahtuma}`, `{erapaiva}`, `{viite}`, `{saaja}`, `{tilinumero}`, `{bic}` ja `{linkki}` ovat käytössä, ja kahdelle niistä tulee henkilökohtainen merkitys sekä uusi `{nimi}`:
   - `{summa}` (olemassa oleva avain, uusi merkitys viestipohjissa): tapahtuman tasolla hinta tai hinnat ("15,00 € / 20,00 €"), henkilön tasolla puuttuva summa;
   - `{nimi}`: vain henkilön tasolla;
   - `{linkki}`: vain, jos tapahtumalla on yksi hinta (ja siten yksi linkki).

   BCC-viesti lähtee kaikille samana, joten siinä `{nimi}` on tyhjä. Olemassa oleva mekanismi jättää rivin tai `[ … ]`-osan pois, kun paikkamerkinnällä ei ole arvoa, joten `Hei[ {nimi}],` toimii molemmissa. Toteutus: `template.ts`:n jäsennys ja `renderPlain` parametrisoidaan avainjoukolla (`renderPlainWith(template, values)`), ja nykyinen `renderPlain(template, TemplateValues)` kutsuu sitä maksuohjeen avaimilla. Maksuohjeen tuloste pysyy samana. `findTemplateIssues` saa avainjoukon parametrina. Viestipohjissa maksulinkin puuttuminen ei ole virhe.
6. **"Tänään" aikavälin loppuna:** UI antaa paikallisen päivän (`toIsoDate(new Date())`) parametrina, ja loppu on tämä päivä. MobilePayn raportissa on vain jo tapahtuneet maksut, ja OP kirjaa saapuvan tilisiirron usein vasta seuraavana pankkipäivänä. Latausohjeessa lukee: `Tämän päivän maksut voivat puuttua vielä, ja tilisiirrot näkyvät OP:lla yleensä seuraavana pankkipäivänä. Jos odotat vielä maksuja, aja tarkistus uudelleen myöhemmin.` Tämä on yksi syy siihen, miksi tapahtuma merkitään tarkistetuksi vasta käsin.

## Toteutuksen tarkennukset

Toteutuksen aikana tehdyt linjaukset, jotka tarkentavat yllä olevaa (17.–18.12.2026):

- **Automaattinen kohdistus** vaatii kaikki: taso Varma, maksussa on tämän tapahtuman oma viite, maksulle jää täsmälleen yksi ehdokas (kokonaan maksaneet pois lukien), maksu ei ole hyvitys, eikä maksulle ole tässä tapahtumassa yhtään hylkäystä. Pelkällä summalla ratkaistu tasapeli on ehdotus.
- **Ei kuulu tälle:** automaattisesti kohdistetun maksun voi hylätä. Hylkäyksen jälkeen maksu ei enää kohdistu automaattisesti siihen tapahtumaan, ja hylkäyksen voi kumota.
- **Usean tapahtuman viite:** maksu näkyy jokaisen nimetyn tapahtuman ❓-listassa, mutta sitä ei lasketa minkään tapahtuman saatuun summaan. Myöskään erikseen selvitetyksi merkittyjä maksuja ei lasketa saatuun summaan.
- **Viitteettömät tilisiirrot:** ehdokkaaksi kelpaava tilisiirto, jolle ei löydy ehdotusta, näytetään yhteisessä viitteettömien maksujen listassa eikä katoa.
- **Hylätyt ehdotukset:** hylätty maksu, joka ei muuten näkyisi kortissa, listataan kohdassa Hylätyt ehdotukset, jossa hylkäyksen voi kumota.
- **0 € ilmoittautunut** näkyy maksaneena eikä saa muistutusta.
- **Kaksi päätöstä samalle maksulle eri tapahtumissa:** pienempi viite voittaa, jotta tulos ei riipu valintajärjestyksestä.
- **Hintaluokat tallennetaan vain niiltä vastausvaihtoehdoilta, joille on annettu summa**, ja hintaluokkaa ehdotetaan automaattisesti vain sarakkeelle, jossa on enintään 12 eri vastausta.

- **Hintaluokan summa (18.12.2026):** mäppäämätön hintavaihtoehto, myös tyhjä vastaus, johtaa aina varoitukseen ja tilaan "Summa tarkistamatta" eikä koskaan 0 €:n odotukseen. 0 € on mahdollinen vain, kun se on annettu käsin.
- **Ehdotetut summat ovat vain ehdotuksia (18.12.2026):** vastausvaihtoehdon tekstistä poimittu euromäärä näytetään ehdotuksena. Monihintaisen tapahtuman maksuja ei tarkisteta, ennen kuin rahastonhoitaja on vahvistanut hintaluokkien summat ("Vahvista summat") tai muuttanut niitä. Hintasarakkeen roolin vaihtaminen poistaa vahvistuksen.
- **Saadun summan rinnalla (18.12.2026):** yhteenvedossa näytetään erikseen usean tapahtuman viitteen sisältävien maksujen summa ja kappalemäärä sekä selvitetyksi merkittyjen maksujen summa ja kappalemäärä, koska niitä ei lasketa saatuun summaan.
- **Ristiriitaiset päätökset (18.12.2026):** jos sama maksu on liitetty tai merkitty selvitetyksi useammassa tapahtumassa, näytetään varoitus, joka kertoo, mihin tapahtumaan maksu lasketaan ja että ylimääräinen päätös kannattaa poistaa.
- **Oikeat tiedostot (18.12.2026):** hyväksymistestissä ja rakennetarkistuksessa ajetaan vain skriptejä, jotka tulostavat määriä ja rakenteen (sarakkeiden ja rivien määrät, roolit sarakkeen järjestysnumerolla). Tiedostojen sisältöä, myös sarakeotsikoita ja vastausvaihtoehtoja, ei avata eikä tulosteta, eikä tiedostoja kopioida repoon.

- **Hyväksymistesti (18.12.2026):** rahastonhoitaja testaa The Taxmanin itse sovelluksessa 1–2 menneellä tapahtumalla ja vertaa tulosta maksukilkkeeseen. Oikeita tiedostoja tai niiden polkuja ei anneta kehitykseen. Löydetty virhe kuvataan keksityillä nimillä, ja siitä tehdään testi.

## Jatkokehitys (erillinen tehtävä, ei tässä työssä)

- **Bookkeeper's Helperin viitejako käyttämään samaa viitteen poimintaa kuin The Taxman** (`findReferences`). Nyt Bookkeeper's Helper kelpuuttaa vain viestin, joka on kokonaan viite, joten "1834 Matti Meikäläinen" menee ilman viitettä -riville. Muutos muuttaa Bookkeeper's Helperin tulosteita (viitejako ja tositerivit), joten se tehdään omana työnään omalla specillään ja testeillään. Silloin ratkaistaan, mitkä viitteet ovat "tunnettuja" Bookkeeper's Helperissä (tallennettujen linkkien viitteet vai mikä tahansa tarkistenumeroltaan kelvollinen viite) ja miten maksu, jossa on kaksi viitettä, käsitellään. Kun tämä on tehty, kohdan 5 huomautus viitejaon erosta poistetaan.

## Avoimet asiat

- PSP-viitteen yksilöllisyys tarkistetaan oikeasta raportista ennen julkaisua (rakennetasolla, ei henkilötietoja).
- Formsin suomenkielisen viennin tarkat sarakeotsikot (`Tunnus`, `Aloitusaika`, `Valmistumisaika`, `Sähköposti`, `Nimi`, `Viimeksi muokattu`) tarkistetaan oikeasta viennistä rakennetasolla. Otsikkoehdotukset ovat osittaisia osumia, joten pieni ero ei riko mitään, ja rooli valitaan joka tapauksessa käsin.
- Viestipohjien lopullinen sanamuoto.
