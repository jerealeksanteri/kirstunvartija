# MobilePay Helper – käyttöohje

Tämä ohje on yhdistyksen rahastonhoitajalle. Sinun ei tarvitse olla avannut sovellusta aiemmin. Kuvissa ja esimerkeissä on keksityt tiedot: Esimerkkiyhdistys ry ja myyntipaikat 12345 Tapahtumat, 23456 Kioski ja 34567 Jäsenmaksut.

## Miksi tämä sovellus on olemassa?

MobilePay tilittää jokaisen myyntipaikan myynnin pankkiin erikseen, tavallisesti joka päivä. Siksi pankin tiliotteella on kuukaudessa kymmeniä MobilePay-rivejä. Riveistä ei näe, mitä myyntiä ne sisältävät.

Kirjanpidossa MobilePay-myynti kirjataan yleensä kerran kuussa myyntipaikoittain MobilePayn raportin perusteella: myynti brutto, palkkiot ja pankkiin tullut netto. Siksi tiliotteen päivittäiset MobilePay-rivit pitää poistaa ennen kuin tuot tiliotteen kirjanpitoon. Muuten sama raha kirjautuu kahteen kertaan.

Käsin tämä on monta vaihetta: rivien poistaminen, raporttien aikavälin sovittaminen tiliotteeseen, summien laskeminen, myynnin jakaminen viitteittäin ja täsmäyttäminen. Työ on hidasta, ja siinä tulee helposti virheitä. Kuunvaihde ja vuodenvaihde ovat erityisen hankalia.

Kirjanpito-ohjelma ei osaa suodattaa rivejä tuonnissa eikä lukea MobilePayn raporttia kirjauksiksi. Sovellus tekee työn mekaanisen osan:

- poistaa MobilePay-rivit tiliotteelta
- laskee tositerivit
- jakaa myynnin viitteittäin
- täsmäyttää jokaisen tilityksen
- erottaa vuodenvaihteen myynnit.

Kirjanpidollisia päätöksiä sovellus ei tee, eikä se tallenna mitään kirjanpito-ohjelmaan.

## Käytä omalla harkinnalla

