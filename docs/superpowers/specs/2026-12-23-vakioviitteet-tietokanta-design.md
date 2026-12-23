# Vakioviitteet ja tietokanta

Päivitetty 23.12.2026. Tila: hyväksytty 23.12.2026.

Tehdään [nimien vaihdon](2026-12-23-nimet-design.md) jälkeen, versio 2.0.0. Tässä käytetään uusia nimiä: Maksulinkit, Kirjanpito ja Maksuvalvonta. Koodissa Maksuvalvonta on edelleen `taxman`.

## Tarkoitus

Vakioviite syntyy nyt sivutuotteena: se kirjoitetaan maksulinkin lomakkeelle, ja Maksuvalvonta päättelee tapahtumat tallennetuista linkeistä. Tästä seuraa ongelmia:

- Saman viitteen linkit ovat aina sama tapahtuma. Rahastonhoitaja vahvisti 23.12.2026, että **samaa vakioviitettä voi käyttää uuteen tapahtumaan seuraavana vuonna**. Nyt vuodet sulautuisivat yhdeksi: hinnat sekoittuisivat, ja tarkistettu tapahtuma avautuisi uudelleen. Tämä korvaa The Taxmanin specin lähtöoletuksen, jonka mukaan viitettä ei käytetä uudelleen.
- Tapahtuman nimi ja eräpäivä arvataan linkkien enemmistöstä ja myöhäisimmästä päivästä.
- Kun tapahtuman viimeinen linkki poistetaan, sen päätökset ja mäppäys katoavat, kun Maksuvalvonta seuraavan kerran avataan.
- Tallennetut linkit eivät siirry seuraavalle rahastonhoitajalle.

Vakioviitteille ja tapahtumille tulee oma sivu, josta muut työkalut ne saavat. Tiedot tallennetaan SQLite-tietokantaan. Tietokanta on myös pohja myöhemmälle perintätyökalulle, jonka saatavien pitää säilyä pudotettujen tiedostojen jälkeen.

Kirjanpito-ohjelma (Kitsas) antaa vakioviitteet edelleen. Tämä sivu on niiden luettelo sovelluksessa.

## Tavoitteet

- Vakioviite, tapahtuma ja maksulinkki ovat erillisiä asioita, ja kukin tieto on yhdessä paikassa.
- Maksulinkkiin valitaan tapahtuma. Nimi, päivät ja viite tulevat siitä.
- Sama vakioviite toimii vuodesta toiseen ilman, että maksut kohdistuvat väärään vuoteen.
- Vanhat tiedot siirtyvät tietokantaan kerralla ja automaattisesti.
- Seuraava rahastonhoitaja saa yhdessä tiedostossa asetukset, vakioviitteet, tapahtumat ja linkit.

## Ei tavoitteena

- Perintä, käännökset ja logiikan siirto Rustiin. Ne ovat omia töitään.
- Kitsas-integraatio ja viitenumeroiden luominen.
- Kirjanpidon laskennan, viitejaon tai tulosteiden muuttaminen.
- Tapahtumien hintaluettelo: hinnat tulevat edelleen tapahtuman linkeistä.
- Selainversion tietojen pysyvyys.
- Tietokannan salaus ja synkronointi koneiden välillä.

## Epäonnistumista, vaikka koodi toimisi

- Maksu kohdistuu automaattisesti väärän vuoden ilmoittautuneelle.
- Joku saa muistutuksen, vaikka on maksanut, koska maksu laskettiin saman viitteen toiseen tapahtumaan eikä siitä kerrottu.
- Tietoja katoaa siirrossa, tai epäonnistunut avaus näyttää tyhjältä sovellukselta.
- Pudotettujen tiedostojen sisältöä tai ilmoittautuneita päätyy tietokantaan muuten kuin rahastonhoitajan tekemänä päätöksenä.
- Siirtotiedostossa on ihmisten nimiä tai sähköposteja Maksuvalvonnasta.

## Rajoitteet

- Repon käytännöt ovat voimassa: domain on puhdasta (ei DOMia, kelloa eikä tallennusta), summat ovat sentteinä, viestit selitetään käyttöohjeessa ja testiaineisto on keksittyä.
- **Vain rahastonhoitajan tallentama säilyy:** lomakkeella tallennetut tiedot, napilla tehdyt päätökset ja itse muutettu mäppäys. Tiedostot, ilmoittautuneiden listat, maksajat ja tulokset ovat vain muistissa.
- Rustia lisätään vain tietokantasiltaan.

