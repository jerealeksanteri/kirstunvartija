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

Raportti on myyntipaikan saldon tilikirja. Rivityypit (`Tyyppi`) oikean raportin perusteella:

| Tyyppi | Merkitys | Summa | Muuta |
|---|---|---|---|
| Toteutunut | maksu (myynti) | brutto, positiivinen | `Viesti` = vakioviite tai vapaa teksti; `Palkkio` ja `Nettosumma` ovat tietona, eikä niitä käytetä |
| Hyvitys | palautus asiakkaalle | negatiivinen | `Palkkio` tyhjä, `Viesti` vapaata tekstiä |
| Palkkiot vähennetty | päivän palkkiot yhteensä | negatiivinen | yksi rivi päivää kohden, `PSP-viite` = `<kauppiastunnus>-<vvvvkkpp>` |
| Maksu suunniteltu | tilitys pankkiin | negatiivinen (= −tilitys) | `Tilaustunnus/Viite` = pankin viite etunollalla, `Maksunumero`, `Suunniteltu maksupäivä`; saldo menee nollaan |
| Laskutettu saldon korotus | MobilePay laskuttaa negatiivisen saldon | positiivinen | ei tilitystä pankkiin; saldo menee nollaan |

Havainnot, joihin laskenta perustuu:
- `Saldo` on myyntipaikan juokseva saldo: jokaisen rivin saldo = edellisen rivin saldo + rivin `Summa`. Maksu suunniteltu ja Laskutettu saldon korotus vievät saldon nollaan.
- Nyt MobilePay tilittää päivittäin, mutta tilitysväli voi muuttua viikoksi tai kuukaudeksi. Siksi tilitykseen kuuluvat kaikki saman myyntipaikan rivit edellisen tilityksen jälkeen, eikä niitä ryhmitellä kirjauspäivän mukaan (ks. Tilitysten muodostus).
- Palkkio näkyy kahdesti: jokaisen Toteutunut-rivin `Palkkio`-sarakkeessa ja Palkkiot vähennetty -rivillä. Vain Palkkiot vähennetty -rivit vaikuttavat saldoon, ja vain niitä käytetään laskennassa. `Palkkio`- ja `Nettosumma`-sarakkeita ei lueta lainkaan, joten samaa palkkiota ei voi laskea kahdesti.
- Pankin viite on Maksu suunniteltu -rivin `Tilaustunnus/Viite`, kun välilyönnit ja etunollat poistetaan (`02000123450010801269` ↔ `2000 12345 00108 01269`).
- Päivämäärät ovat `vvvv-kk-pp` ja `Aika` `vvvv-kk-pp hh:mm:ss`.

## Asetukset

Nykyiset asetukset (yhdistys, myyntipaikat, korostusväri, maksuohjepohja) säilyvät. Uusi osio **Kirjanpito** on asetussivulla omana, oletuksena suljettuna osionaan (kuten maksuohjepohja). Se ei kuulu ensimmäisen käynnistyksen pakollisiin tietoihin. Osiossa on "Palauta oletukset", ja se viedään ja tuodaan asetustiedoston mukana (`version: 2`). Asetustiedoston versio 1 tuodaan edelleen, ja kirjanpito-osio saa silloin oletukset.

| Asetus | Oletus |
|---|---|
| Maksajan nimet (lista, yksi täsmäys riittää) | `VIPPS MOBILEPAY AS`, `VIPPS` |
| Tiliotteen selitys | `VIITESIIRTO` |
| Tilitysviitteen rakenne (säännöllinen lauseke, nimetty ryhmä `myyntipaikka`) | `^2000(?<myyntipaikka>\d{5,6})\d{3}\d{6}\d$` |
| Viitteiden vertailu: poista välilyönnit / poista etunollat | kyllä / kyllä |
| Rivityyppi: maksu | `Toteutunut` |
| Rivityyppi: hyvitys | `Hyvitys` |
| Rivityyppi: palkkiot | `Palkkiot vähennetty` |
| Rivityyppi: tilitys | `Maksu suunniteltu` |
| Rivityyppi: saldon korotus | `Laskutettu saldon korotus` |
| OP:n sarakkeet | ks. Lähdetiedostot |
| MobilePayn sarakkeet (vain käytetyt) | Myyntipaikka, MSN/MobilePay-lyhytnumero, Kirjauspäivä, Tyyppi, Summa, Saldo, Viesti, Tilaustunnus/Viite, Suunniteltu maksupäivä |

