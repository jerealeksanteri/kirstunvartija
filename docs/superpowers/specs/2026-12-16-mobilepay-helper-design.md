# MobilePay Helper: sovellusvalikko ja Bookkeeper's Helper

Päivitetty 17.12.2026. Tila: hyväksytty.

## Tarkoitus

Yhdistyksen rahastonhoitaja tekee kirjanpidon kerran kuussa Kitsaassa. Pankki on OP. MobilePay tilittää jokaisen myyntipaikan myynnin pankkiin päivittäin, joten kuukauden tiliotteella on kymmeniä MobilePay-tilitysrivejä. Nyt ne poistetaan tiliotteelta käsin, ja jokaisen myyntipaikan brutto, palkkiot ja netto lasketaan käsin MobilePayn raporteista.

Sovellus nimetään uudelleen **MobilePay Helperiksi**, ja siihen tulee kaksi työkalua:

1. **Link Generator** – nykyinen maksulinkkityökalu, ennallaan.
2. **Bookkeeper's Helper** – uusi työkalu. Siihen pudotetaan kuun OP:n tiliote (CSV) ja myyntipaikkojen MobilePay-raportit (CSV). Työkalu
   - tekee tiliotteesta version, josta MobilePay-tilitykset on poistettu,
   - laskee myyntipaikoittaiset summat ja viitejaon,
   - täsmäyttää jokaisen tilityksen,
   - erottaa tammikuussa edellisen vuoden myynnit siirtosaamisia varten.

Rahastonhoitaja vaihtuu vuosittain. Työkalun pitää olla ymmärrettävä ilman ohjeita, ja sen pitää kertoa, mitä se teki.

## Tavoitteet

- Puhdistettu tiliote, jonka voi tuoda Kitsaaseen sellaisenaan. Muut rivit säilyvät tavulleen ennallaan.
- Valmiit luvut, joista rahastonhoitaja kirjaa Tuonti-tositteen käsin.
- Selvä raportti siitä, mitä poistettiin, mikä täsmäsi ja mikä ei.
- Kun sovellus ei tunnista jotain, se näyttää sen eikä arvaa.

## Ei tavoitteena

- **Kitsaan tietoja ei kopioida.** Ei tilejä, projekteja, tapahtumarekisteriä eikä myyntipaikkojen tulotilejä. Tilit ja projektit valitaan Kitsaassa.
- Ei suoraa vientiä Kitsaaseen. Rakenne sallii sen myöhemmin (ks. Rakenne).
- Ei matkalla olevia tilityksiä eikä vuodenvaihteen siirtoja käyttötililtä.
- Ei vanhojen tallennettujen tietojen siirtoa. Sovellus ei ole vielä käytössä.

## Epäonnistumista, vaikka koodi toimisi

- Tiliotteelta katoaa rivi, joka ei ollut MobilePay-tilitys, tai rivejä muuttuu. Se rikkoo Kitsaan tuonnin.
- Henkilötietoja (maksajien nimiä, puhelinnumeroita, viestejä) tallentuu levylle, localStorageen tai lokiin.
- Summa näyttää oikealta, vaikka osa riveistä jäi laskematta hiljaa, esimerkiksi tuntemattoman rivityypin tai puuttuvan sarakkeen vuoksi.

## Rajoitteet

- Julkinen repo. Koodiin, testeihin tai dokumentaatioon ei saa tulla yhdistyksen tunnistettavia tietoja: myyntipaikkojen numeroita, nimiä, IBANia tai MobilePayn kauppiastunnusta. Testiaineisto keksitään (esim. myyntipaikka 12345).
- Henkilötietoja sisältävät tiedostot käsitellään vain muistissa. Ne unohdetaan, kun työkalu tyhjennetään tai suljetaan. Ei verkkoyhteyksiä.
- Rahasummat lasketaan kokonaislukusentteinä, ei liukulukuina.
- Toimii sekä desktop-sovelluksessa (Tauri) että selaimessa (Vite-kehityspalvelin).

## Toteutustapa

Harkitut vaihtoehdot:

- **A. Valittu: sama sovellus, uusi työkalu omalle sivulleen.** Hash-reititys laajenee aloitusvalikolla ja työkalusivuilla, ja asetukset ovat yhteiset. Laskenta tehdään puhtaina, testattuina funktioina (`src/domain/bookkeeping/…`), ja näkymä on erikseen (`src/ui/bookkeeping/…`), kuten Link Generatorissa nyt.
- B. Erillinen sovellus. Hylätty: kaksi asennusta ja kaksi asetustiedostoa, eikä sovelluksia voisi käyttää yhdessä.
- C. Taulukkolaskentamakro tai skripti. Hylätty: ei ymmärrettävä ilman ohjeita, eikä se kerro, mitä teki.

## Uudelleennimeäminen

Tehdään ennen Bookkeeper's Helperiä omana vaiheenaan.

- Nimi on "MobilePay Helper" (`APP_NAME`, `productName`, README ja julkaisutekstit). Paketti on `mobilepay-helper`, Tauri-tunniste `io.github.jerealeksanteri.mobilepay-helper` ja Cargo-paketti `mobilepay-helper`.
- localStorage-avaimet saavat etuliitteen `mph-` (`mph-settings-v1`, `mph-saved-links-v1`, `mph-mode`). Vanhoja avaimia ei lueta.
- Asetustiedoston `app`-kenttä on `mobilepay-helper`. Vanhan `mobilepay-link-generator`-tiedoston tuonti hyväksytään edelleen, koska rakenne on yhteensopiva ja kirjanpito-osio saa oletukset.
- Versioksi tulee 1.0.0 (rakentajan päätös: uusi tuote). Vanha v3.0.0-luonnosjulkaisu poistetaan julkaisematta. GitHub-repo nimetään uudelleen `mobilepay-helper`:ksi. Nämä GitHub-toimet tehdään vasta käyttäjän luvalla.