## Toteutustapa

### Mitä Maksulinkeissä valitaan

- **A. Valittu (rahastonhoitaja 23.12.2026): valitaan tapahtuma.** Saman tapahtuman linkit eivät voi olla ristiriidassa. Haittana tapahtuma pitää luoda ennen ensimmäistä linkkiä.
- B. Valitaan vain vakioviite, ja nimi ja päivät kirjoitetaan joka linkkiin. Nopeampi yksittäiselle linkille, mutta sovellus joutuisi arvaamaan, minkä vuoden tapahtumaan linkki kuuluu.

### Miten SQLiteä käytetään

- **A. Valittu: oma pieni Rust-silta (`rusqlite`, `bundled`).** Kaksi komentoa: luku ja joukko kirjoituksia yhdessä transaktiossa. SQL, skeema ja muu logiikka ovat TypeScriptissä. Haittana noin sata riviä omaa Rustia.
- B. `tauri-plugin-sql`. Hylätty: se käyttää yhteyspoolia eikä tarjoa transaktioita JavaScriptistä, joten usean muutoksen tallennus voisi jäädä puolitiehen.
- C. SQLite WebAssemblynä. Hylätty: koko tiedosto kirjoitettaisiin joka muutoksella, ja CSP:tä pitäisi löysätä.

## 1. Tietomalli

```
Vakioviite 1 ──< Tapahtuma 1 ──< Maksulinkki
           1 ──────────────────< Maksulinkki   (tulo ilman tapahtumaa, esim. jäsenmaksut)
                Tapahtuma 1 ──< Päätös
                          1 ─── Mäppäys
```

| Taulu | Kentät |
|---|---|
| `settings` | yksi rivi: nykyinen `Settings` JSONina |
| `standard_refs` | `reference` (avain, vain numerot ilman etunollia), `name`, `archived` |
| `events` | `id`, `reference`, `name`, `start`, `due`, `status` (`unchecked`/`checked`) |
| `links` | `id`, `event_id` tai `reference` tai ei kumpaakaan, `label`, `due`, `url`, `phone`, `amount_cents`, `locked`, `saved_at` |
| `decisions` | `event_id`, järjestys, `type`, `payment_id`, `registrant_id`, `note` |
| `mappings` | `event_id`, `FormMapping` JSONina |
| `used_payments` | `payment_id`, `event_id`: tarkistetussa tapahtumassa käytetty maksu ilman nimiä (ks. kohta 4) |
| `meta` | siirron tila (ks. kohta 6) |

- Linkin `url` tallennetaan sellaisena kuin se lähetettiin.
- `label` ja linkin oma `due` ovat käytössä vain, kun linkillä ei ole tapahtumaa. Poikkeus: siirrossa `label` säilyttää vanhan nimen, jos se erosi tapahtuman nimestä. Se näkyy silloin linkkilistassa pienellä.
- Päätökset ja mäppäykset ovat **tapahtuman** eivätkä viitteen alla.
- Teeman valinta (`mph-mode`) jää `localStorage`en: se on laitteen näyttöasetus ja tarvitaan ennen ensimmäistä piirtoa.

### Säännöt