- Kentät ovat tavallisia tekstikenttiä. Listat (maksajan nimet) ovat tekstialueita, yksi arvo riviä kohden. *(Rakentajan päätös: harvoin muokattavia, joten erillinen listaeditori ei ole tarpeen.)*
- Säännöllinen lauseke tarkistetaan tallennettaessa. Virheellinen lauseke tai puuttuva ryhmä näytetään kenttävirheenä.
- Sarakenimet ja rivityypit verrataan tiedostoon trimmattuina ja kirjainkoosta välittämättä. Kaikkia OP:n sarakkeita ei käytetä laskentaan. Ne ovat asetuksissa, jotta tiedoston tunnistus ja virheilmoitukset ovat täsmällisiä.

## Bookkeeper's Helper

### Tiedostojen vastaanotto

- Näkymässä on pudotusalue ja "Valitse tiedostot" (useita kerralla). Tiedostoja voi lisätä ja poistaa yksitellen, ja tulokset lasketaan uudelleen joka muutoksella.
- Tiedoston tyyppi tunnistetaan otsikkorivistä. OP:n tiliote tunnistetaan OP:n sarakkeista ja MobilePay-raportti MobilePayn sarakkeista. Tiedostonimeen ei luoteta.
- Merkistö: UTF-8 (myös BOM), muuten Windows-1252. Erotin (`;` tai `,`) valitaan otsikkorivin perusteella. Lainausmerkit käsitellään CSV:n tavalliseen tapaan, koska Viesti- ja nimikentissä voi olla pilkkuja.
- Tiedostolistassa näkyy jokaisesta tiedostosta tyyppi ja rivimäärä, tiliotteesta kirjauspäivien aikaväli ja raporteista myyntipaikka ja kirjauspäivien aikaväli.
- Virheet näytetään tiedoston kohdalla selvällä suomella, eikä tiedostoa käytetä:
  - tuntematon tiedosto: luettelo sarakkeista, joita odotettiin, ja linkki asetuksiin
  - puuttuva sarake: sarakkeen nimi
  - lukukelvoton summa tai päivämäärä: rivinumero
- Tiliotteita voi olla kerrallaan yksi. Toinen tiliote korvaa ensimmäisen vasta, kun käyttäjä vahvistaa sen.
- Raporttien aikavälit saavat mennä päällekkäin. Täsmälleen samat rivit (kaikki sarakkeet samat) lasketaan kerran. Montako päällekkäistä riviä ohitettiin, kerrotaan.
- Desktopissa Tauri sieppaa tiedostojen pudotukset oletuksena. Ikkunan `dragDropEnabled` asetetaan `false`, jotta pudotusalue saa ne HTML-tapahtumina.
- Tiliotteen aikaväli voi olla mikä tahansa. Kuukausi näytetään kirjauspäivien perusteella. Jos tiliote kattaa useamman kuukauden, otsikossa näytetään aikaväli ja huomautus, eikä tiedostoa hylätä. *(Rakentajan päätös.)*
- Raportin tuntematon rivityyppi näytetään varoituksena tyypin, määrän ja summan kanssa. Rivejä ei lasketa mukaan, ja niiden päivän tilitys merkitään tarkistettavaksi.

### MobilePay-rivien tunnistus tiliotteelta

Rivi on MobilePay-tilitys, kun kaikki kolme täsmäävät:
1. viite (välilyönnit poistettuna) vastaa tilitysviitteen rakennetta,
2. selitys on asetettu selitys,
3. maksajan nimi alkaa jollakin asetetuista nimistä. Vertailussa ei huomioida kirjainkokoa, välilyöntejä eikä loppuvaa pilkkua, joten `VIPPS MOBILEPAY AS,` täsmää.