## Navigointi

```
#/                   aloitusvalikko
#/linkit             Link Generator (nykyinen #/ -näkymä)
#/kirjanpito         Bookkeeper's Helper
#/asetukset          asetukset
#/asetukset/pohja    maksuohjepohja
```

- Ensimmäisellä käynnistyskerralla näytetään asetusten käyttöönottonäkymä kuten nyt. Kun asetukset tallennetaan, avautuu aloitusvalikko.
- Aloitusvalikossa on kaksi korttia: nimi, yhden lauseen kuvaus ja linkki. Sovellus avautuu aina valikkoon.
- Yläpalkki: logo/nimi vie valikkoon, ja nykyisen työkalun nimi näkyy palkissa. Teemavalinta ja Asetukset ovat ennallaan.

## Lähdetiedostot

### OP:n tiliote

Puolipisteellä eroteltu. Sarakkeet: Kirjauspäivä, Arvopäivä, Määrä EUROA, Laji, Selitys, Saaja/Maksaja, Saajan tilinumero ja pankin BIC, Viite, Viesti, Arkistointitunnus. Päivämäärät `pp.kk.vvvv`, summat `+0,9` / `-12,50`. Esimerkki MobilePay-tilityksestä (keksityin numeroin):

```
01.10.2026;30.09.2026;+0,9;710;VIITESIIRTO;VIPPS MOBILEPAY AS,; ;2000 12345 00130 09262; SEPA PIKASIIRTO  DABAFIHHXXX Maksajan viite: sp-100000-2000277-1 Alkuperäinen maksaja: Vipps MobilePay;2610015OPF00000901
```

### MobilePayn raportti (uusi muoto, 2026)

UTF-8 (mahdollisesti BOM), pilkulla eroteltu, desimaalierotin piste (`-133.60`). Kentät voivat olla lainausmerkeissä, ja lainausmerkeissä olevassa kentässä voi olla pilkkuja, lainausmerkkejä (`""`) ja rivinvaihtoja (RFC 4180). Yhdessä tiedostossa voi olla yksi tai useampi myyntipaikka (`Myyntipaikka`- ja `MSN/MobilePay-lyhytnumero`-sarakkeet). Sovellus tukee sekä yhtä yhteistä tiedostoa että myyntipaikkakohtaisia tiedostoja, myös sekaisin. Aikavälin voi valita vapaasti, esimerkiksi vuoden alusta tähän päivään. Sarakkeet:

Myyntipaikka, MSN/MobilePay-lyhytnumero, Maa, Maksuratkaisu, Aika, Kirjauspäivä, Tyyppi, Summa, Saldo, Palkkio, Nettosumma, Valuutta, Asiakkaan nimi, Asiakkaan puhelinnumero, Viesti, Kategoria, PSP-viite, Tilaustunnus/Viite, Maksunumero, Maksutili, Suunniteltu maksupäivä

`Viesti`-sarake on raportissa vain, jos raportti ladataan MobilePayn portaalista valinnalla **Henkilökohtaiset tiedot**. Ilman sitä viitejakoa ei voi tehdä. Jos sarake puuttuu, tiedosto hylätään viestillä, joka kertoo, miten raportti ladataan uudelleen (ks. Tiedostojen vastaanotto).

Raportti on myyntipaikan saldon tilikirja. Tunnetut rivityypit (`Tyyppi`), Vipps MobilePayn ohjeiden ja oikean raportin perusteella:

| Tyyppi | Merkitys | Summa | Muuta |
|---|---|---|---|
| Toteutunut | maksu (myynti) | brutto, positiivinen | `Viesti` = vakioviite tai vapaa teksti; `Palkkio` ja `Nettosumma` ovat rivikohtaista tietoa, eikä niitä käytetä |
| Hyvitys | palautus asiakkaalle | negatiivinen | `Viesti` vapaata tekstiä |
| Palkkiot vähennetty | päivän palkkiot yhteensä | negatiivinen | kerran päivässä |
| Maksu suunniteltu | tilitys pankkiin | negatiivinen (= −tilitys) | `Tilaustunnus/Viite` = tilitysviite, `Suunniteltu maksupäivä`; saldo palaa nollaan |
| Laskutettu saldon korotus | MobilePay laskuttaa negatiivisen saldon | positiivinen | ei tilitystä pankkiin |
| Hyvityslasku | MobilePayn hyvityslasku | ± | |
| Korjaus | MobilePayn korjaus | ± | |

Uusia tyyppejä voi tulla. Tuntematon tyyppi näytetään erikseen, mutta sen summa lasketaan mukaan tilityksen täsmäytykseen, koska se vaikuttaa saldoon.