- **Vakioviite:** kelvollinen viitenumero (`checkReference`), pakollinen nimi, jokainen numero vain kerran. Numeroa ei voi muuttaa, kun viitteellä on tapahtumia tai linkkejä. Poistaa voi vain viitteen, jolla ei ole kumpiakaan. Muut voi **arkistoida**: ne poistuvat valintalistasta, mutta maksut tunnistetaan yhä.
- **Tapahtuma:** nimi ja aloituspäivä ovat pakollisia, eräpäivä valinnainen, aloitus ≤ eräpäivä. Aloitus on oletuksena tänään. Saman vakioviitteen tapahtumilla pitää olla eri aloituspäivä: `Samalla vakioviitteellä on jo tapahtuma, joka alkaa samana päivänä.` Siirretyltä tapahtumalta aloitus voi puuttua. Se on silloin viitteen ensimmäinen tapahtuma, ja aloitus pyydetään, kun tapahtumaa muokataan.
- Tapahtuman viitettä ei voi vaihtaa, kun sillä on linkkejä, koska viite on jo lähetetyissä linkeissä.
- **Vakioviitteellä on joko tapahtumia tai suoria linkkejä.** Uutta suoraa linkkiä ei voi tehdä viitteelle, jolla on tapahtumia. Kun suoria linkkejä sisältävälle viitteelle lisätään ensimmäinen tapahtuma, ikkunassa on valinta `Liitä viitteen N linkkiä tähän tapahtumaan` (oletuksena pois). Jos suoria linkkejä jää, viitteen maksut ovat aina ehdotuksia (ks. kohta 4), koska maksusta ei näe, kummasta linkistä se tuli.
- **Tapahtuman poisto** poistaa myös sen linkit, päätökset, mäppäyksen ja käytettyjen maksujen tunnisteet. Vahvistuksessa kerrotaan määrät.
- **Linkin poisto** ei poista mitään muuta. **Kumoa** toimii kuten nyt.

## 2. Vakioviitteet-sivu

Reitti `#/viitteet`, kortti aloitusvalikossa. Oma sivu eikä sivupalkki, koska muutkin työkalut ovat sivuja ja ikkuna voi olla 400 px leveä.

```
Vakioviitteet                                   [+ Uusi vakioviite]

1834  Pikkujoulut                 [Muokkaa] [+ Uusi tapahtuma]
      Pikkujoulut 2027   1.11.–30.11.2027   2 linkkiä   Avoin
      Pikkujoulut 2026   1.11.–30.11.2026   2 linkkiä   Tarkistettu
1847  Jäsenmaksut                 [Muokkaa] [+ Uusi tapahtuma]
      Ei tapahtumia · 1 linkki

Arkistoidut (3)                                 [näytä]
```

- Viitteet ovat numerojärjestyksessä, tapahtumat uusin ensin.
- Tapahtumarivillä on **Muokkaa**, **Poista** ja **Tee maksulinkki**, joka avaa Maksulinkit tapahtuma valittuna.
- Tila näkyy vain luettavana. Se vaihdetaan Maksuvalvonnassa kuten nyt.
- Tyhjä sivu: `Ei vakioviitteitä. Lisää kirjanpito-ohjelman antama vakioviite, niin voit käyttää sitä maksulinkeissä.`

## 3. Maksulinkit

```
Myyntipaikka   [ Tapahtumat (12345)              ▾ ]
Maksun kohde   [ 1834 · Pikkujoulut 2027         ▾ ]  [+ Uusi]
               Viite 1834 · 1.11.–30.11.2027
Summa          [ 15,00 ] EUR
[x] Lukitse viesti
```

- **Maksun kohde** korvaa kentät Tapahtuma, Eräpäivä, Maksuohjeen aloituspäivä ja Vakioviite. Lista on ryhmitelty vakioviitteittäin:
  - avoimet tapahtumat;
  - *ilman tapahtumaa*, jos viitteellä ei ole tapahtumia: linkki kuuluu suoraan vakioviitteelle. Nimi on esitäytetty vakioviitteen nimellä, ja eräpäivä on valinnainen;
  - viimeisenä *Ilman vakioviitettä*: nimi ja eräpäivä kirjoitetaan itse, kuten nyt.
- Tarkistetut tapahtumat ja arkistoidut viitteet eivät ole listassa. Jos tallennettu linkki avataan sellaisesta, kohde näytetään merkinnällä *tarkistettu* tai *arkistoitu*.
- **+ Uusi** avaa ikkunan, jossa valitaan olemassa oleva vakioviite tai annetaan uusi ja täytetään tapahtuman tiedot. Tallennettu tapahtuma jää valituksi, ja lomakkeen muut kentät säilyvät.
- Maksuohjeen `{tapahtuma}`, `{erapaiva}` ja `{viite}` tulevat kohteesta. Pohjat eivät muutu, ja samoilla tiedoilla maksuohje on sama kuin ennen.
- Sama linkki (sama kohde ja `url`, ja ilman tapahtumaa myös sama nimi ja eräpäivä) siirtyy listan kärkeen eikä monistu.
- Linkkilistassa nimi, päivät ja tila tulevat tapahtumalta.

## 4. Maksuvalvonta

### Tapahtumat