Jos viite vastaa rakennetta mutta selitys tai maksaja ei täsmää, rivi jää tiliotteelle, ja siitä näytetään varoitus: "Näyttää MobilePay-tilitykseltä, mutta maksaja on X. Jos MobilePay on vaihtanut nimeään, lisää nimi asetuksiin."

### Tilitysten muodostus raporteista

1. **Myyntipaikat erikseen.** Kaikkien raporttien rivit (päällekkäiset poistettuina) jaetaan myyntipaikoittain (`MSN/MobilePay-lyhytnumero`). Rivien järjestys säilyy: ensin tiedoston sisäinen järjestys, ja tiedostot liitetään toisiinsa kirjauspäivien mukaan.
2. **Järjestys saldoketjusta.** Myyntipaikan rivien järjestys varmistetaan saldoketjulla: jokaisen rivin `Saldo` = edellisen rivin `Saldo` + rivin `Summa`. Jos ketju toimii vain käänteisessä järjestyksessä (uusin ensin), rivit käännetään. Jos ketju katkeaa kummassakin järjestyksessä, näytetään virhe myyntipaikan ja rivinumeron kanssa, eikä myyntipaikan tilityksiä muodosteta arvaamalla. Erillisistä tiedostoista tulevien rivien kohdalla ketju katkeaa luonnollisesti, jos tiedostojen väliin jää aukko. Se näytetään samana virheenä.
3. **Jaksot.** Rivit jaetaan jaksoihin. Jakso päättyy Maksu suunniteltu- tai Laskutettu saldon korotus -riviin, ja seuraava jakso alkaa sen jälkeisestä rivistä. Jaksoon kuuluvat kaikki rivit edellisen jakson jälkeen, kirjauspäivistä riippumatta, joten päivä-, viikko- ja kuukausitilitys toimivat samalla tavalla.
4. **Tilitys** on jakso, joka päättyy Maksu suunniteltu -riviin. Sen tunniste on rivin `Tilaustunnus/Viite` ja summa −`Summa`. Jokaisesta tilityksestä lasketaan brutto (Toteutunut), hyvitykset (Hyvitys), palkkiot (Palkkiot vähennetty) ja netto.
5. **Sisäinen tarkistus:** jakson alkusaldo (ensimmäisen rivin saldo − summa) on 0, ja brutto + hyvitykset + palkkiot = tilityksen summa. Jos raportin aikaväli alkaa kesken tilitysjakson, alkusaldo ei ole 0. Tilitys merkitään silloin keskeneräiseksi: "Raportin aikaväli alkaa kesken tilityksen – laajenna aikaväliä taaksepäin." Muut poikkeamat näytetään varoituksena tilityksen kohdalla.

Laskutettu saldon korotus -riviin päättyvä jakso ei ole tilitys. Se näytetään tietona otsikolla "Jaksot ilman tilitystä", jos jakson kirjauspäivät osuvat tiliotteen aikavälille: "Hyvitykset ylittivät myynnin. MobilePay laskuttaa X € erikseen, eikä tästä jaksosta tule tilitystä. Kirjaa jakson rivit ja lasku käsin." Jakson brutto, hyvitykset, palkkiot ja korotus näytetään. *(Rakentajan päätös: harvinainen, joten ei automaattista kirjausehdotusta.)* Raportin viimeinen, päättymätön jakso (ei vielä tilitetty) näytetään samassa osiossa ilman korotusselitystä.

### Kuukausi ja tilitysten valinta

Tiliote määrää kuukauden. Mukaan otetaan täsmälleen ne tilitykset, jotka ovat tiliotteella (OP:n kirjauspäivän mukaan). Raporttien aikaväli voi olla väljempi.