Havainnot, joihin laskenta perustuu:
- `Saldo` on myyntipaikan juokseva saldo: jokaisen rivin saldo = edellisen rivin saldo + rivin `Summa`. Saldo palaa nollaan tilityksessä (Maksu suunniteltu).
- Tilitykseen kuuluvat kaikki saman myyntipaikan rivit edellisen Maksu suunniteltu -rivin jälkeen raportin järjestyksessä (Vipps MobilePayn virallinen tapa). Rivejä ei sidota kirjauspäivän perusteella. Edes päivittäinen tilitys ei ole aina yksi päivä: kun saldo on negatiivinen, tilityksiä ei synny, ja seuraava tilitys kattaa useita päiviä. Tilitysväli voi myös muuttua viikoksi tai kuukaudeksi.
- Tilityksen täsmäytys tehdään `Summa`-sarakkeella: tilityksen kaikkien muiden rivien summa = −(Maksu suunniteltu -rivin `Summa`).
- Palkkio näkyy kahdesti: rivikohtaisesti Toteutunut-rivin `Palkkio`-sarakkeessa ja kerran päivässä Palkkiot vähennetty -rivillä. Vain Palkkiot vähennetty -rivit vaikuttavat saldoon. Palkkiosumma (Kitsaassa palvelumaksutili) on Palkkiot vähennetty -rivien summa. `Palkkio`- ja `Nettosumma`-sarakkeita ei lueta lainkaan, joten samaa palkkiota ei voi laskea kahdesti.
- Tilitysviitteen oletusmuoto Suomessa on `02{myyntipaikka 8 numeroa}001{PP}{KK}{VV}{tarkiste}`, esim. `02000123450010801269`. Muotoa voi muokata MobilePayn yritysportaalissa. Pankin tiliotteella sama viite näkyy ilman etunollaa ja ryhmiteltynä (`2000 12345 00108 01269`).
- Päivämäärät ovat `vvvv-kk-pp` ja `Aika` `vvvv-kk-pp hh:mm:ss`.

## Asetukset

Nykyiset asetukset (yhdistys, myyntipaikat, korostusväri, maksuohjepohja) säilyvät. Uusi osio **Kirjanpito** on asetussivulla omana, oletuksena suljettuna osionaan (kuten maksuohjepohja). Se ei kuulu ensimmäisen käynnistyksen pakollisiin tietoihin. Osiossa on "Palauta oletukset", ja se viedään ja tuodaan asetustiedoston mukana (`version: 2`). Asetustiedoston versio 1 tuodaan edelleen, ja kirjanpito-osio saa silloin oletukset.

| Asetus | Oletus |
|---|---|
| Maksajan nimet (lista, yksi täsmäys riittää) | `VIPPS MOBILEPAY AS`, `VIPPS` |
| Tiliotteen selitys | `VIITESIIRTO` |
| Tilitysviitteen rakenne (säännöllinen lauseke; nimetty ryhmä `myyntipaikka` pakollinen, `paiva` (PPKKVV) valinnainen; verrataan viitteeseen, josta välilyönnit on poistettu, etunollan kanssa tai ilman) | `^0?2(?<myyntipaikka>\d{8})001(?<paiva>\d{6})\d$` |
| Viitteiden vertailu: poista välilyönnit / poista etunollat | kyllä / kyllä |
| Rivityyppi: maksu | `Toteutunut` |
| Rivityyppi: hyvitys | `Hyvitys` |
| Rivityyppi: palkkiot | `Palkkiot vähennetty` |
| Rivityyppi: tilitys | `Maksu suunniteltu` |
| Rivityyppi: saldon korotus | `Laskutettu saldon korotus` |
| Rivityyppi: hyvityslasku | `Hyvityslasku` |
| Rivityyppi: korjaus | `Korjaus` |
| OP:n sarakkeet | ks. Lähdetiedostot |
| MobilePayn sarakkeet (vain käytetyt) | Myyntipaikka, MSN/MobilePay-lyhytnumero, Kirjauspäivä, Tyyppi, Summa, Saldo, Viesti, Tilaustunnus/Viite, Suunniteltu maksupäivä |

- Kentät ovat tavallisia tekstikenttiä. Listat (maksajan nimet) ovat tekstialueita, yksi arvo riviä kohden. *(Rakentajan päätös: harvoin muokattavia, joten erillinen listaeditori ei ole tarpeen.)*
- Säännöllinen lauseke tarkistetaan tallennettaessa. Virheellinen lauseke tai puuttuva ryhmä näytetään kenttävirheenä. Ryhmästä `myyntipaikka` poistetaan etunollat ennen vertailua raportin lyhytnumeroon (`00012345` → `12345`).
- Sarakenimet ja rivityypit verrataan tiedostoon trimmattuina ja kirjainkoosta välittämättä. Kaikkia OP:n sarakkeita ei käytetä laskentaan. Ne ovat asetuksissa, jotta tiedoston tunnistus ja virheilmoitukset ovat täsmällisiä.

## Bookkeeper's Helper

### Tiedostojen vastaanotto

- Näkymässä on pudotusalue ja "Valitse tiedostot" (useita kerralla). Tiedostoja voi lisätä ja poistaa yksitellen, ja tulokset lasketaan uudelleen joka muutoksella.
- Tiedoston tyyppi tunnistetaan otsikkorivistä. OP:n tiliote tunnistetaan OP:n sarakkeista ja MobilePay-raportti MobilePayn sarakkeista. Tiedostonimeen ei luoteta.
- Merkistö: MobilePayn raportti on UTF-8 (myös BOM). OP:n tiliotteelle sallitaan lisäksi Windows-1252, koska sen merkistöä ei ole varmistettu. Erotin (`;` tai `,`) valitaan otsikkorivin perusteella. Lainausmerkit käsitellään RFC 4180:n mukaan: lainausmerkeissä olevassa kentässä voi olla pilkkuja, lainausmerkkejä ja rivinvaihtoja.
- Tiedostolistassa näkyy jokaisesta tiedostosta tyyppi ja rivimäärä, tiliotteesta kirjauspäivien aikaväli ja raporteista myyntipaikka ja kirjauspäivien aikaväli.
- Virheet näytetään tiedoston kohdalla selvällä suomella, eikä tiedostoa käytetä:
  - tuntematon tiedosto: luettelo sarakkeista, joita odotettiin, ja linkki asetuksiin
  - puuttuva sarake: sarakkeen nimi
  - raportista puuttuu `Viesti`: "Raportista puuttuu Viesti-sarake, joten maksuja ei voi jakaa vakioviitteille. Lataa raportti uudelleen MobilePayn portaalista ja valitse latauksessa Henkilökohtaiset tiedot." Tiedosto tunnistetaan silti MobilePay-raportiksi, jotta ohje osuu oikeaan tiedostoon.
  - lukukelvoton summa tai päivämäärä: rivinumero