- Tapahtumat luetaan tapahtumista eikä enää päätellä linkeistä (`groupEvents`). `TaxEvent` saa tunnisteen `id`, ja valinnat, ilmoittautumistiedostot, päätökset, mäppäykset ja tulokset käyttävät sitä viitteen sijaan.
- Hinnat, myyntipaikat ja `{linkki}` tulevat tapahtuman linkeistä kuten nyt.
- Estot: `Eräpäivä ei ole vielä mennyt.`, `Ei eräpäivää – lisää eräpäivä Vakioviitteissä.` ja uusi `Ei maksulinkkejä – tee tapahtumalle linkki, jotta hinta tiedetään.`
- **Sulje tarkistamatta:** jokaisella tarkistamattomalla tapahtumalla on listassa tämä toiminto, joka ei tarvitse tiedostoja, linkkejä eikä eräpäivää. Vahvistuksen jälkeen tapahtuman tila on tarkistettu ja sen päätökset poistetaan. Ilman tätä tapahtuma, jota ei voi valita, estäisi seuraavan vuoden automaattisen kohdistuksen.
- Varoitukset eri nimistä ja eräpäivistä sekä rivit `Ei vakioviitettä – ei voi tarkistaa.` poistuvat.
- Tapahtumat, joilla on sama viite, erotetaan nimellä ja aikavälillä kaikkialla, missä nyt näkyy viite.
- **Tunnettuja viitteitä** ovat kaikki luettelon vakioviitteet, myös arkistoidut ja ne, joilla ei ole tapahtumia. Maksu, jonka viite kuuluu vain muille kuin valituille, lasketaan huomautukseen `N maksua kuuluu tapahtumiin tai vakioviitteisiin, joita ei valittu.`

### Saman viitteen tapahtumat

Maksun **oma tapahtuma** on viitteen tapahtumista se, jonka aloitus on viimeisin maksupäivänä tai sitä ennen. Ennen ensimmäistä aloitusta tullut maksu kuuluu ensimmäiselle tapahtumalle. Jos viitteellä on yksi tapahtuma, kaikki toimii täsmälleen kuten nyt.

Myöhästynyt maksu voi tulla vasta, kun saman viitteen seuraava tapahtuma on jo alkanut. Siksi:

1. Maksu kohdistuu automaattisesti vain, jos nykyiset ehdot täyttyvät **ja** kaikki saman viitteen aiemmin alkaneet tapahtumat on tarkistettu **ja** viitteellä ei ole suoria linkkejä. Muuten se on ehdotus: `Samalla viitteellä on avoin tapahtuma <nimi> – tarkista, kumpaan maksu kuuluu.` tai `Viitteellä on myös linkkejä ilman tapahtumaa – tarkista, mistä maksu on.`
2. Jos maksun oma tapahtuma on valittu, mutta nimi sopii vähintään tasolla *todennäköinen* vain saman viitteen toiseen valittuun tapahtumaan, maksu ehdotetaan sinne nykyisen ristikohdistuksen tapaan. Syy: `Maksu tuli tapahtuman <nimi> aikana.`
3. Jos maksun omaa tapahtumaa ei ole valittu, mutta saman viitteen aiempi tapahtuma on, maksua verrataan aiemman tapahtuman maksamattomiin. Vähintään *heikko* osuma näytetään ehdotuksena samalla syyllä. Muuten maksu lasketaan valitsemattomiin.

Tapahtuman summissa maksu, jolla on oma viite, lasketaan vain omaan tapahtumaansa, ellei sitä ole kohdistettu päätöksellä toiseen. Kun viitteet ovat samat, vakaa järjestys on viite, aloitus, tunniste. Se ratkaisee myös ristiriitaiset päätökset.

### Päätösten elinkaari

Päätökset poistetaan, kun tapahtuma merkitään tarkistetuksi, kun ne poistetaan omalla napillaan tai kun tapahtuma poistetaan. Tarkistetuksi merkitseminen ja päätösten poisto tallennetaan yhdessä transaktiossa. Linkkien poisto ei enää vaikuta niihin.

**Käytetyt maksut.** Esimerkki: Matti maksaa vuoden 2026 lipun marraskuussa 2027, ja rahastonhoitaja liittää maksun vuoden 2026 tapahtumaan. Kun tapahtuma merkitään tarkistetuksi, päätös poistuu, ja sama maksu voisi kohdistua vuoden 2027 tapahtumaan. Sama koskee väärällä viitteellä tullutta maksua. Siksi:

- tarkistetuksi merkittäessä säilytetään **maksun tunniste ja tapahtuma** niistä kohdistetuista ja selvitetyistä maksuista, joiden oma tapahtuma ei ole tämä tai joiden oma tapahtuma ei selviä. Nimiä, ilmoittautuneen tunnistetta tai huomautusta ei säilytetä;
- myöhemmissä ajoissa näitä maksuja ei kohdisteta eikä ehdoteta muualle. Huomautus kertoo niistä: `N maksua on jo käytetty tarkistetuissa tapahtumissa: <nimet>.`;
- jos tapahtuma avataan uudelleen, sen tunnisteet poistetaan ja maksut ovat taas käytettävissä. Vahvistus kertoo tästä;
- maksun tunniste voi olla myös tiiviste (`op#…`, `mp#…`). Se säilytetään samalla tavalla.

## 5. Tietokanta

- Kehitysversio (`tauri dev`) käyttää omaa tiedostoa `kirstunvartija-dev.db`, joten kehitys ei koske oikeisiin tietoihin.
- Tiedosto `kirstunvartija.db` on sovelluksen paikallisessa tietokansiossa (`app_local_data_dir`). Windowsissa se ei siis synkronoidu verkkoprofiilin mukana.
- **Silta:** `db_select(sql, params)` ja `db_batch(statements)`. `db_batch` on yksi transaktio: joko kaikki tai ei mitään. Arvot annetaan aina parametreina.
- **Asetukset:** `foreign_keys=ON`, `secure_delete=ON` ja `journal_mode=DELETE`, jotta poistetut nimet eivät jää tiedostoon tai lokiin.
- **Skeeman versio** on `user_version`issa. Muutokset ajetaan järjestyksessä käynnistyksessä, kukin omassa transaktiossaan.
- **Muisti ja tallennus:** tiedot luetaan käynnistyksessä muistiin, joten näkymät pysyvät synkronisina. Jokainen muutos päivittää muistin ja menee järjestyksessä kirjoitusjonoon.
- **Kirjoitusvirhe** ei keskeytä työtä. Ylös tulee pysyvä huomautus, jossa on **Yritä uudelleen**: `Muutoksia ei voitu tallentaa. Älä sulje sovellusta, ennen kuin tallennus onnistuu.`
- **Avausvirhe** ei koskaan näytä ensimmäistä käynnistystä. Koko ikkunan viesti kertoo syyn ja tiedoston sijainnin:
  - `Tietokantaa ei voitu avata.`
  - `Sovellus on jo auki toisessa ikkunassa.` Tietokanta varataan yhdelle sovellukselle, koska toinen ikkuna kirjoittaisi vanhentuneen muistin päälle.
  - `Tiedot on tallennettu uudemmalla versiolla. Päivitä sovellus.`
  - `Tietokantaa ei löydy, vaikka se on ollut tällä koneella.` Näkyy, kun `localStorage`ssa on merkintä `mph-database-v1` mutta tiedosto puuttuu. Vaihtoehdot: **Yritä uudelleen** (kun varmuuskopio on palautettu paikalleen), **Palauta vanhat asetukset ja linkit** (jos ne ovat tallella, siirron ajankohdan tilassa) ja **Aloita alusta**.
- **Selain** (`npm run dev`) käyttää samaa rajapintaa ilman SQLiteä ja säilyttää tiedot vain välilehden ajan. Yläreunassa lukee `Esikatselu – tietoja ei tallenneta.` README ja wiki kertovat, että selainversio on vain kehitykseen.

## 6. Vanhojen tietojen siirto

Siirto tehdään työpöytäsovelluksessa käynnistyksessä. Periaate: siirtoa yritetään, kunnes se on varmistettu, eikä sitä koskaan ohiteta hiljaa. Tila on tietokannan `meta`-taulussa.

| Tietokanta | Vanhat tiedot | Mitä tehdään |
|---|---|---|
| uusi tai siirto kesken | on | tyhjennetään keskeneräinen ja siirretään |
| uusi | ei | ensimmäinen käynnistys, siirto merkitään valmiiksi |
| siirto kesken, rivit kirjoitettu | ei | viimeistellään siirto kirjoitetuilla riveillä |
| puuttuu, mutta `mph-database-v1` on | – | avausvirhe (ks. kohta 5) |
| siirto valmis | – | luetaan tietokanta ja viimeistellään siivous, jos se jäi kesken |