- Tiliotteen rivi ja raportin tilitys yhdistetään vertaamalla viitettä asetetulla vertailusäännöllä (välilyönnit ja etunollat pois).
- Raporttien tilitykset, joita ei ole tiliotteella, näytetään tietona otsikolla "Ei tällä tiliotteella". Näytetään myyntipaikka, kirjauspäivä ja netto, ja oletuksena ne ovat suljettuna. Ne eivät ole virhe, eikä niitä lasketa summiin.
- Tiliotteen MobilePay-riville, jolle ei löydy tilitystä mistään raportista, näytetään virhe: "Tilitystä ei löydy raporteista. Raportin aikaväli on luultavasti liian kapea, tai myyntipaikan raportti puuttuu." Rivistä näytetään päivämäärä, summa, viite ja viitteestä luettu myyntipaikka. Rivi poistetaan silti puhdistetusta tiliotteesta, koska se on tunnistettu MobilePay-riviksi, ja siitä varoitetaan erikseen. *(Rakentajan päätös: rivi kirjataan joka tapauksessa MobilePay-tositteelle, kun raportti on saatu.)*

### Täsmäytys

Jokaiselle tiliotteen MobilePay-riville näytetään:

- OP:n kirjauspäivä, myyntipaikka, tilitysjakson kirjauspäivät (ensimmäinen–viimeinen), tiliotteen summa ja raportin tilitys
- tila:
  - **täsmää**, kun summat ovat samat sentilleen ja sisäinen tarkistus on kunnossa
  - **ero**, kun summat eroavat (molemmat summat ja erotus näytetään)
  - **tarkistettava**, kun sisäinen tarkistus ei mennyt läpi tai päivällä on tuntemattomia rivityyppejä
  - **ei raportissa**

### Puhdistettu tiliote

- MobilePay-rivit poistetaan alkuperäisen tiedoston tavuista. Kaikki muu (otsikko, muut rivit, merkistö, rivinvaihdot, lopun rivinvaihto) säilyy tavulleen.
- Latausnimi on `<alkuperäinen nimi>-ilman-mobilepay.csv`. Desktopissa tallennus käyttää tallennusdialogia (`saveFile`), selaimessa latausta.
- Painikkeen vieressä lukee, montako riviä poistettiin ja montako jäi.

### Summat myyntipaikoittain

Lasketaan vain tiliotteella olevista tilityksistä. Jokaiselle myyntipaikalle (raportin `MSN/MobilePay-lyhytnumero`; nimeksi Link Generatorin myyntipaikan nimi, jos numero löytyy sieltä, muuten raportin `Myyntipaikka`):

- myynti brutto, hyvitykset, palkkiot (Palkkiot vähennetty -rivien summa) ja netto (= tiliotteen MobilePay-rivien summa tälle myyntipaikalle)
- tilitysten määrä
- **viitejako**, kun myyntipaikalla on yksikin maksu, jonka Viesti on kelvollinen vakioviite (sama tarkistus kuin Link Generatorissa): taulukko, jossa viite, brutto ja maksujen määrä, sekä erillinen rivi **ilman viitettä** (tyhjä viesti tai vapaa teksti). Maksut ilman viitettä voi avata listaksi (kirjauspäivä, summa, viesti) selvittelyä varten.
- **hyvitykset** listana: kirjauspäivä ja summa. Hyvityksen viesti on vapaata tekstiä, joten hyvityksiä ei jaeta viitteille. Rahastonhoitaja kohdistaa ne Kitsaassa.
- Palkkioita ei jaeta viitteittäin.
- Nimiä tai puhelinnumeroita ei näytetä missään.
- Jokaisessa luvussa on kopiointipainike. Luvut näytetään suomalaisessa muodossa (`1 234,50`), mutta leikepöydälle kopioidaan `1234,50`, jotta luvun voi liittää Kitsaaseen.

### Siirtosaamiset (tammikuu)

Vuosi ratkaistaan **rivikohtaisesti**. Tiliotteella olevan tilityksen Toteutunut-, Hyvitys- ja Palkkiot vähennetty -rivi on edellisen vuoden myyntiä, kun rivin `Kirjauspäivä`n vuosi on aiempi kuin tilityksen OP-kirjauspäivän vuosi. Tilikausi on kalenterivuosi. Vuodenvaihteen yli ulottuva tilitys (esim. viikkotilitys 29.12.–4.1.) jakautuu siis kahteen osaan: joulukuun rivit siirtosaamisiin, tammikuun rivit kuukauden summiin.