- Tiliotteita voi olla kerrallaan yksi. Toinen tiliote korvaa ensimmäisen vasta, kun käyttäjä vahvistaa sen.
- Raporttien aikavälit saavat mennä päällekkäin. Täsmälleen samat rivit (kaikki sarakkeet samat) lasketaan kerran. Montako päällekkäistä riviä ohitettiin, kerrotaan.
- Desktopissa Tauri sieppaa tiedostojen pudotukset oletuksena. Ikkunan `dragDropEnabled` asetetaan `false`, jotta pudotusalue saa ne HTML-tapahtumina.
- Tiliotteen aikaväli voi olla mikä tahansa. Yhteenvedossa näytetään "Tiliotteen tapahtumat" ensimmäisestä viimeiseen kirjauspäivään (esim. "5.1.–30.1.2026"), ei "kuukausi", jottei koko kuukauden tiliotetta luule vajaaksi. Jos tiliote kattaa useamman kuukauden, näytetään lisäksi huomautus, eikä tiedostoa hylätä. *(Rakentajan päätös.)*
- Raportin tuntematon rivityyppi näytetään erikseen tyypin, määrän ja summan kanssa. Sen summa lasketaan mukaan tilityksen täsmäytykseen.

### MobilePay-rivien tunnistus tiliotteelta

Rivi on MobilePay-tilitys, kun kaikki kolme täsmäävät:
1. viite (välilyönnit poistettuna) vastaa tilitysviitteen rakennetta,
2. selitys on asetettu selitys,
3. maksajan nimi alkaa jollakin asetetuista nimistä. Vertailussa ei huomioida kirjainkokoa, välilyöntejä eikä loppuvaa pilkkua, joten `VIPPS MOBILEPAY AS,` täsmää.

Pelkkä nimi ei riitä. Esimerkiksi lähtevä maksu Vipps MobilePaylle (saldon korotuslaskun maksu) jää tiliotteelle, vaikka saajan nimi täsmää, koska sen viite ei vastaa tilitysviitteen rakennetta.

Jos viite vastaa rakennetta mutta selitys tai maksaja ei täsmää, rivi jää tiliotteelle, ja siitä näytetään varoitus: "Näyttää MobilePay-tilitykseltä, mutta maksaja on X. Jos MobilePay on vaihtanut nimeään, lisää nimi asetuksiin."

### Tilitysten muodostus raporteista

1. **Myyntipaikat erikseen.** Kaikkien raporttien rivit (päällekkäiset poistettuina) jaetaan myyntipaikoittain (`MSN/MobilePay-lyhytnumero`). Rivien järjestys säilyy: ensin tiedoston sisäinen järjestys, ja tiedostot liitetään toisiinsa kirjauspäivien mukaan.
2. **Järjestys saldoketjusta.** Myyntipaikan rivien järjestys varmistetaan saldoketjulla: jokaisen rivin `Saldo` = edellisen rivin `Saldo` + rivin `Summa`. Jos ketju toimii vain käänteisessä järjestyksessä (uusin ensin), rivit käännetään. Jos ketju katkeaa kummassakin järjestyksessä, näytetään virhe myyntipaikan ja rivinumeron kanssa, eikä myyntipaikan tilityksiä muodosteta arvaamalla. Erillisistä tiedostoista tulevien rivien kohdalla ketju katkeaa luonnollisesti, jos tiedostojen väliin jää aukko. Se näytetään samana virheenä.
3. **Tilitykset.** Tilitykseen kuuluvat kaikki rivit edellisen Maksu suunniteltu -rivin jälkeen, kyseinen Maksu suunniteltu -rivi mukaan lukien. Kirjauspäivillä ei ole merkitystä, joten päivä-, viikko- ja kuukausitilitys sekä negatiivisen saldon jälkeinen usean päivän tilitys toimivat samalla tavalla. Ainoastaan Maksu suunniteltu päättää tilityksen. Myös Laskutettu saldon korotus, Hyvityslasku, Korjaus ja tuntemattomat tyypit ovat tavallisia rivejä seuraavassa tilityksessä.
4. Tilityksen tunniste on Maksu suunniteltu -rivin `Tilaustunnus/Viite` ja summa −`Summa`. Jokaisesta tilityksestä lasketaan brutto (Toteutunut), hyvitykset (Hyvitys), palkkiot (Palkkiot vähennetty), muut rivit tyypeittäin (saldon korotus, hyvityslasku, korjaus, tuntemattomat) ja netto = kaikkien muiden rivien `Summa` yhteensä.
5. **Vajaa ensimmäinen jakso.** Tilitysjakso alkaa aina nollasaldosta. Jos raportin ensimmäisen rivin `Saldo` − `Summa` ≠ 0, raportti alkaa keskeltä jaksoa, ja ensimmäiseltä tilitykseltä puuttuu rivejä. Sitä **ei näytetä täsmäytysvirheenä**. Tilitys saa oman tilan "Raportti alkaa kesken", sen lukuja ei lasketa summiin, ja puhdistetun tiliotteen ja tositerivien lataus estetään (ks. Latauksen ehto). Syy ja ohje kerrotaan samassa viestissä: "Myyntipaikan X raportti alkaa kesken tilitysjakson, joten tilitykseltä pp.kk.vvvv puuttuu rivejä. Puhdistettua tiliotetta ja tositerivejä ei voi ladata, ennen kuin lataat raportin, joka alkaa aikaisemmasta päivästä." Jos vajaa tilitys ei ole tiliotteella, siitä ei kerrota mitään, eikä se estä latausta.
6. **Sisäinen tarkistus** (täydelle tilitykselle): kaikkien muiden rivien `Summa` yhteensä = tilityksen summa. Poikkeama näytetään varoituksena tilityksen kohdalla.