| Vanha | Uusi |
|---|---|
| Asetukset | `settings` sellaisenaan |
| Linkit, joilla on sama viite ja ainakin yhdellä eräpäivä | vakioviite ja yksi tapahtuma. Nimi, aloitus, eräpäivä ja tila päätellään kuten nyt (`groupEvents`) |
| Linkit, joilla on viite mutta ei yhtään eräpäivää | vakioviite, linkit suoraan sen alla |
| Linkit ilman viitettä | linkit ilman vakioviitettä |
| Päätökset ja mäppäykset viitteittäin | saman tapahtuman alle. Päätökset, joiden viitteellä ei ole enää yhtään linkkiä, jätetään pois, kuten nytkin |

- Vakioviitteen nimeksi tulee päätelty tapahtuman nimi. Rahastonhoitaja voi muuttaa sen.
- Jos vanhat linkit ovat kahdelta vuodelta, niistä tulee yksi tapahtuma. Sovellus ei arvaa jakoa.
- Tiedot kirjoitetaan yhdessä transaktiossa tilassa *kesken*. Sen jälkeen määrät luetaan takaisin ja verrataan, ja vasta sitten tila on *valmis*. Jos jokin epäonnistuu, vanhaan ei kosketa, avausvirhe kertoo siitä, ja seuraava käynnistys yrittää uudelleen.
- **Onnistuneen siirron jälkeen** `localStorage`en kirjoitetaan ensin `mph-database-v1`. Sitten `mph-taxman-v1` poistetaan, koska siinä on nimiä. Asetukset ja linkit jätetään vanhaan paikkaan varmuuskopioksi, eikä niitä enää päivitetä. Merkintä kirjoitetaan myös ensimmäisen käynnistyksen jälkeen, kun vanhoja tietoja ei ole.
- Siirron jälkeen näytetään, kunnes se kuitataan napilla **Selvä**: `Tiedot siirrettiin: N vakioviitettä, N tapahtumaa ja N linkkiä. Tarkista ne Vakioviitteissä.`
- **Tiedot, joita ei voi siirtää,** jätetään pois, ja sama ilmoitus kertoo niiden määrän ja vakioviitteet (rahastonhoitaja 23.12.2026): `N vanhaa tietoa ei voitu siirtää. Tarkista vakioviitteet: 1834, 1847.` Näitä ovat vioittuneet rivit sekä sellaisen viitteen päätökset ja mäppäys, josta ei tule tapahtumaa. Päätökset poistetaan vanhasta paikasta, joten niitä ei saa takaisin. Rivi, jonka viitettä ei voi lukea, vain lasketaan. Ilmoituksessa ei ole ihmisten nimiä.

## 7. Siirtotiedosto

Asetusten vienti laajenee: **Vie tiedot** tallentaa tiedoston `kirstunvartija-tiedot-<yhdistys>.json`. Se on nykyinen asetustiedosto versiona 4, ja siinä ovat lisäksi vakioviitteet, tapahtumat ja linkit tunnisteineen.