> **Sovelluksen käyttö on vapaaehtoista.** Kirjanpidon voi tehdä myös käsin. Vaiheet on kerrottu lyhyesti kohdassa [Kirjanpito käsin](#kirjanpito-käsin).
>
> **Oikeaa toimintaa ei voida taata.** MobilePayn ja pankin tiedostomuodot voivat muuttua, ja sovelluksessa voi olla virheitä. Ohjelmisto toimitetaan sellaisenaan, ilman takuuta. Katso [lisenssi (MIT)](https://github.com/jerealeksanteri/mobilepay-helper/blob/main/LICENSE).
>
> **Vastuu kirjanpidosta on aina kirjanpitäjällä.** Tarkista tulokset omalla osaamisellasi ennen kuin kirjaat ne. Tee näin erityisesti ensimmäisillä käyttökerroilla ja silloin, kun MobilePayn tai pankin tiedostot ovat muuttuneet. Tarkistustapoja:
>
> - Käyttötilin saldo kirjanpidossa on sama kuin pankin saldo kuun lopussa.
> - Tositteen summat ovat samat kuin MobilePayn raportissa.
> - Tiliotteelta poistettujen rivien määrä ja summa ovat samat kuin sovelluksen yhteenvedossa.
>
> **Jos tulos näyttää oudolta, älä kirjaa sitä.** Tee se kuukausi käsin ja kerro ongelmasta [Issues-sivulla](https://github.com/jerealeksanteri/mobilepay-helper/issues). Älä liitä ilmoitukseen oikeita tiedostoja, nimiä tai tilinumeroita.

## Mikä MobilePay Helper on

MobilePay Helperissä on kaksi työkalua. Ne käyttävät samoja asetuksia.

- **[Link Generator](#link-generator)** tekee MobilePay-maksulinkin, QR-koodin ja maksuohjeen esimerkiksi tapahtuman ilmoittautuneille. Käytä sitä aina, kun pyydät maksuja.
- **[Bookkeeper's Helper](#bookkeepers-helper)** muuttaa kuukauden OP:n tiliotteen ja MobilePayn raportit kirjanpitoon sopivaksi aineistoksi. Käytä sitä kerran kuussa, kun teet kirjanpidon.

Sovellus avautuu aloitusvalikkoon. Siinä on kortit Link Generator, Bookkeeper's Helper ja Käyttöohje.

![Aloitusvalikko, jossa kortit Link Generator, Bookkeeper's Helper ja Käyttöohje](../public/ohje/aloitusvalikko.png)

Yläpalkissa on aina:

- sovelluksen nimi, joka vie takaisin aloitusvalikkoon
- teemavalinta: järjestelmän mukaan, vaalea tai tumma
- **Käyttöohje**, joka avaa tämän ohjeen
- **Asetukset**.

Työkalujen sivuilla on lisäksi linkki **Ohje**, joka vie suoraan kyseisen työkalun ohjeeseen. Kun siirryt Bookkeeper's Helperistä ohjeeseen ja takaisin, pudottamasi tiedostot ja tulokset ovat yhä näkyvissä.

Ohjeen voi tulostaa tai tallentaa PDF:ksi selaimen tai käyttöjärjestelmän tulostustoiminnolla.

## Ensimmäinen käynnistys ja asetukset

Kun avaat sovelluksen ensimmäisen kerran, näet Tervetuloa-sivun. Täytä yhdistyksen tiedot ja myyntipaikat ja valitse **Aloita käyttö**. Myöhemmin samat tiedot löytyvät yläpalkin kohdasta **Asetukset**. Tallenna muutokset painikkeella **Tallenna asetukset**.

Jos edellinen rahastonhoitaja on vienyt asetukset tiedostoon, valitse Tervetuloa-sivulla **Tuo asetukset**. Silloin kaikki on valmiina.

![Asetukset-sivu, jossa yhdistyksen tiedot ja kolme myyntipaikkaa](../public/ohje/asetukset.png)

### Yhdistys, myyntipaikat ja ulkoasu

- **Yhdistys:** yhdistyksen nimi, tilinumero IBAN-muodossa ja BIC (valinnainen, tarvitaan ulkomaisiin maksuihin). Nämä näkyvät maksuohjeessa tilisiirron tietoina. Sovellus tarkistaa tilinumeron tarkisteen.
- **MobilePay-myyntipaikat:** jokaiselle myyntipaikalle nimi ja lyhytnumero (5–6 numeroa). Lyhytnumerot löytyvät MobilePayn yritysportaalista. Lisää rivi painikkeella **Lisää myyntipaikka** ja poista roskakorikuvakkeella. Nimet näkyvät myös Bookkeeper's Helperissä.
- **Ulkoasu:** korostusväri näkyy painikkeissa ja maksuohjeen maksupainikkeessa. Vaalean ja tumman tilan vaihdat yläpalkista.

### Maksuohjepohja

Maksuohjepohja on valinnainen. Oletuspohja on suomeksi ja englanniksi, ja useimmille se riittää. Avaa osio, jos haluat muuttaa maksuohjeen tekstiä.

- Lisää kenttiä, kuten Tapahtuma, Summa tai Maksupainike, osion yläreunan painikkeilla.
- Merkintätavat on lueteltu tekstikentän alla. Esimerkiksi `# Otsikko` tekee otsikon ja `[ … ]` näyttää tekstin vain, jos sen kentillä on arvo.
- Esikatselu näyttää pohjan esimerkkimaksulla.
- **Palauta oletuspohja** palauttaa alkuperäisen tekstin.

Link Generatorin painike **Muokkaa pohjaa** avaa suoraan tämän osion.

### Kirjanpito-osio

Kirjanpito-osiossa ovat säännöt, joilla Bookkeeper's Helper tunnistaa MobilePay-rivit, sekä tiedostojen sarakkeiden nimet. Osio on valinnainen ja oletuksena suljettu. Oletusarvot sopivat OP:n tiliotteeseen ja MobilePayn raporttiin sellaisina kuin ne ovat nyt.

Muuta osiota vain, jos MobilePayn tai OP:n tiedostot muuttuvat. Merkkejä siitä:

- tiedostolista sanoo ”Tuntematon tiedosto” ja luettelee puuttuvat sarakkeet
- tiliotteen MobilePay-rivi jää tunnistamatta, koska MobilePay on vaihtanut nimeään
- raportissa on uusi rivityyppi.

Osion kentät:

- **Maksajan nimet:** nimet, joilla MobilePayn tilitykset näkyvät tiliotteella, yksi nimi riviä kohden.
- **Tiliotteen selitys:** tilitysrivin selitys tiliotteella.
- **Tilitysviitteen rakenne:** sääntö, josta tilitysrivin viite tunnistetaan. Älä muuta tätä, ellet tiedä tarkasti, mitä teet.
- **Poista välilyönnit** ja **Poista etunollat:** miten viitteitä verrataan.
- **Rivityypit:** MobilePayn raportin rivityyppien nimet.
- **OP:n tiliote** ja **MobilePayn raportti:** sarakkeiden nimet täsmälleen niin kuin ne ovat tiedoston ensimmäisellä rivillä.

**Palauta oletukset** palauttaa alkuperäiset arvot. Tallenna sen jälkeen.

### Asetusten vienti ja tuonti

Asetukset tallentuvat vain tälle koneelle. Selainversiossa ne tallentuvat vain tähän selaimeen. Kohdassa **Varmuuskopio** on kaksi painiketta:

- **Vie asetukset** tallentaa kaikki asetukset tiedostoon (esim. `mobilepay-asetukset-esimerkkiyhdistys-ry.json`).
- **Tuo asetukset** lukee tällaisen tiedoston. Tarkista tuodut tiedot ja tallenna ne.

**Kun rahastonhoitaja vaihtuu,** vie asetukset tiedostoon ja anna tiedosto seuraajalle. Seuraaja tuo sen omalla koneellaan. Tee sama, jos vaihdat konetta. Tallennetut maksulinkit eivät siirry asetustiedoston mukana.

## Link Generator

Link Generator tekee MobilePay-maksulinkin, QR-koodin ja maksuohjeen. Avaa se aloitusvalikosta.

![Link Generator, jossa valmis maksulinkki ja QR-koodi](../public/ohje/link-generator.png)

### Maksulinkin tekeminen

Täytä kohta **Maksun tiedot**:

1. **Myyntipaikka:** valitse myyntipaikka, jolle maksut menevät. Jos myyntipaikka ei ole listalla, valitse **Muu numero…** ja kirjoita lyhytnumero.
2. **Tapahtuma:** esimerkiksi Kevätjuhla. Nimi näkyy maksuohjeessa ja tallennettujen linkkien listassa.
3. **Summa** euroina, esimerkiksi 15 tai 12,50.
4. **Eräpäivä** (valinnainen).
5. **Vakioviite** (valinnainen): kirjanpito-ohjelman (esim. Kitsas) vakioviite, joka kertoo, mihin tapahtumaan maksu kuuluu. Sovellus tarkistaa viitteen tarkistenumeron.
6. **Lukitse viesti:** kun ruutu on valittu, maksaja ei voi muuttaa viitettä. Summaa lukitus ei koske.

**Käytä vakioviitettä aina, kun voit.** Viite kulkee maksun viestinä MobilePayn raporttiin, ja Bookkeeper's Helper jakaa myynnin sen perusteella tapahtumille. Maksut ilman viitettä jäävät riville ”Myynti ilman viitettä”, ja kohdistat ne itse. Jos myyntipaikan yhdessäkään maksussa ei ole viitettä, koko myynti on yhdellä rivillä ”Myynti”.

Kun tiedot ovat valmiit, **Yhteenveto** näyttää tilan Valmis, maksulinkin ja QR-koodin. Painikkeet:

- **Kopioi linkki** kopioi linkin leikepöydälle.
- **Testaa linkki** avaa linkin selaimessa. Tarkista, että summa ja viesti ovat oikein.
- **Lataa QR** tallentaa QR-koodin kuvana (PNG), esimerkiksi julisteeseen.
- **Tallenna** lisää linkin tallennettujen linkkien listaan.

Kohdasta **Tyhjennä** tyhjennät lomakkeen.

### Maksuohje ja sen kopioiminen sähköpostiin

Kohta **Maksuohje ilmoittautuneille** näyttää valmiin maksuohjeen. Siinä on maksupainike MobilePaylle ja tilisiirron tiedot. Oletuspohja on suomeksi ja englanniksi.

1. Valitse **Kopioi maksuohje**.
2. Liitä ohje sähköpostiin. Muotoilu, maksupainike ja tilitiedot säilyvät.

Valinnalla **Teksti** näet saman ohjeen pelkkänä tekstinä, esimerkiksi viestisovellusta varten. **Muokkaa pohjaa** vie [maksuohjepohjan](#maksuohjepohja) asetuksiin.

### Linkin tallentaminen ja avaaminen uudelleen

Tallennetut linkit näkyvät sivun alaosassa kohdassa **Tallennetut linkit**. Lista säilyy vain tällä koneella. Jokaisella rivillä on kolme painiketta:

- **Kopioi linkki**
- **Avaa lomakkeelle**: täyttää lomakkeen linkin tiedoilla, niin voit tehdä samanlaisen linkin uudelleen tai muuttaa sitä
- **Poista**. Jos poistit vahingossa, valitse ilmoituksesta **Kumoa**.

## Bookkeeper's Helper

Bookkeeper's Helper tekee kuukauden MobilePay-kirjanpidon mekaanisen osan. Tarvitset kaksi asiaa:

- kuukauden **OP:n tiliotteen** CSV-tiedostona
- **MobilePayn raportit** CSV-tiedostoina.

Sovellus tekee niistä:

- tiliotteen, josta MobilePay-tilitykset on poistettu, valmiina tuotavaksi kirjanpito-ohjelmaan
- myyntipaikoittaiset tositerivit, jotka kirjaat käsin
- jokaisen myyntipaikan tositteen liitteen
- täsmäytyksen jokaisesta tilityksestä.

Tiedostoja ei tallenneta. Sovellus unohtaa ne, kun poistut Bookkeeper's Helperistä (ohjeessa käynti ei tyhjennä niitä).

Alla on kuukauden työnkulku vaihe vaiheelta.

### 1. Lataa tiliote OP:sta

1. Kirjaudu OP:n verkkopankkiin ja avaa käyttötilin tapahtumat.
2. Valitse aikaväliksi koko kuukausi.
3. Lataa tapahtumat CSV-tiedostona.

**Älä avaa tiedostoa Excelissä ja tallenna sitä.** Excel muuttaa päivämääriä, summia ja viitteitä. Käytä tiedostoa sellaisenaan, raakatiedostona. Jos haluat katsoa sitä, avaa kopio äläkä tallenna sitä.

### 2. Lataa raportit MobilePaysta

1. Kirjaudu MobilePayn yritysportaaliin ja lataa myyntipaikkojen tilitysraportti CSV-muodossa.
2. **Valitse väljä aikaväli**, mieluiten vuoden alusta tähän päivään. Raportin pitää alkaa ennen kuukauden ensimmäistä tilitystä, koska kuun alun tilitykseen kuuluu edellisen kuun viimeisten päivien myyntiä. Liian väljä aikaväli ei haittaa: muut tilitykset näytetään vain tietona. Tammikuussa valitse alku edellisen vuoden puolelta, esimerkiksi joulukuun alusta.
3. **Valitse latauksessa Henkilökohtaiset tiedot.** Muuten raportista puuttuu Viesti-sarake, jossa vakioviite on, eikä myyntiä voi jakaa viitteittäin.
4. Lataa joko **yksi yhteinen tiedosto**, jossa ovat kaikki myyntipaikat, tai **yksi tiedosto myyntipaikkaa kohden**. Molemmat toimivat, myös sekaisin.

Tässäkään älä avaa ja tallenna tiedostoja Excelissä.

### 3. Pudota tiedostot sovellukseen

Avaa aloitusvalikosta Bookkeeper's Helper. Pudota tiliote ja raportit kohtaan **Pudota CSV-tiedostot tähän** tai valitse ne painikkeella **Valitse tiedostot**. Voit lisätä tiedostoja yksi kerrallaan tai kaikki kerralla.

![Tiedostolista, jossa luettu tiliote ja raportti](../public/ohje/kirjanpito-tiedostot.png)

Sovellus tunnistaa tiedoston tyypin sen sarakkeista, ei nimestä. Tiedostolistassa näet jokaisesta tiedostosta:

- **Luettu** (vihreä): tiedosto on käytössä. Perässä ovat tiedoston tyyppi, rivimäärä ja kirjauspäivien aikaväli, raporteista myös myyntipaikat.
- **Ei käytössä** (punainen): tiedostoa ei käytetä. Syy lukee tiedoston alla. Katso [Viestit ja niiden korjaaminen](#viestit-ja-niiden-korjaaminen).

Tiliotteita voi olla yksi kerrallaan. Poista tiedosto roskakorikuvakkeella. **Tyhjennä** poistaa kaikki tiedostot. Tulokset lasketaan uudelleen aina, kun lisäät tai poistat tiedoston.

### 4. Lue tulokset

Tulokset näkyvät tiedostolistan alla. Lue ne ylhäältä alas.

![Yhteenveto, jossa kaikki tilitykset täsmäävät](../public/ohje/kirjanpito-yhteenveto.png)

**Yhteenveto** kertoo, mitä sovellus teki:

- **Tiliotteen tapahtumat:** ensimmäinen ja viimeinen kirjauspäivä tiliotteella. Se alkaa usein vasta kuun ensimmäisen päivän jälkeen. Se on normaalia.
- **Rivejä yhteensä**, **Poistetaan (MobilePay)** ja **Jää tiliotteelle.**
- Tilitysten tilat, esimerkiksi ”10 täsmää”. Kaikkien pitäisi täsmätä.
- **Huomioitavaa** (harmaa laatikko): tietoa, joka ei vaadi toimia. Esimerkiksi ”2 tilitystä muilta kuukausilta, ei vaikutusta.” on normaali, kun raportin aikaväli on väljä.
- **Tarkista ennen kirjausta** (keltainen laatikko): asioita, jotka katsot kirjatessasi. Kuvan hyvitys ja kaksi riviä ”ei ole vielä tilitetty” ovat normaaleja. Hyvitys kirjataan omana rivinään, ja tilittämättömät rivit tulevat seuraavan kuun tiliotteelle.
- **Puhdistettua tiliotetta ja tositerivejä ei voi ladata** (punainen laatikko) tulee näkyviin vain, kun jokin estää latauksen. Laatikko kertoo syyn ja korjausohjeen.
- **Tulosta** tulostaa yhteenvedon ja tulokset. Tulosteessa ei näy maksajien nimiä eikä viestejä.

Jokaisen viestin selitys on kohdassa [Viestit ja niiden korjaaminen](#viestit-ja-niiden-korjaaminen).

**Täsmäytys** on taulukko tiliotteen jokaisesta MobilePay-rivistä. Siinä näkyvät OP:n kirjauspäivä, myyntipaikka, tilitysjakso, summa tiliotteella, summa raportissa, ero ja tila. Tilat on selitetty kohdassa [Täsmäytyksen tilat](#täsmäytyksen-tilat). Taulukon alla ovat tarvittaessa tilitykset muilta kuukausilta (avattava lista), tilittämättömät rivit ja tunnistamattomat rivit.

**Summat myyntipaikoittain** sisältää kortin jokaisesta myyntipaikasta, jolla on tilityksiä tällä tiliotteella:

![Kioskin kortti: summat ja tositerivit](../public/ohje/kirjanpito-myyntipaikka.png)

- **Myynti brutto**, **Hyvitykset**, **Palkkiot**, mahdolliset muut rivit, **Netto** ja **Tilityksiä**.
- **Tositerivit**, joista kirjaat tositteen (ks. [vaihe 6](#6-kirjaa-tositteet-ja-liitä-liitteet)).
- **Myynti viitteittäin**, jos yhdessäkin maksussa on kelvollinen vakioviite: brutto ja maksujen määrä viitteittäin sekä rivi **Ilman viitettä**. Valinnalla **Ilman viitettä – näytä maksut** näet ne maksut päivämäärineen ja viesteineen.
- **Hyvitykset**: jokainen hyvitys päivämäärineen ja viesteineen.
- **Lataa tositteen liite**.

Jokaisen luvun vieressä on kopiointipainike. Se kopioi luvun muodossa `1234,50`, jonka voit liittää kirjanpito-ohjelmaan.

Sivun lopussa on täsmäytysrivi, esimerkiksi ”Kuukauden netto 1 520,40 € = 1 520,40 €. Tiliotteen MobilePay-rivit yhteensä 1 520,40 €.” Luvut ovat aina samat, kun lataus on sallittu.

### 5. Lataa puhdistettu tiliote ja tuo se kirjanpitoon

1. Valitse yhteenvedossa **Lataa puhdistettu tiliote**. Painikkeen alla lukee, montako MobilePay-riviä poistettiin ja montako jäi.
2. Tiedoston nimi on alkuperäinen nimi ja pääte `-ilman-mobilepay.csv`, esimerkiksi `tiliote-ilman-mobilepay.csv`. Työpöytäsovelluksessa valitset tallennuspaikan, selaimessa tiedosto menee latauksiin.
3. Tuo tiedosto kirjanpito-ohjelmaan (esim. Kitsas) samalla tavalla kuin tavallisen tiliotteen.

Puhdistetussa tiliotteessa muut rivit ovat täsmälleen samat kuin alkuperäisessä. Vain MobilePay-tilitykset on poistettu.

### 6. Kirjaa tositteet ja liitä liitteet

Kirjaa jokaisesta myyntipaikan kortista yksi tosite kirjanpito-ohjelmaan (esim. Kitsaassa Tuonti-tosite tai muistiotosite). Kirjaa tositerivit sellaisinaan:

| Rivi | Puoli | Mitä se on |
|---|---|---|
| Pankki | debet | Netto eli pankkiin tullut raha. Tavallisesti se kirjataan pankkitilille. |
| MobilePay-palkkiot | debet | MobilePayn palkkiot. Kirjaa ne kulutilille kirjanpitäjän harkinnan mukaan, esimerkiksi palvelumaksuihin. |
| Myynti, viite `<viite>` | kredit | Vakioviitteen myynti brutto. Viite kertoo, mille tapahtumalle tai tilille myynti kuuluu. |
| Myynti ilman viitettä | kredit | Maksut, joissa ei ole kelvollista vakioviitettä. Rivi on mukana vain, kun myyntipaikalla on viitejako. Kohdista ne itse. |
| Myynti | kredit | Koko myynti brutto, kun myyntipaikalla ei ole viitejakoa. |
| Hyvitys `<päivä>` | debet | Asiakkaalle palautettu maksu. Merkintä ”valitse tili Kitsaassa”: kirjaa se samalle tilille ja kohteelle kuin alkuperäinen myynti. |
| muu rivityyppi | debet tai kredit | Esimerkiksi Laskutettu saldon korotus, Hyvityslasku tai Korjaus. Merkintä ”valitse tili Kitsaassa”: valitse tili itse. |

Tositteen alla lukee **Yhteensä (debet = kredit)**. Tosite on aina tasapainossa.

Valitse tositteen päivämäärä ja tilit yhdistyksesi käytännön mukaan. Sovellus ei tiedä tilikarttaa.

**Tositteen liite:** valitse kortissa **Lataa tositteen liite** ja liitä tiedosto tositteeseen. Liitteen nimi on esimerkiksi `MobilePay_12345_2026-12-02_2026-12-28.csv`. Siinä ovat MobilePayn raportin alkuperäiset rivit juuri niistä tilityksistä, jotka ovat tällä tiliotteella. Liitteen summat vastaavat tositeriviä. Liitteessä on maksajien nimiä, joten säilytä se vain kirjanpidon liitteenä.

### 7. Mitä jää tehtäväksi itse

Sovellus ei tee näitä:

- **Tilit ja kohteet (projektit):** valitset ne kirjanpito-ohjelmassa.
- **Maksut ilman viitettä ja hyvitykset:** katso kortin listoista, mihin tapahtumaan ne kuuluvat, ja kirjaa ne sen mukaan.
- **Käyttötilin saldon tarkistus:** kun tiliote ja tositteet on kirjattu, käyttötilin saldon kirjanpidossa pitää olla sama kuin pankin saldo kuun lopussa.

### Kirjanpito käsin

Näin teet kuukauden ilman sovellusta. Tee näin myös silloin, kun sovelluksen tulos näyttää oudolta.

1. **Poista MobilePay-rivit tiliotteelta.** Avaa tiliotteen kopio taulukkolaskentaohjelmassa ja poista rivit, joiden maksaja on Vipps MobilePay ja selitys viitesiirto. Laske poistettujen rivien määrä ja summa.
2. **Rajaa raportti.** Etsi MobilePayn raportista ne tilitykset (rivityyppi Maksu suunniteltu), jotka ovat tiliotteella. Tilitykseen kuuluvat kaikki myyntipaikan rivit edellisen tilityksen jälkeen.
3. **Laske summat myyntipaikoittain:** myynti brutto (Toteutunut), hyvitykset (Hyvitys), palkkiot (Palkkiot vähennetty) ja netto.
4. **Jaa myynti viitteittäin** maksujen Viesti-sarakkeen vakioviitteen mukaan.
5. **Kirjaa tosite** jokaisesta myyntipaikasta: pankki debet, palkkiot debet, myynti kredit.
6. **Täsmäytä:** tositteiden pankkirivien summa = tiliotteelta poistettujen rivien summa. Lopuksi käyttötilin saldo = pankin saldo kuun lopussa.

## Viestit ja niiden korjaaminen

Tässä ovat kaikki sovelluksen viestit. Lainausmerkeissä on teksti sellaisena kuin sovellus sen näyttää. Kohdat kuten `<myyntipaikka>` vaihtelevat. Useimmissa viesteissä myyntipaikka näkyy nimenä ja numerona, esimerkiksi ”Tapahtumat (12345)”, kun nimi on tiedossa. Osa viesteistä ja täsmäytystaulukko näyttävät vain numeron, ja ”ei ole vielä tilitetty” -viesti vain nimen.

Viestejä on kolmenlaisia:

- **Estot** (punainen): puhdistettua tiliotetta, tositerivejä ja liitteitä ei voi ladata, ennen kuin korjaat syyn.
- **Varoitukset** (keltainen): lataus onnistuu, mutta tarkista asia ennen kirjausta.
- **Huomautukset** (harmaa): tietoa, ei vaadi toimia.

### Tiedostolistan viestit

Useimmat näistä näkyvät tiedostolistassa tiedoston alla. Silloin tiedostoa ei käytetä.

#### Tuntematon tiedosto

**Sovellus näyttää:** ”Tuntematon tiedosto. Odotettiin OP:n tiliotetta tai MobilePayn raporttia. Puuttuvat sarakkeet: `<sarakkeet>`.” Perässä on linkki ”Tarkista sarakkeiden nimet asetuksista.”

**Mitä se tarkoittaa:** tiedoston ensimmäisellä rivillä ei ole niitä sarakkeita, joista sovellus tunnistaa tiliotteen tai raportin.

**Mitä teet:**

- Tarkista, että pudotit oikean tiedoston ja että se on CSV-tiedosto, ei Excel- tai PDF-tiedosto.
- Jos tiedosto on avattu ja tallennettu Excelissä, lataa se uudelleen pankista tai MobilePaysta.
- Jos MobilePay tai OP on muuttanut sarakkeiden nimiä, korjaa nimet kohdassa Asetukset → Kirjanpito. Katso [Sarakkeiden nimet ovat muuttuneet](#sarakkeiden-nimet-ovat-muuttuneet).

#### Raportista puuttuu Viesti-sarake

**Sovellus näyttää:** ”Raportista puuttuu Viesti-sarake, joten maksuja ei voi jakaa vakioviitteille. Lataa raportti uudelleen MobilePayn portaalista ja valitse latauksessa Henkilökohtaiset tiedot.”

**Mitä se tarkoittaa:** raportti on ladattu ilman henkilökohtaisia tietoja. Silloin siinä ei ole maksujen viestejä eli vakioviitteitä.

**Mitä teet:** lataa raportti uudelleen MobilePayn yritysportaalista ja valitse latauksessa **Henkilökohtaiset tiedot**. Poista vanha tiedosto listasta ja pudota uusi.

#### Tiedostosta puuttuu sarake

**Sovellus näyttää:** ”Tiliotteesta puuttuu sarake: `<sarake>`.” tai ”Raportista puuttuu sarake: `<sarake>`.”

**Mitä se tarkoittaa:** tiedosto tunnistettiin, mutta siitä puuttuu sarake, jota laskenta tarvitsee.

**Mitä teet:** lataa tiedosto uudelleen. Jos sarake on nimetty uudelleen, korjaa nimi kohdassa Asetukset → Kirjanpito.

#### Arvoa ei voi lukea

**Sovellus näyttää:** ”Tiliotteen sarakkeen "`<sarake>`" arvoa "`<arvo>`" ei voi lukea päivämääräksi (rivi `<rivi>`).” Sama viesti voi koskea raporttia (”Raportin sarakkeen …”) ja summaa (”… ei voi lukea summaksi …”).

**Mitä se tarkoittaa:** tiedoston rivillä on päivämäärä tai summa, joka ei ole odotetussa muodossa. Yleensä tiedosto on avattu ja tallennettu Excelissä, tai sitä on muokattu käsin.

**Mitä teet:** lataa tiedosto uudelleen pankista tai MobilePaysta äläkä tallenna sitä Excelissä.

#### Vain yksi tiliote kerrallaan

**Sovellus näyttää:** ”Vain yksi tiliote kerrallaan – poista toinen.”

Kun pudotat toisen tiliotteen, sovellus kysyy ensin: ”Korvataanko tiliote `<vanha>` tiedostolla `<uusi>`?” Jos hyväksyt, uusi tiliote korvaa vanhan.

**Mitä se tarkoittaa:** listassa on kaksi tiliotetta. Sovellus käsittelee kerrallaan yhden kuukauden tiliotteen.

**Mitä teet:** poista ylimääräinen tiliote roskakorikuvakkeella.

#### Tiedostoa ei voitu lukea

**Sovellus näyttää:** ”Tiedostoa ei voitu lukea CSV-tiedostona.” tai ilmoituksena ”Tiedostoa `<tiedosto>` ei voitu lukea.”

**Mitä se tarkoittaa:** tiedosto ei ole CSV-tiedosto, tai koneelta ei voitu lukea sitä.

**Mitä teet:** tarkista, että tiedosto on CSV-tiedosto ja että se aukeaa. Lataa se tarvittaessa uudelleen.

#### Lisää tiliote tai raportit

**Sovellus näyttää:** ”Lisää OP:n tiliote.” tai ”Lisää MobilePayn raportit.”

**Mitä se tarkoittaa:** viesti näkyy yhteenvedossa. Toinen tiedostotyyppi puuttuu vielä.

**Mitä teet:** pudota puuttuva tiedosto.

### Estot: lataus ei onnistu

Kun jokin näistä on voimassa, yhteenvedossa on punainen laatikko **”Puhdistettua tiliotetta ja tositerivejä ei voi ladata:”**. Sen alla on syy. Lataa puhdistettu tiliote -painike ja liitteiden painikkeet ovat pois käytöstä, ja myyntipaikan korteissa lukee ”Tositerivejä ei voi ladata – katso syy yhteenvedosta.” Täsmäytys ja summat näkyvät silti, jotta voit selvittää syyn.

![Estetty lataus, kun raportti alkaa kesken tilitysjakson](../public/ohje/kirjanpito-estetty.png)

#### Raportti alkaa kesken tilitysjakson

**Sovellus näyttää:** ”Myyntipaikan `<myyntipaikka>` raportti alkaa kesken tilitysjakson, joten tilitykseltä `<päivä>` puuttuu rivejä. Puhdistettua tiliotetta ja tositerivejä ei voi ladata, ennen kuin lataat raportin, joka alkaa aikaisemmasta päivästä.”

Sama tieto näkyy harmaassa laatikossa ”Raportti alkaa kesken tilitysjakson:”, tilana ”`<määrä>` odottaa laajempaa raporttia” ja täsmäytystaulukossa tilana ”Raportti alkaa kesken”.

**Mitä se tarkoittaa:** raportin aikaväli alkaa liian myöhään. Tiliotteella olevaan tilitykseen kuuluu myyntiä päiviltä ennen raportin alkua. Tämä ei ole virhe rahassa.

**Mitä teet:** lataa myyntipaikan raportti, joka alkaa aikaisemmasta päivästä, esimerkiksi vuoden alusta. Pudota se listaan. Vanhan raportin voi jättää listaan, koska päällekkäiset rivit lasketaan vain kerran.

#### Tilitystä ei löydy raporteista

**Sovellus näyttää:** ”Tiliotteella on myyntipaikan `<myyntipaikka>` tilitys `<päivä>`, jota ei löydy raporteista. Lataa myyntipaikan `<myyntipaikka>` raportti, joka kattaa tämän päivän.”

Täsmäytystaulukossa tila on ”Ei raportissa” ja yhteenvedossa ”`<määrä>` ilman raporttia”. Taulukossa näkyy myös rivin viite, jolla tilityksen löytää MobilePayn portaalista.

**Mitä se tarkoittaa:** tiliotteella on MobilePay-tilitys, mutta yhdessäkään raportissa ei ole sitä. Joko myyntipaikan raportti puuttuu kokonaan tai raportin aikaväli ei kata tilityspäivää.

**Mitä teet:**

- Lataa kyseisen myyntipaikan raportti, joka kattaa tilityspäivän, ja pudota se listaan.
- Jos samaan aikaan näkyy viesti ”Saldo ei täsmää …”, korjaa se ensin. Silloin raportti on luettu, mutta sen rivejä ei voitu käyttää.

#### Summa raportissa ei vastaa tiliotetta

**Sovellus näyttää:** ”Myyntipaikan `<myyntipaikka>` tilityksen `<päivä>` summa raportissa (`<summa>` €) ei vastaa tiliotetta (`<summa>` €). Selvitä ero ennen latausta.”

Täsmäytystaulukossa tila on ”Ero” tai ”Tarkistettava”, ja yhteenvedossa ”`<määrä>` summa eroaa” tai ”`<määrä>` tarkistettava”.

**Mitä se tarkoittaa:**

- **Ero:** raportin tilityksen summa on eri kuin tiliotteella.
- **Tarkistettava:** tilityksen summa on sama kuin tiliotteella, mutta raportin rivit eivät laske yhteen tilityksen summaksi.

Kumpaakaan ei pitäisi tapahtua aidoilla, muokkaamattomilla tiedostoilla.

**Mitä teet:**

- Lataa raportti uudelleen MobilePaysta äläkä avaa sitä Excelissä.
- Vertaa tilitystä MobilePayn portaalissa ja pankin tiliotteella.
- Jos ero ei selviä, älä kirjaa sovelluksen tuloksia. Tee kuukausi [käsin](#kirjanpito-käsin) ja kerro ongelmasta [Issues-sivulla](https://github.com/jerealeksanteri/mobilepay-helper/issues).

#### Saldo ei täsmää

**Sovellus näyttää:** ”Saldo ei täsmää rivillä `<rivi>` (tiedosto `<tiedosto>`) – tiedosto on muokattu tai rivejä puuttuu.”

**Mitä se tarkoittaa:** MobilePayn raportissa jokaisen rivin saldo on edellisen rivin saldo plus rivin summa. Sovellus päättelee tilitykset tästä ketjusta. Tällä rivillä ketju katkeaa. Raporttia on muokattu, se on suodatettu tai siitä puuttuu rivejä.

**Mitä teet:** lataa raportti uudelleen ilman suodatuksia. Älä poista rivejä äläkä tallenna tiedostoa Excelissä.

#### Raporttien väliin jää aukko

**Sovellus näyttää:** ”Saldo ei täsmää tiedostojen `<tiedosto>` ja `<tiedosto>` välillä – raporttien väliin jää aukko.”

**Mitä se tarkoittaa:** saman myyntipaikan raportit eivät jatku toisistaan. Niiden aikavälien väliin jää päiviä, joilta rivejä puuttuu.

**Mitä teet:** lataa yksi raportti, joka kattaa koko aikavälin, tai lisää raportti puuttuvalta ajalta.

#### Rivien järjestystä ei voi päätellä

**Sovellus näyttää:** ”Rivien järjestystä ei voi päätellä (tiedosto `<tiedosto>`) – lataa raportti uudelleen.”

**Mitä se tarkoittaa:** sovellus ei pysty päättelemään, onko raportti vanhin vai uusin rivi ensin. Näin käy harvoin, yleensä hyvin lyhyellä raportilla, jonka kaikki rivit ovat samalta päivältä.

**Mitä teet:** lataa raportti uudelleen väljemmällä aikavälillä.

#### Raportin rivejä ei voitu lukea

**Sovellus näyttää:** punaisen laatikon ”Raportin rivejä ei voitu lukea:” ja sen alla jonkin yllä olevista saldoviesteistä.

**Mitä se tarkoittaa:** yhden myyntipaikan raportissa on saldovirhe, mutta myyntipaikalla ei ole tilityksiä tällä tiliotteella. Lataus on silti sallittu.

**Mitä teet:** korjaa raportti, jos tarvitset sitä myöhemmin. Tämän kuun kirjanpitoon se ei vaikuta.

#### Poistettavien rivien summa ei vastaa tositerivejä

**Sovellus näyttää:** ”Tiliotteelta poistettavien MobilePay-rivien summa (`<summa>` €) ei vastaa tositerivien nettosummaa (`<summa>` €). Puhdistettua tiliotetta ja tositerivejä ei voi ladata.”

**Mitä se tarkoittaa:** tämä on sovelluksen viimeinen varmistus. Jokaisella tiliotteelta poistettavalla rivillä pitää olla vastine tositteilla. Viesti tulee vain, jos jokin muu tarkistus ei huomannut virhettä. Se viittaa sovelluksen virheeseen tai muuttuneeseen tiedostomuotoon.

**Mitä teet:** älä kirjaa tuloksia. Tee kuukausi [käsin](#kirjanpito-käsin) ja kerro ongelmasta [Issues-sivulla](https://github.com/jerealeksanteri/mobilepay-helper/issues).

### Varoitukset ja huomautukset

Nämä eivät estä latausta.

#### Tiliote kattaa useamman kuukauden

**Sovellus näyttää:** ”Tiliote kattaa useamman kuukauden. Tarkista, että tositteet kirjataan oikeille kuukausille.”

**Mitä se tarkoittaa:** tiliotteella on rivejä useammalta kuukaudelta.

**Mitä teet:** jos tarkoitit tehdä yhden kuukauden, lataa tiliote uudelleen yhdeltä kuukaudelta. Muuten kirjaa tositteet oikeille kuukausille.

#### Tilitykset muilta kuukausilta

**Sovellus näyttää:** ”`<määrä>` tilitystä muilta kuukausilta, ei vaikutusta.” Täsmäytyksen alla on avattava lista ”Tilitykset muilta kuukausilta (`<määrä>`), ei vaikutusta”.

**Mitä se tarkoittaa:** raporteissa on tilityksiä, jotka eivät ole tällä tiliotteella. Ne eivät ole mukana summissa. Tämä on normaalia, kun raportin aikaväli on väljä.

**Mitä teet:** ei mitään.

#### Päällekkäiset rivit

**Sovellus näyttää:** ”`<määrä>` päällekkäistä riviä ohitettu.”

**Mitä se tarkoittaa:** samat rivit ovat useammassa raportissa, koska raporttien aikavälit menevät päällekkäin. Sovellus laskee jokaisen rivin vain kerran.

**Mitä teet:** ei mitään.

#### Rivejä ei ole vielä tilitetty

**Sovellus näyttää:** ”Myyntipaikan `<myyntipaikka>` rivejä `<päivä>` – `<päivä>` ei ole vielä tilitetty.” Täsmäytyksen alla on otsikko ”Tilittämättä”.

**Mitä se tarkoittaa:** kuun viimeisten päivien myynti tilitetään pankkiin vasta seuraavassa kuussa. Nämä rivit eivät ole mukana summissa. Ne tulevat mukaan ensi kuussa.

**Mitä teet:** ei mitään. Tammikuussa katso myös [Tammikuu: edellisen vuoden myynnit](#tammikuu-edellisen-vuoden-myynnit).

#### Hyvitykset raporteissa

**Sovellus näyttää:** ”`<määrä>` hyvitystä raporteissa. Tarkista, että ne on kirjattu oikein.”

**Mitä se tarkoittaa:** joku on saanut rahansa takaisin, esimerkiksi peruttu lippu. Jokainen hyvitys on tositteella omana rivinään.

**Mitä teet:** kirjaa hyvitys samalle tilille ja kohteelle kuin alkuperäinen myynti. Kortin Hyvitykset-listassa näkyy maksun viesti, josta tapahtuman voi päätellä.

#### Saldon täydennys

**Sovellus näyttää:** yhteenvedossa ”`<määrä>` tilityksellä on saldon täydennys. Kirjaa lasku sen maksun yhteydessä.” ja täsmäytystaulukossa ”Saldo oli negatiivinen, ja MobilePay laskuttaa `<summa>` € erikseen. Kirjaa lasku sen maksun yhteydessä.”

**Mitä se tarkoittaa:** myyntipaikan saldo meni miinukselle, esimerkiksi hyvitysten takia. MobilePay laskuttaa erotuksen erikseen. Raportissa on rivi Laskutettu saldon korotus, ja tositteella on siitä oma rivinsä.

**Mitä teet:** valitse tositteen rivin tili kirjanpitäjän harkinnan mukaan, esimerkiksi tili, jolle MobilePayn lasku myöhemmin kirjataan. Kun maksat laskun, kirjaa maksu niin, että se kuittaa tämän rivin.

#### Tuntematon rivityyppi

**Sovellus näyttää:** jonkin näistä:

- täsmäytystaulukossa ”Tilityksessä on tuntematon rivityyppi `<tyyppi>` (`<määrä>` kpl, `<summa>` €).”
- yhteenvedossa keltainen laatikko ”Vaatii toimenpiteen:” ja rivi ”Myyntipaikka `<myyntipaikka>`: tuntematon rivityyppi `<tyyppi>` (`<määrä>` kpl, `<summa>` €)”
- ”`<määrä>` tuntemattoman tyyppistä riviä raporteissa. Selvitä ne ennen kirjaamista.”
- tositerivillä ”Tuntematon rivityyppi – selvitä, mitä se on, ennen kuin kirjaat.”

**Mitä se tarkoittaa:** raportissa on rivityyppi, jota sovellus ei tunne. Sen summa on mukana täsmäytyksessä, koska se vaikuttaa saldoon. Tositteella se on omana rivinään.

**Mitä teet:**

- Selvitä MobilePayn ohjeista tai portaalista, mitä rivi tarkoittaa, ja valitse sille tili.
- Jos MobilePay on vain nimennyt tutun tyypin uudelleen, korjaa nimi kohdassa Asetukset → Kirjanpito → Rivityypit.

#### Tunnistamattomat rivit

**Sovellus näyttää:** yhteenvedossa ”`<määrä>` tiliotteen riviä muistuttaa MobilePay-tilitystä, mutta maksaja ei ole MobilePay. Se jää tiliotteelle: `<päivä>` `<summa>` €.” Täsmäytyksen alla otsikon ”Tunnistamattomat rivit” alla lukee ”Näyttää MobilePay-tilitykseltä, mutta maksaja on `<maksaja>`. Jos MobilePay on vaihtanut nimeään, lisää nimi asetuksiin.”

**Mitä se tarkoittaa:** rivin viite on MobilePayn tilitysviitteen muotoinen, mutta maksaja tai selitys on eri kuin asetuksissa. Rivi jää puhdistetulle tiliotteelle.

**Mitä teet:**

- Jos rivi on MobilePayn tilitys ja MobilePay on vaihtanut nimeään, lisää uusi nimi kohtaan Asetukset → Kirjanpito → Maksajan nimet.
- Jos rivi ei ole MobilePayn tilitys, ei tarvitse tehdä mitään. Kirjaa se tavalliseen tapaan.

### Täsmäytyksen tilat

| Tila | Mitä se tarkoittaa | Mitä teet |
|---|---|---|
| Täsmää | Summa tiliotteella ja raportissa on sama, ja raportin rivit täsmäävät. | Ei mitään. |
| Ero | Summa raportissa on eri kuin tiliotteella. | Katso [Summa raportissa ei vastaa tiliotetta](#summa-raportissa-ei-vastaa-tiliotetta). |
| Tarkistettava | Raportin rivit eivät laske yhteen tilityksen summaksi. | Katso [Summa raportissa ei vastaa tiliotetta](#summa-raportissa-ei-vastaa-tiliotetta). |
| Ei raportissa | Tilitystä ei ole yhdessäkään raportissa. | Katso [Tilitystä ei löydy raporteista](#tilitystä-ei-löydy-raporteista). |
| Raportti alkaa kesken | Raportti alkaa tilityksen keskeltä. | Katso [Raportti alkaa kesken tilitysjakson](#raportti-alkaa-kesken-tilitysjakson). |

### Myyntipaikan kortin ja latausten viestit

| Viesti | Mitä se tarkoittaa | Mitä teet |
|---|---|---|
| ”Tositerivejä ei voi ladata – katso syy yhteenvedosta.” | Lataus on estetty. | Lue syy yhteenvedon punaisesta laatikosta. |
| ”Ei voi ladata – katso syy yhteenvedosta.” (liitteen painike) | Lataus on estetty. | Sama kuin yllä. |
| ”Raportit ovat eri muodossa. Lataa myyntipaikan raportti yhtenä tiedostona, niin liite voidaan muodostaa.” | Myyntipaikan rivit ovat kahdessa raportissa, joiden sarakkeet eroavat. Liitettä ei voi koota niistä. | Lataa myyntipaikan raportti yhtenä tiedostona koko aikaväliltä ja poista vanhat. |
| ”Liite sisältää maksajien nimiä – säilytä se kirjanpidon liitteenä.” | Liite sisältää henkilötietoja. | Säilytä liite vain kirjanpidossa. Älä jaa sitä muualle. |
| ”Tiedostoa ei voitu tallentaa. Yritä uudelleen.” | Puhdistetun tiliotteen tallennus epäonnistui. | Yritä uudelleen ja valitse toinen tallennuspaikka. |
| ”Liitettä ei voitu tallentaa.” | Liitteen tallennus epäonnistui. | Yritä uudelleen ja valitse toinen tallennuspaikka. |
| ”Kopiointi ei onnistunut.” | Luvun kopiointi leikepöydälle ei onnistunut. | Kirjoita luku käsin. |

### Asetusten viestit

| Viesti | Mitä se tarkoittaa | Mitä teet |
|---|---|---|
| ”Tarkista punaisella merkityt kentät.” | Jossain kentässä on virhe, eikä asetuksia tallennettu. | Korjaa punaiset kentät. Virhe voi olla myös suljetussa Kirjanpito-osiossa, jolloin sovellus avaa sen. |
| ”Anna yhdistyksen nimi.” | Nimi puuttuu. | Kirjoita yhdistyksen nimi. |
| ”Anna tilinumero IBAN-muodossa.” | Tilinumero puuttuu. | Kirjoita tilinumero, esim. FI21 1234 5600 0007 85. |
| ”Tilinumero ei ole kelvollinen IBAN. Tarkista numerot.” | Tilinumeron tarkiste ei täsmää. Numero on luultavasti kirjoitettu väärin. | Tarkista numerot. |
| ”BIC on 8 tai 11 merkkiä, esim. OKOYFIHH.” | BIC on väärän pituinen. | Korjaa BIC tai jätä kenttä tyhjäksi. |
| ”Anna myyntipaikalle nimi.” | Myyntipaikalla on numero mutta ei nimeä. | Kirjoita nimi tai poista rivi. |
| ”Lyhytnumerossa on 5–6 numeroa.” | Lyhytnumero on väärän pituinen. | Tarkista numero MobilePayn yritysportaalista. |
| ”Sama numero on jo listalla.” | Sama lyhytnumero on kahdesti. | Poista toinen rivi. |
| ”Anna vähintään yksi maksajan nimi.” | Kirjanpito-osion maksajan nimet ovat tyhjät. | Kirjoita nimi tai valitse Palauta oletukset. |
| ”Anna tiliotteen selitys.” | Tiliotteen selitys on tyhjä. | Kirjoita selitys tai valitse Palauta oletukset. |
| ”Lauseke ei ole kelvollinen.” | Tilitysviitteen rakenne on kirjoitettu väärin. | Valitse Palauta oletukset. |
| ”Lausekkeesta puuttuu ryhmä (?&lt;myyntipaikka&gt;…).” | Tilitysviitteen rakenteesta puuttuu kohta, josta myyntipaikka luetaan. | Valitse Palauta oletukset. |
| ”Anna rivityypin nimi.” | Rivityypin nimi on tyhjä. | Kirjoita nimi tai valitse Palauta oletukset. |
| ”Sama nimi on jo toisella rivityypillä.” | Kahdella rivityypillä on sama nimi. | Korjaa toinen nimi. |
| ”Anna sarakkeen nimi.” | Sarakkeen nimi on tyhjä. | Kirjoita nimi tai valitse Palauta oletukset. |
| ”Oletukset palautettu – tallenna, jos haluat pitää ne.” | Kirjanpito-osio palautettiin oletuksiin. | Tallenna asetukset. |
| ”Oletuspohja palautettu – tallenna, jos haluat pitää sen.” | Maksuohjepohja palautettiin oletukseen. | Tallenna asetukset. |
| ”Asetukset tuotu – tarkista ja tallenna.” | Asetustiedosto luettiin lomakkeelle. | Tarkista tiedot ja tallenna. |
| ”Tiedosto ei ole MobilePay Helperin asetustiedosto.” | Valittu tiedosto ei ole asetustiedosto. | Valitse tiedosto, jonka nimi on esim. `mobilepay-asetukset-….json`. |
| ”Asetuksia ei voitu tallentaa tiedostoon.” | Asetusten vienti epäonnistui. | Yritä uudelleen ja valitse toinen tallennuspaikka. |

### Link Generatorin viestit

| Viesti | Mitä se tarkoittaa | Mitä teet |
|---|---|---|
| ”Anna summa muodossa 15 tai 12,50.” | Summa ei ole luku. | Kirjoita summa numeroina. |
| ”Summan pitää olla yli 0 €.” | Summa on nolla. | Kirjoita oikea summa. |
| ”Vakioviite on numero, esim. 1834.” | Viitteessä on muita merkkejä kuin numeroita. | Kirjoita viite pelkkinä numeroina. |
| ”Viitenumerossa on 4–20 numeroa.” | Viite on liian lyhyt tai pitkä. | Tarkista viite kirjanpito-ohjelmasta. |
| ”Tarkistenumero ei täsmää – tarkista viite kirjanpidosta. Tarkoititko `<viite>`?” | Viitteen viimeinen numero on väärä. Viite on luultavasti kirjoitettu väärin. | Tarkista viite kirjanpito-ohjelmasta. Ehdotus on vain arvaus. |
| ”MobilePay-numerossa on 5–6 numeroa.” | Muu numero -kentän numero on väärän pituinen. | Korjaa numero. |
| ”Korjaa punaisella merkityt kentät.” | Lomakkeessa on virhe. | Korjaa punaiset kentät. |
| ”Selain esti kopioinnin. Valitse teksti ja kopioi käsin.” | Kopiointi leikepöydälle ei onnistunut. | Valitse teksti hiirellä ja kopioi se. |
| ”Linkkiä ei voitu avata. Kopioi se ja avaa selaimessa.” | Linkkiä ei voitu avata selaimessa. | Kopioi linkki ja liitä se selaimeen. |
| ”QR-koodia ei voitu tallentaa.” | QR-koodin tallennus epäonnistui. | Yritä uudelleen ja valitse toinen tallennuspaikka. |
| ”QR-koodia ei voitu luoda.” | Linkistä ei voitu tehdä QR-koodia. | Tarkista tiedot ja yritä uudelleen. Voit jakaa myös pelkän linkin. |
| ”Tuntematon kenttä `<kenttä>` – se näkyy viestissä sellaisenaan.” (pohjan muokkaus) | Pohjassa on aaltosulkeissa nimi, jota sovellus ei tunne. | Korjaa kentän nimi tai lisää kenttä painikkeilla. |
| ”Pohjassa ei ole maksulinkkiä: lisää {painike: …} tai {linkki}.” (pohjan muokkaus) | Maksuohjeessa ei olisi maksulinkkiä. | Lisää Maksupainike tai Maksulinkki. |

## Tammikuu: edellisen vuoden myynnit

Tammikuun tiliotteella on tilityksiä, joihin kuuluu joulukuun myyntiä. Esimerkiksi 2.1. tilitetty tilitys voi sisältää myyntiä 30.12.–1.1. Sovellus olettaa, että tilikausi on kalenterivuosi, joten se laskee joulukuun osan edelliselle vuodelle.

Sovellus jakaa tällaisen tilityksen rivi riviltä. Ratkaisevaa on rivin oma kirjauspäivä MobilePayn raportissa:

- Joulukuun rivit näkyvät omassa osiossaan **Edellisen vuoden myynnit (siirtosaamiset)**. Siinä on jokaisesta myyntipaikasta samat luvut kuin tavallisissa korteissa: brutto, hyvitykset, palkkiot, netto, viitejako ja tositerivit.
- Tammikuun rivit näkyvät tavalliseen tapaan kohdassa Summat myyntipaikoittain.
- Edellisen vuoden osion tositteella pankkirivin nimi on **Netto (siirtosaamisia vastaan)**.

**Jos yhdistyksen tilikausi päättyy muulloin kuin vuodenvaihteessa,** älä käytä Edellisen vuoden myynnit -osion jakoa sellaisenaan, koska sovellus jakaa rivit aina vuodenvaihteessa. Tee tilikauden vaihteen jako käsin tai kysy kirjanpitäjältä.

Kuukauden netto ja edellisen vuoden netto ovat yhteensä sama kuin tiliotteen MobilePay-rivit. Sivun lopun täsmäytysrivi näyttää tämän, esimerkiksi ”Kuukauden netto 820,00 € + edellisen vuoden netto 140,50 € = 960,50 €. Tiliotteen MobilePay-rivit yhteensä 960,50 €.”

Kirjaa näin:

1. **Edellisen vuoden kirjanpitoon:** joulukuun myynti siirtosaamiseksi. Myynti kredit, palkkiot debet ja netto debet siirtosaamisiin. Käytä edellisen vuoden osion lukuja.
2. **Tammikuun kirjanpitoon:** kun raha tulee pankkiin, netto kirjataan pankkiin siirtosaamisia vastaan. Tämä on edellisen vuoden osion rivi Netto (siirtosaamisia vastaan).
3. Tammikuun omat rivit kirjaat tavalliseen tapaan.

Jos et ole varma, miten yhdistyksesi kirjaa siirtosaamiset, kysy kirjanpitäjältä tai tilintarkastajalta.

Tositteen liitteessä ovat myös edellisen vuoden rivit, koska ne kuuluvat samaan tilitykseen. Jos myyntipaikalla on rivejä vain edellisen vuoden osiossa, liitteen painike on siinä kortissa.

Muista ladata tammikuussa raportti, joka alkaa jo joulukuun puolelta. Katso [vaihe 2](#2-lataa-raportit-mobilepaysta).

## Tietosuoja

**Mitä sovellus käsittelee:**

- OP:n tiliotteen, jossa ovat kaikki tilin tapahtumat maksajien ja saajien nimineen
- MobilePayn raportit, joissa ovat maksajien nimet, puhelinnumeroiden osat ja maksujen viestit.

Laskenta käyttää raportista vain summia, päivämääriä, rivityyppejä, viitteitä ja viestejä. Nimiä ja puhelinnumeroita sovellus ei lue laskentaan eikä näytä niitä.

**Mitä sovellus tallentaa:** vain tälle koneelle (selainversiossa tähän selaimeen)

- asetukset
- teeman (järjestelmän mukaan, vaalea tai tumma)
- tallennetut maksulinkit.

**Mitä sovellus ei tallenna:**

- Pudottamiasi tiedostoja eikä tuloksia. Ne ovat vain muistissa ja unohtuvat, kun poistut Bookkeeper's Helperistä tai valitset Tyhjennä (ohjeessa käynti ei tyhjennä niitä).
- Henkilötietoja.
- Sovellus ei lähetä mitään verkkoon. Linkit avautuvat selaimessa vain, kun itse valitset ne.

**Tositteen liite** sisältää raportin alkuperäiset rivit, myös maksajien nimet ja puhelinnumeroiden osat. Se tallentuu vain, kun itse valitset Lataa tositteen liite. Säilytä se kirjanpidon liitteenä äläkä jaa sitä muualle.

**Tulosteessa** ei näy maksajien nimiä eikä maksujen viestejä.

## Usein kysyttyä ja vianmääritys

### Sovellus ei aukea macOS:llä

Sovellusta ei ole allekirjoitettu maksullisella kehittäjävarmenteella, joten macOS varoittaa ensimmäisellä kerralla.

1. Avaa sovellus kerran ja sulje varoitus.
2. Avaa Järjestelmäasetukset → Tietosuoja ja turvallisuus ja valitse **Avaa silti**.

Jos macOS sanoo, että sovellus on vahingoittunut, avaa Pääte ja suorita:

```
xattr -cr "/Applications/MobilePay Helper.app"
```

### Windows varoittaa sovelluksesta

Windowsin SmartScreen varoittaa, koska sovellusta ei ole allekirjoitettu. Valitse varoituksessa **Lisätietoja** ja sitten **Suorita silti**.

### Sovelluksen asentaminen Linuxissa

Tee AppImage-tiedostosta suoritettava tai asenna `.deb`- tai `.rpm`-paketti.

### Linkki ei aukea

Jos näet viestin ”Linkkiä ei voitu avata”, kopioi linkki ja liitä se selaimen osoiteriville. Maksulinkki avaa puhelimessa MobilePay-sovelluksen. Tietokoneella MobilePayn sivu näyttää ohjeen maksamiseen puhelimella.

### Tiliotteen ä- ja ö-kirjaimet näyttävät oudoilta

Sovellus ei muuta tiedoston merkistöä. Puhdistetussa tiliotteessa muut rivit ovat tavulleen samat kuin alkuperäisessä. Jos kirjaimet näyttävät oudoilta kirjanpito-ohjelmassa, ne näyttäisivät samalta myös alkuperäisellä tiliotteella. Valitse kirjanpito-ohjelman tuonnissa oikea merkistö tai lataa tiliote pankista uudelleen.

### Summat eivät täsmää

Katso ensin, mikä viesti yhteenvedossa on, ja toimi kohdan [Viestit ja niiden korjaaminen](#viestit-ja-niiden-korjaaminen) mukaan. Yleisimmät syyt:

- Raportin aikaväli alkaa liian myöhään tai loppuu liian aikaisin.
- Jonkin myyntipaikan raportti puuttuu.
- Raportti on avattu ja tallennettu Excelissä.

Jos sovellus sallii latauksen mutta kirjanpidon käyttötilin saldo ei ole sama kuin pankissa, tarkista, että toit puhdistetun tiliotteen ja kirjasit jokaisen myyntipaikan tositteen. Jos ero ei selviä, tee kuukausi [käsin](#kirjanpito-käsin) ja kerro ongelmasta [Issues-sivulla](https://github.com/jerealeksanteri/mobilepay-helper/issues).

### Raportti on avattu ja tallennettu Excelissä

Excel muuttaa tiedostoa tallentaessaan: erottimet, päivämäärät, desimaalit ja pitkät numerot, kuten viitteet, voivat muuttua. Silloin näet viestejä kuten ”Tuntematon tiedosto”, ”ei voi lukea summaksi” tai ”Saldo ei täsmää”.

Lataa tiedosto uudelleen pankista tai MobilePaysta. Jos haluat katsoa tiedostoa, avaa kopio äläkä tallenna sitä.

### Sarakkeiden nimet ovat muuttuneet

Jos MobilePay tai OP muuttaa tiedostonsa sarakkeita, tiedostolista näyttää ”Tuntematon tiedosto” ja luettelee puuttuvat sarakkeet.

1. Avaa tiedoston kopio tekstieditorissa (ei Excelissä) ja katso ensimmäinen rivi. Siinä ovat sarakkeiden nimet.
2. Avaa Asetukset → Kirjanpito ja korjaa vastaavan sarakkeen nimi kohtaan OP:n tiliote tai MobilePayn raportti.
3. Tallenna asetukset ja pudota tiedosto uudelleen.
4. Vie asetukset tiedostoon, niin seuraaja saa korjauksen.

**Tiedossa oleva muutos 12.1.2027:** Vipps MobilePay vaihtaa raporttien sarakkeen `MSN/MobilePay-lyhytnumero` nimeksi `MSN/Vipps-numero`. Kun raportti näkyy sen jälkeen ”Tuntemattomana tiedostona”, avaa Asetukset → Kirjanpito → MobilePayn raportti ja kirjoita kohtaan Lyhytnumero `MSN/Vipps-numero`. Vanhan nimen raportit (ennen 12.1.2027 ladatut) toimivat sen jälkeen vain, jos vaihdat nimen takaisin, joten lataa joulukuun ja tammikuun raportit samalla kertaa uudessa muodossa. Samalla raporttien sähköpostit alkavat tulla osoitteesta noreply@vipps.no.

Jos sarakkeita on poistunut tai muoto on muuttunut muuten, älä yritä korjata sitä asetuksilla. Tee kuukausi [käsin](#kirjanpito-käsin) ja kerro muutoksesta [Issues-sivulla](https://github.com/jerealeksanteri/mobilepay-helper/issues).

### Mihin tiedostoni tallentuivat?

Sovellus ei tallenna pudotettuja tiedostoja. Puhdistettu tiliote ja liitteet tallentuvat sinne, minne ne tallennat. Selainversiossa ne menevät selaimen latauskansioon.

### Tallennetut linkit tai asetukset katosivat

Asetukset ja tallennetut linkit ovat vain sillä koneella ja siinä selaimessa, jossa ne tehtiin. Jos vaihdoit konetta tai selainta, tuo asetukset tiedostosta (ks. [Asetusten vienti ja tuonti](#asetusten-vienti-ja-tuonti)).