Raportin viimeiset rivit viimeisen Maksu suunniteltu -rivin jälkeen ovat vielä tilittämättä. Ne näytetään tietona otsikolla "Tilittämättä", jos niiden kirjauspäivät osuvat tiliotteen aikavälille. Jos tilityksessä on Laskutettu saldon korotus -rivi, sen kohdalla kerrotaan: "Saldo oli negatiivinen, ja MobilePay laskuttaa X € erikseen. Kirjaa lasku sen maksun yhteydessä." *(Rakentajan päätös: harvinainen, joten ei automaattista kirjausehdotusta.)*

### Kuukausi ja tilitysten valinta

Tiliote määrää kuukauden. Mukaan otetaan täsmälleen ne tilitykset, jotka ovat tiliotteella (OP:n kirjauspäivän mukaan). Raporttien aikaväli voi olla väljempi.

- Tiliotteen rivi ja raportin tilitys yhdistetään vertaamalla viitettä asetetulla vertailusäännöllä (välilyönnit ja etunollat pois).
- Raporttien tilitykset, joita ei ole tiliotteella, näytetään tietona otsikolla "Tilitykset muilta kuukausilta, ei vaikutusta". Näytetään myyntipaikka, kirjauspäivä ja netto, ja oletuksena ne ovat suljettuna. Ne eivät ole virhe, eikä niitä lasketa summiin.
- Tiliotteen MobilePay-riville, jolle ei löydy tilitystä mistään raportista, näytetään virhe, jossa on tilitysviitteestä luettu myyntipaikan numero ja tilityspäivä, esim. "Tiliotteella on myyntipaikan 12345 tilitys 30.9.2026, jota ei löydy raporteista. Lataa myyntipaikan 12345 raportti, joka kattaa tämän päivän." Näin näkee heti, puuttuuko koko myyntipaikan raportti vai alkaako se liian myöhään. Rivistä näytetään lisäksi OP:n kirjauspäivä, summa ja viite. Koska rivillä ei ole vastaavaa tositeriviä, puhdistetun tiliotteen ja tositerivien lataus estetään, kunnes raportti on lisätty (ks. Latauksen ehto).

### Täsmäytys

Jokaiselle tiliotteen MobilePay-riville näytetään:

- OP:n kirjauspäivä, myyntipaikka, tilitysjakson kirjauspäivät (ensimmäinen–viimeinen), tiliotteen summa ja raportin tilitys
- tila:
  - **täsmää**, kun summat ovat samat sentilleen ja sisäinen tarkistus on kunnossa
  - **ero**, kun summat eroavat (molemmat summat ja erotus näytetään)
  - **tarkistettava**, kun sisäinen tarkistus ei mennyt läpi
  - **ei raportissa**
  - **raportti alkaa kesken** (ks. Tilitysten muodostus, kohta 5). Tämä ei ole täsmäytysvirhe vaan ohje ladata laajempi raportti, ja se näytetään neutraalina, ei punaisena.
- Tuntematon rivityyppi ei muuta täsmäytyksen tilaa. Se näytetään huomautuksena tilityksen kohdalla ja merkitään kirjanpidossa toimenpidettä vaativaksi (ks. Tositerivit).

### Puhdistettu tiliote

- MobilePay-rivit poistetaan alkuperäisen tiedoston tavuista. Kaikki muu (otsikko, muut rivit, merkistö, rivinvaihdot, lopun rivinvaihto) säilyy tavulleen.
- Latausnimi on `<alkuperäinen nimi>-ilman-mobilepay.csv`. Desktopissa tallennus käyttää tallennusdialogia (`saveFile`), selaimessa latausta.
- Painikkeen vieressä lukee, montako riviä poistettiin ja montako jäi.

### Latauksen ehto

Tiliotteelta ei saa poistaa yhtään MobilePay-riviä ilman vastaavaa tositeriviä. Siksi on yleinen sääntö:

> Tiliotteelta poistettujen MobilePay-rivien summa = tositerivien Pankki- ja Netto (siirtosaamisia vastaan) -rivien summa kaikkien myyntipaikkojen yli (debet − kredit).

- Jos ehto ei täyty, puhdistetun tiliotteen lataus, tositerivit (taulukot ja kopiointipainikkeet) ja tositteiden liitteet estetään. Täsmäytys, summat ja yhteenveto näkyvät edelleen, jotta syyn voi selvittää.
- Estetyn latauksen kohdalla kerrotaan aina syy ja korjausohje samassa viestissä. Syyt tilityksen tilan mukaan:
  - **raportti alkaa kesken:** viesti Tilitysten muodostuksen kohdasta 5
  - **ei raportissa:** "Tiliotteella on myyntipaikan 12345 tilitys 30.9.2026, jota ei löydy raporteista. Lataa myyntipaikan 12345 raportti, joka kattaa tämän päivän."
  - **ero** tai **tarkistettava:** "Myyntipaikan 12345 tilityksen 30.9.2026 summa raportissa (X €) ei vastaa tiliotetta (Y €). Selvitä ero ennen latausta."