- Tiedostossa **ei ole** päätöksiä, mäppäyksiä eikä muuta Maksuvalvonnan aineistoa. Viennin yhteydessä kerrotaan, että mukana ovat linkeille ja tapahtumille kirjoitetut nimet.
- **Tuo tiedot** täyttää asetuslomakkeen kuten nyt. Kun asetukset tallennetaan, tiedoston uudet vakioviitteet, tapahtumat ja linkit lisätään samassa transaktiossa. Jo olemassa olevat säilyvät ennallaan. Vakioviite on sama, kun numero on sama. Tapahtuma on sama, kun tunniste on sama tai kun viite ja aloituspäivä ovat samat. Linkki on sama, kun tunniste on sama tai kun se on [sama linkki](#3-maksulinkit) samassa kohteessa. Uudet linkit liitetään olemassa olevaan tapahtumaan, joten yhtään linkkiä ei jää ilman paikkaa. Tulos kerrotaan: `Lisättiin N vakioviitettä, N tapahtumaa ja N linkkiä. N oli jo olemassa.`
- Tiedosto tarkistetaan kokonaan ennen lisäämistä. Virheellinen rivi jätetään pois ja lasketaan ilmoitukseen.
- Versiot 1–3 tuodaan edelleen. Niissä on vain asetukset.
- `.gitignore` estää myös uuden tiedostonimen.
- Täysi varmuuskopio on tietokantatiedoston kopio. Käyttöohje kertoo sijainnin ja sen, että keskeneräisissä päätöksissä on nimiä.

## 8. Testit ja dokumentit

- **Domain:** vakioviitteiden ja tapahtumien säännöt, tapahtumien muodostus, oma tapahtuma päivän mukaan, kaikki kolme saman viitteen sääntöä, suorat linkit ja käytetyt maksut (myös Matin esimerkki). Nykyiset täsmäytystestit menevät läpi samoilla odotuksilla, kun viitteellä on yksi tapahtuma.
- **Tietokanta:** skeema, luku, kirjoitus ja siirto ajetaan oikealla SQLitellä testeissä (`node:sqlite` muistissa). Siirto testataan myös vajailla ja rikkinäisillä vanhoilla tiedoilla ja keskeytettynä jokaisessa vaiheessa, ja jokainen käynnistyksen tila testataan.
- **Silta:** Rust-testi varmistaa, että virhe peruu koko joukon. CI ajaa sen.
- **Siirtotiedosto:** vienti ja tuonti takaisin, sama tiedosto kahdesti, sama tapahtuma eri tunnisteella, versiot 1–3, ei päätöksiä tiedostossa.
- **Kirjanpito:** `src/domain/bookkeeping/`-kansion laskenta ja testit eivät muutu.
- **Käyttöohje:** uusi osio Vakioviitteet. Maksulinkit, Maksuvalvonta, Tietosuoja, asetusten vienti ja vianmääritys päivitetään, ja kuvat otetaan uudelleen. `help-fixtures` tuottaa siirtotiedoston, joka tuodaan sovellukseen, linkkien `localStorage`en kirjoittamisen sijaan.
- **Wiki:** Architecture, Payment-Tracking, Settings, Testing, Development, Build-and-Release ja Glossary.
- **Hyväksymistesti:** rahastonhoitaja päivittää oman sovelluksensa, tarkistaa siirretyt tiedot ja ajaa yhden menneen tapahtuman Maksuvalvonnassa. Oikeita tiedostoja ei anneta kehitykseen. Ennen testiä kopioidaan tietokansio talteen.

## Rakentajan päätökset

Näitä rahastonhoitaja ei ole erikseen päättänyt:

- Tarkistuksen jälkeen säilytetään toiseen tapahtumaan käytettyjen maksujen tunnisteet ilman nimiä. Tämä tarkentaa The Taxmanin specin sääntöä, jonka mukaan tarkistetuksi merkitseminen poistaa kaikki päätökset.
- Tapahtumalla on yksi eräpäivä. Jos linkeillä oli eri eräpäiviä, siirrossa jää voimaan myöhäisin.
- Hinnat tulevat linkeistä, joten tapahtuma ilman linkkiä ei ole valittavissa.
- Sulje tarkistamatta -toiminto.
- Vakioviitteellä on joko tapahtumia tai suoria linkkejä.
- Vanhat asetukset ja linkit jäävät `localStorage`en varmuuskopioksi, mutta päätökset poistetaan sieltä.

## Rakentajalle jätetty

Tiedosto- ja moduulijako, taulujen tarkat SQL-tyypit ja indeksit, valintalistan toteutus (natiivi `select` riittää), ikkunoiden ulkoasu nykyisillä tyyleillä, kirjoitusjonon toteutus ja uusien viestien tarkka sanamuoto.

## Jatkokehitys

- Vakioviitteen nimi Kirjanpidon viitejaossa ja viitteen tunnistus vapaasta tekstistä ("1834 Matti Meikäläinen"). Luettelo vastaa The Taxmanin specissä avoimeksi jääneeseen kysymykseen siitä, mitkä viitteet ovat tunnettuja.
- Perintä: rahastonhoitajan tallentamat saatavat ja niiden poistosääntö.
- Käännökset. Käyttöohjeen englannin- ja ruotsinkielisen version kohdalla lukee "Not available yet".