- Edellisen vuoden rivit näytetään omassa osiossaan **Edellisen vuoden myynnit (siirtosaamiset)**. Osiossa on samat luvut kuin kuukauden summissa: myyntipaikoittain brutto, hyvitykset, palkkiot ja netto sekä viitejako.
- Nämä rivit **eivät** sisälly kuukauden summiin. Kuukauden summat ja siirtosaamisosio muodostavat yhdessä tiliotteen MobilePay-rivien summan, ja se näytetään täsmäytysrivinä.
- Palkkiot jaetaan vuosille Palkkiot vähennetty -rivien oman kirjauspäivän mukaan. Jos MobilePay siirtyy vähentämään palkkiot yhtenä rivinä tilitystä kohden, vuodenvaihteen yli ulottuvan tilityksen palkkiot menevät kokonaan tuon rivin vuodelle. Se hyväksytään, koska palkkioita ei lasketa kahdesta lähteestä.
- Logiikka on yleinen eikä sidottu tammikuuhun, mutta käytännössä se laukeaa vain tammikuussa.
- `Kirjauspäivä` on MobilePayn oma kirjauspäivä. *(Rakentajan päätös: aikavyöhykkeellä ei ole merkitystä, koska kirjauspäivä tulee valmiina raportista.)*

### Yhteenveto ("mitä tein")

Tulosten ylimpänä on aina tiivis yhteenveto:
- tiliote: kuukausi, rivejä yhteensä, MobilePay-rivejä poistettu N, jäljelle M
- tilitykset: X täsmää, Y ei täsmää, Z puuttuu raporteista
- raportit: K tilitystä ei tällä tiliotteella (tietona), P päällekkäistä riviä ohitettu
- varoitukset: tunnistamattomat maksajat, tuntemattomat rivityypit, päivät ilman tilitystä, hyvitykset

Värit ja ikonit erottavat tilat (ok / varoitus / virhe) niin, että tila näkyy myös ilman värejä. Sivun voi tulostaa tai tallentaa PDF:ksi tulostustyylillä. Tuloste ei sisällä henkilötietoja: ei maksajien nimiä eikä ilman viitettä -listan viestejä.

### Tila ja yksityisyys

- Tiedostojen sisältö ja tulokset elävät vain muistissa. Mitään ei kirjoiteta localStorageen, levylle (paitsi käyttäjän tallentama puhdistettu tiliote) tai konsoliin.
- "Tyhjennä" poistaa kaikki tiedostot ja tulokset. Kun käyttäjä poistuu työkalusta (reitti vaihtuu), tiedot tyhjennetään. Sivulla kerrotaan tästä yhdellä lauseella.
- Raportin henkilötietosarakkeita (Asiakkaan nimi, Asiakkaan puhelinnumero) ei lueta jäsennettyyn malliin lainkaan.

## Rakenne (rakentajan hienosäädettävissä)

- `src/domain/bookkeeping/`:
  - `csv.ts`: tavut → tekstiksi tunnistetulla merkistöllä, tietueet ja niiden tavualueet
  - `op-statement.ts`: tiliotteen jäsennys ja MobilePay-tunnistus
  - `mobilepay-report.ts`: raportin jäsennys ja duplikaattien poisto
  - `settlements.ts`: myyntipaikoittain jako, saldoketju, jaksot, tilitykset ja sisäinen tarkistus
  - `reconcile.ts`: tilitysten yhdistäminen tiliotteeseen, summat, viitejako ja siirtosaamiset
  - `clean.ts`: puhdistetun tiedoston tavut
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
  - hyvitys ja saldon korotus
  - tuntematon rivityyppi
  - puuttuva sarake
  - Windows-1252-tiliote
  - CRLF-rivinvaihdot ja tavutarkka puhdistus
  - tammikuun siirtosaamiset

## Avoimet asiat

- Tilitysviitteen rakenne on päätelty kolmesta esimerkkiviitteestä: kiinteä `2000`, myyntipaikka, `001`, päivä `ppkkvv` ja tarkiste. Rakenne on muokattavissa asetuksissa. Jos tunnistus ei toimi oikealla tiliotteella, asetus korjataan.
- Rivityyppien nimet ovat suomenkielisestä MobilePay-portaalista. Jos portaalin kieli tai nimet muuttuvat, ne korjataan asetuksissa.