- Kaikissa viesteissä myyntipaikan numero ja tilityspäivä luetaan tiliotteen tilitysviitteestä (ryhmät `myyntipaikka` ja `paiva`). Kun myyntipaikan nimi on tiedossa (Link Generatorin myyntipaikoista tai jostain saman myyntipaikan raportista), viestissä näytetään nimi ja numero, esim. "Esimerkki – Tapahtumat (12345)"; pelkkä numero vain, kun nimeä ei ole saatavilla. Jos asetettu rakenne ei sisällä `paiva`-ryhmää, käytetään OP:n kirjauspäivää. Viestien yläpuolella lukee "Puhdistettua tiliotetta ja tositerivejä ei voi ladata:", joten syy ja esto ovat samassa viestissä.
  - muu syy (yleinen tarkistus): "Tiliotteelta poistettavien MobilePay-rivien summa (X €) ei vastaa tositerivien nettosummaa (Y €). Puhdistettua tiliotetta ja tositerivejä ei voi ladata."
- Sääntö tarkistetaan laskennan lopussa riippumatta siitä, mistä ero johtuu. Se toimii viimeisenä varmistuksena myös virheille, joita yksittäiset tilat eivät tunnista.

### Tositteen liite

Jokaiselle myyntipaikalle on painike **Lataa tositteen liite**. Liite on CSV-tiedosto, joka liitetään myyntipaikan Tuonti-tositteeseen Kitsaassa alkuperäisen raportin sijaan, ja se sisältää täsmälleen tositteen taustan.

- **Sisältö:** MobilePayn raportin alkuperäinen otsikkorivi ja ne alkuperäiset rivit, jotka kuuluvat myyntipaikan tällä tiliotteella oleviin tilityksiin: kaikki tilityksen rivit eli maksut, hyvitykset, palkkiot, muut erät ja Maksu suunniteltu -rivi. Tammikuussa mukana ovat myös edellisen vuoden rivit, koska ne kuuluvat samaan tilitykseen.
- **Tavulleen muuttamaton:** jokainen rivi kopioidaan alkuperäisen tiedoston tavuista kaikkine sarakkeineen, myös nimi- ja puhelinsarakkeet. Niitä ei edelleenkään lueta laskentaan, ne vain kopioidaan. Merkistö, lainausmerkit ja rivinvaihdot säilyvät. BOM kopioidaan, jos otsikkorivin tiedostossa oli BOM. Jos rivillä ei ole rivinvaihtoa (tiedoston viimeinen rivi) ja sen perään tulee vielä rivejä, väliin lisätään saman tiedoston rivinvaihto.
- **Järjestys:** rivit ovat raportin omassa järjestyksessä. Jos myyntipaikan rivit tulevat useammasta raportista, tiedostot ovat samassa järjestyksessä kuin tilitysten muodostuksessa, ja päällekkäisistä raporteista jokainen rivi on mukana vain kerran.
- **Yhteinen tiedosto:** jos raportissa on useita myyntipaikkoja, liitteeseen tulevat vain tämän myyntipaikan rivit.
- **Eri muotoiset raportit:** jos myyntipaikan rivit tulevat raporteista, joiden otsikkorivit eroavat toisistaan tavutasolla, liitettä ei voi muodostaa. Painikkeen tilalla lukee: "Raportit ovat eri muodossa. Lataa myyntipaikan raportti yhtenä tiedostona, niin liite voidaan muodostaa." *(Rakentajan päätös: harvinainen, ei arvata.)*
- **Tiedostonimi:** `MobilePay_<myyntipaikan numero>_<tiliotteen ensimmäinen päivä>_<viimeinen päivä>.csv`, päivät muodossa `vvvv-kk-pp`, esim. `MobilePay_12345_2026-01-05_2026-01-30.csv`. *(Rakentajan päätös: alaviiva ajatusviivan sijaan, koska se toimii kaikissa käyttöjärjestelmissä.)*
- **Täsmäys:** liitteen rivien summat täsmäävät tositeriveihin. Liitteen muiden kuin Maksu suunniteltu -rivien `Summa` yhteensä = myyntipaikan Pankki- ja Netto (siirtosaamisia vastaan) -rivien summa, ja Maksu suunniteltu -rivien summa = −(tiliotteelta poistettujen tämän myyntipaikan rivien summa). Tästä tehdään testi.
- **Esto:** painike on pois käytöstä samoissa tilanteissa kuin puhdistetun tiliotteen lataus (ks. Latauksen ehto). Liitteiden tavuja ei muodosteta lainkaan, kun lataus on estetty.
- **Sijainti:** painike on myyntipaikan kortissa kohdassa "Summat myyntipaikoittain". Jos myyntipaikalla on rivejä vain edellisen vuoden osiossa, painike on siinä kortissa. Desktopissa tallennus käyttää tallennusdialogia, selaimessa latausta.
- Liite sisältää henkilötietoja (nimiä, puhelinnumeron osia), joten se tallennetaan vain käyttäjän pyynnöstä. Mitään ei tallenneta automaattisesti.

### Summat myyntipaikoittain

Lasketaan vain tiliotteella olevista tilityksistä. Jokaiselle myyntipaikalle (raportin `MSN/MobilePay-lyhytnumero`; nimeksi Link Generatorin myyntipaikan nimi, jos numero löytyy sieltä, muuten raportin `Myyntipaikka`):

- myynti brutto, hyvitykset, palkkiot (Palkkiot vähennetty -rivien summa), muut rivit tyypeittäin (saldon korotus, hyvityslasku, korjaus, tuntemattomat; vain jos niitä on) ja netto (= tiliotteen MobilePay-rivien summa tälle myyntipaikalle)
- tilitysten määrä
- **viitejako**, kun myyntipaikalla on yksikin maksu, jonka Viesti on kelvollinen vakioviite (sama tarkistus kuin Link Generatorissa): taulukko, jossa viite, brutto ja maksujen määrä, sekä erillinen rivi **ilman viitettä** (tyhjä viesti tai vapaa teksti). Maksut ilman viitettä voi avata listaksi (kirjauspäivä, summa, viesti) selvittelyä varten.
- **hyvitykset** listana: kirjauspäivä, summa ja viesti (viesti piilotetaan tulosteesta). Hyvitys on yleensä tietyn tapahtuman lipun palautus, mutta viesti on vapaata tekstiä, joten sovellus ei kohdista sitä viitteelle; rahastonhoitaja kirjaa sen samalle tilille ja projektille kuin alkuperäisen myynnin.
- Palkkioita ei jaeta viitteittäin.
- **Tositerivit**, joista Tuonti-tosite kirjataan. Ne täsmäävät aina: debet = kredit, ja netto = brutto − palkkiot + muut erät (hyvitykset ovat muita eriä).
  - Debet *Pankki*: netto. Siirtosaamisosiossa rivin nimi on *Netto (siirtosaamisia vastaan)*.
  - Debet *MobilePay-palkkiot*: palkkiot.
  - Kredit *Myynti*: brutto. Jos myyntipaikalla on viitejako, myynti on viitteittäin omilla riveillään, ja maksut ilman viitettä ovat omalla rivillään.
  - Jokainen hyvitys on oma rivinsä (`Hyvitys pp.kk.vvvv` ja viesti), jotta sen voi kirjata alkuperäisen tapahtuman tilille ja projektille. Korjaukset, saldon korotukset, hyvityslaskut ja tuntemattomat tyypit kootaan yhdeksi riviksi tyyppiä kohden. Kaikissa näissä on merkintä "valitse tili Kitsaassa". Negatiivinen erä on debet, positiivinen kredit.
  - Tuntemattoman tyypin rivi merkitään lisäksi toimenpidettä vaativaksi: "Tuntematon rivityyppi – selvitä, mitä se on, ennen kuin kirjaat."
  - Tilejä ei nimetä, koska tilikartta on Kitsaassa.
- Nimiä tai puhelinnumeroita ei näytetä missään.
- Jokaisessa luvussa on kopiointipainike. Luvut näytetään suomalaisessa muodossa (`1 234,50`), mutta leikepöydälle kopioidaan `1234,50`, jotta luvun voi liittää Kitsaaseen.

### Siirtosaamiset (tammikuu)

Vuosi ratkaistaan **rivikohtaisesti**. Tiliotteella olevan tilityksen Toteutunut-, Hyvitys- ja Palkkiot vähennetty -rivi on edellisen vuoden myyntiä, kun rivin `Kirjauspäivä`n vuosi on aiempi kuin tilityksen OP-kirjauspäivän vuosi. Tilikausi on kalenterivuosi. Vuodenvaihteen yli ulottuva tilitys (esim. viikkotilitys 29.12.–4.1.) jakautuu siis kahteen osaan: joulukuun rivit siirtosaamisiin, tammikuun rivit kuukauden summiin.

- Edellisen vuoden rivit näytetään omassa osiossaan **Edellisen vuoden myynnit (siirtosaamiset)**. Osiossa on samat luvut kuin kuukauden summissa: myyntipaikoittain brutto, hyvitykset, palkkiot, muut rivit ja netto sekä viitejako.
- Nämä rivit **eivät** sisälly kuukauden summiin. Kuukauden summat ja siirtosaamisosio muodostavat yhdessä tiliotteen MobilePay-rivien summan, ja se näytetään täsmäytysrivinä.
- Palkkiot jaetaan vuosille Palkkiot vähennetty -rivien oman kirjauspäivän mukaan. Jos MobilePay siirtyy vähentämään palkkiot yhtenä rivinä tilitystä kohden, vuodenvaihteen yli ulottuvan tilityksen palkkiot menevät kokonaan tuon rivin vuodelle. Se hyväksytään, koska palkkioita ei lasketa kahdesta lähteestä.
- Logiikka on yleinen eikä sidottu tammikuuhun, mutta käytännössä se laukeaa vain tammikuussa.
- `Kirjauspäivä` on MobilePayn oma kirjauspäivä. *(Rakentajan päätös: aikavyöhykkeellä ei ole merkitystä, koska kirjauspäivä tulee valmiina raportista.)*

### Yhteenveto ("mitä tein")

Tulosten ylimpänä on aina tiivis yhteenveto:
- tiliote: tapahtumien aikaväli, rivejä yhteensä, MobilePay-rivejä poistettu N, jäljelle M
- tilitykset: X täsmää, Y ei täsmää, Z puuttuu raporteista, W odottaa laajempaa raporttia (raportti alkaa kesken)
- raportit: "K tilitystä muilta kuukausilta, ei vaikutusta" (tietona), P päällekkäistä riviä ohitettu
- varoitukset: tunnistamattomat maksajat, saldon korotukset, tilittämättömät rivit, hyvitykset
- vaatii toimenpiteen: tuntemattomat rivityypit (tyyppi, määrä, summa)

Värit ja ikonit erottavat tilat (ok / varoitus / virhe) niin, että tila näkyy myös ilman värejä. Sivun voi tulostaa tai tallentaa PDF:ksi tulostustyylillä. Tuloste ei sisällä henkilötietoja: ei maksajien nimiä eikä ilman viitettä -listan viestejä.

### Tila ja yksityisyys

- Tiedostojen sisältö ja tulokset elävät vain muistissa. Mitään ei kirjoiteta localStorageen, levylle (paitsi käyttäjän tallentama puhdistettu tiliote) tai konsoliin.
- "Tyhjennä" poistaa kaikki tiedostot ja tulokset. Kun käyttäjä poistuu työkalusta (reitti vaihtuu), tiedot tyhjennetään. Poikkeus: käyttöohjeessa (`#/ohje`) käynti ei tyhjennä niitä. Sivulla kerrotaan tästä yhdellä lauseella.
- Raportin henkilötietosarakkeita (Asiakkaan nimi, Asiakkaan puhelinnumero) ei lueta jäsennettyyn malliin lainkaan.

## Rakenne (rakentajan hienosäädettävissä)

- `src/domain/bookkeeping/`:
  - `csv.ts`: tavut → tekstiksi tunnistetulla merkistöllä, tietueet ja niiden tavualueet
  - `op-statement.ts`: tiliotteen jäsennys ja MobilePay-tunnistus
  - `mobilepay-report.ts`: raportin jäsennys ja duplikaattien poisto
  - `settlements.ts`: myyntipaikoittain jako, saldoketju, jaksot, tilitykset ja sisäinen tarkistus
  - `reconcile.ts`: tilitysten yhdistäminen tiliotteeseen, summat, viitejako ja siirtosaamiset
  - `clean.ts`: puhdistetun tiedoston tavut
  - `attachment.ts`: myyntipaikan tositteen liitteen tavut alkuperäisistä raporttiriveistä
  - `settings.ts`: kirjanpito-asetusten tyypit, oletukset ja validointi
- Laskennan tulos on yksi rakenteinen olio, `BookkeepingResult`: tilitykset tiloineen, myyntipaikkojen summat, viitejaot, hyvitykset, siirtosaamiset, varoitukset ja puhdistetun tiliotteen tavut. Näkymä vain renderöi sen. Myöhempi Kitsas-vienti muuntaa saman olion tositeluonnoksiksi.
- `src/ui/bookkeeping/`: pudotusalue ja tiedostolista, yhteenveto, myyntipaikkakortit, täsmäytystaulukko.
- Testit (Vitest) keksityllä aineistolla. Mukaan tulevat ainakin:
  - kuunvaihteen tilitys
  - päivä-, viikko- ja kuukausitilitys samalla logiikalla
  - vuodenvaihteen yli ulottuva viikkotilitys, joka jakautuu rivikohtaisesti siirtosaamisiin ja tammikuuhun
  - palkkio lasketaan vain kerran: Toteutunut-rivien `Palkkio`-sarakkeen arvon muuttaminen ei muuta palkkiosummaa eikä täsmäytystä
  - saldoketju: uusin ensin -järjestys, katkennut ketju, raportti alkaa kesken jakson
  - yksi tiedosto useammalla myyntipaikalla, myyntipaikkakohtaiset tiedostot ja niiden yhdistelmä
  - UTF-8 BOM, desimaalipiste, lainausmerkeissä olevat pilkut ja `""`
  - päällekkäiset raportit
  - tuntematon maksaja
  - hyvitys, saldon korotus, hyvityslasku ja korjaus tilityksen sisällä
  - tuntematon rivityyppi lasketaan täsmäytykseen ja näytetään erikseen
  - negatiivisen saldon jälkeinen usean päivän tilitys päivittäisessä tilityksessä
  - raportti ilman Viesti-saraketta
  - raportti alkaa kesken jakson: oma tila, ei täsmäytysvirhe, ei summiin
  - tositerivit täsmäävät aina (debet = kredit) kaikilla rivityypeillä
  - lähtevä maksu Vipps MobilePaylle ilman tilitysviitettä jää tiliotteelle
  - tositteen liite: tavulleen alkuperäiset rivit vain tämän tiliotteen tilityksistä, yhteinen tiedosto suodatetaan myyntipaikalle, päällekkäiset rivit kerran, rivien summat täsmäävät tositeriveihin
  - latauksen ehto: poistettujen rivien summa = tositerivien netto; vajaa tilitys, puuttuva raportti, ero ja tarkistettava estävät latauksen syyn kanssa
  - tuntematon rivityyppi
  - puuttuva sarake
  - Windows-1252-tiliote
  - CRLF-rivinvaihdot ja tavutarkka puhdistus
  - tammikuun siirtosaamiset

## Myöhemmin (ei toteuteta nyt)

- **Tositerivien vienti Kitsaaseen tiedostona.** Kitsaan ohjeissa ei ole kuvattu rajapintaa, mutta Kitsas tuo kirjauksia CSV-tiedostosta (https://kitsas.fi/docs/kirjaus/tuonti/). Ohjeen esimerkissä on otsikkorivi `Tosite,Päivämäärä,Nro,Tili,Debet,Kredit,Selite`. Erottimeksi käy pilkku, puolipiste tai sarkain, ja päivämäärät `PP.KK.VVVV` tai ISO. Kaikki tiedoston kirjaukset tulevat samalle Tuonti-tyyppiselle tositteelle, joten yksi tiedosto tehtäisiin myyntipaikkaa kohden. Vienti vaatii tilinumerot, mikä on ristiriidassa nykyisen periaatteen kanssa, ettei Kitsaan tietoja kopioida. Ratkaistava silloin: annetaanko tilit viennin yhteydessä vai asetuksissa. Lisäksi tarkistettava, toimiiko CSV-tuonti Kitsaan pilviversiossa ja voiko tuonnissa liittää raportin. `BookkeepingResult`in tositerivit (`voucher`) ovat valmiiksi tällaisen viennin lähde.

## Avoimet asiat

- Tilitysviitteen oletusmuoto on Vipps MobilePayn ohjeen mukainen (`02` + myyntipaikka 8 numeroa + `001` + `PPKKVV` + tarkiste). Jos yhdistys muuttaa muotoa yritysportaalissa, asetus korjataan.
- Rivityyppien nimet ovat suomenkielisestä MobilePay-portaalista (Toteutunut on varmistettu oikeasta raportista; Hyvityslasku ja Korjaus ohjeesta). Jos portaalin kieli tai nimet muuttuvat, ne korjataan asetuksissa.
