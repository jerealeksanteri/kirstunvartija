# Kirstunvartija – käyttöohje

[In English](https://github.com/jerealeksanteri/kirstunvartija/blob/main/docs/user-guide.md)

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
> **Oikeaa toimintaa ei voida taata.** MobilePayn ja pankin tiedostomuodot voivat muuttua, ja sovelluksessa voi olla virheitä. Ohjelmisto toimitetaan sellaisenaan, ilman takuuta. Katso [lisenssi (MIT)](https://github.com/jerealeksanteri/kirstunvartija/blob/main/LICENSE).
>
> **Vastuu kirjanpidosta on aina kirjanpitäjällä.** Tarkista tulokset omalla osaamisellasi ennen kuin kirjaat ne. Tee näin erityisesti ensimmäisillä käyttökerroilla ja silloin, kun MobilePayn tai pankin tiedostot ovat muuttuneet. Tarkistustapoja:
>
> - Käyttötilin saldo kirjanpidossa on sama kuin pankin saldo kuun lopussa.
> - Tositteen summat ovat samat kuin MobilePayn raportissa.
> - Tiliotteelta poistettujen rivien määrä ja summa ovat samat kuin sovelluksen yhteenvedossa.
>
> **Jos tulos näyttää oudolta, älä kirjaa sitä.** Tee se kuukausi käsin ja kerro ongelmasta [Issues-sivulla](https://github.com/jerealeksanteri/kirstunvartija/issues). Älä liitä ilmoitukseen oikeita tiedostoja, nimiä tai tilinumeroita.

## Mikä Kirstunvartija on

Kirstunvartijassa on viisi työkalua. Ne käyttävät samoja asetuksia.

- **[Maksulinkit](#maksulinkit)** on työkalu, jolla teet MobilePay-maksulinkin, QR-koodin ja maksuohjeen esimerkiksi tapahtuman ilmoittautuneille. Käytä sitä aina, kun pyydät maksuja.
- **[Vakioviitteet](#vakioviitteet)** on luettelo kirjanpidon vakioviitteistä ja niiden tapahtumista. Maksulinkit ja Maksuvalvonta käyttävät sitä. Lisää tapahtuma siihen, ennen kuin pyydät maksuja.
- **[Kirjanpito](#kirjanpito)** muuttaa kuukauden OP:n tiliotteen ja MobilePayn raportit kirjanpitoon sopivaksi aineistoksi. Käytä sitä kerran kuussa, kun teet kirjanpidon.
- **[Maksuvalvonta](#maksuvalvonta)** vertaa tapahtuman ilmoittautuneita MobilePay-maksuihin ja tilisiirtoihin. Se kertoo, ketkä ovat maksaneet ja keneltä maksu pitää periä. Käytä sitä, kun tapahtuman eräpäivä on mennyt.
- **[Perintä](#perintä)** on listasi ihmisistä, joiden maksua odotat. Siitä näet, milloin olet ollut yhteydessä kehenkin. Käytä sitä, kun joku ei ole maksanut eräpäivään mennessä.

Sovellus avautuu aloitusvalikkoon. Siinä työkalut ovat ryhmissä sen mukaan, mihin niitä käytetään:

- **Kerää maksuja:** Vakioviitteet ja Maksulinkit
- **Seuraa maksuja:** Maksuvalvonta ja Perintä
- **Tee kirjanpito:** Kirjanpito.

Alimpana on Käyttöohje. Perintä-kortissa lukee, montako tapausta on auki, esimerkiksi ”2 avointa”. Jos avoimia tapauksia ei ole, määrää ei näy.

![Aloitusvalikko, jossa työkalut ovat ryhmissä Kerää maksuja, Seuraa maksuja ja Tee kirjanpito](../public/ohje/aloitusvalikko.png)

Yläpalkissa on aina:

- sovelluksen nimi, joka vie takaisin aloitusvalikkoon
- kielivalinta: **FI** on suomi ja **EN** englanti (ks. [Kieli](#kieli))
- teemavalinta: järjestelmän mukaan, vaalea tai tumma
- **Käyttöohje**, joka avaa tämän ohjeen
- **Asetukset**.

Työkalujen sivuilla on lisäksi linkki **Ohje**, joka vie suoraan kyseisen työkalun ohjeeseen. Kun siirryt Kirjanpidosta tai Maksuvalvonnasta ohjeeseen ja takaisin, pudottamasi tiedostot ja tulokset ovat yhä näkyvissä. Maksuvalvonnan tiedostot säilyvät myös, kun käyt Perinnässä.

## Ensimmäinen käynnistys ja asetukset

Kun avaat sovelluksen ensimmäisen kerran, näet Tervetuloa-sivun. Täytä yhdistyksen tiedot ja myyntipaikat ja valitse **Aloita käyttö**. Myöhemmin samat tiedot löytyvät yläpalkin kohdasta **Asetukset**. Tallenna muutokset painikkeella **Tallenna asetukset**.

Jos edellinen rahastonhoitaja on vienyt tiedot tiedostoon, valitse Tervetuloa-sivulla **Tuo tiedot**. Kun valitset sitten **Aloita käyttö**, kaikki on valmiina.

![Asetukset-sivu, jossa yhdistyksen tiedot ja kolme myyntipaikkaa](../public/ohje/asetukset.png)

### Kieli

Sovellus on suomeksi ja englanniksi. Kun avaat sen ensimmäisen kerran, se on suomeksi, jos tietokoneesi kieli on suomi, ja muuten englanniksi. Jos olet käyttänyt tällä koneella aiempaa versiota, sovellus pysyy suomeksi.

Vaihda kieli yläpalkista: **FI** on suomi ja **EN** englanti. Sama sivu avautuu uudelleen valitulla kielellä. Käyttöohje avautuu alusta. Tallennetut tiedot säilyvät.

**Kielen vaihto unohtaa tiedostot,** jotka olet lisännyt Kirjanpitoon tai Maksuvalvontaan, ja tiedot, joita et ole vielä tallentanut lomakkeelta. Sovellus kysyy ensin. Jos valitset **Peruuta**, kieli ei vaihdu ja kaikki jää ennalleen.

Valinta koskee vain tätä tietokonetta. Se ei muuta viestejä, jotka lähetät maksajille.

### Yhdistys, myyntipaikat ja ulkoasu

- **Yhdistys:** yhdistyksen nimi, tilinumero IBAN-muodossa ja BIC (valinnainen, tarvitaan ulkomaisiin maksuihin). Nämä näkyvät maksuohjeessa tilisiirron tietoina. Sovellus tarkistaa tilinumeron tarkisteen.
- **MobilePay-myyntipaikat:** jokaiselle myyntipaikalle nimi ja lyhytnumero (5–6 numeroa). Lyhytnumerot löytyvät MobilePayn yritysportaalista. Lisää rivi painikkeella **Lisää myyntipaikka** ja poista roskakorikuvakkeella. Nimet näkyvät myös Kirjanpito-työkalussa.
- **Ulkoasu:** korostusväri näkyy painikkeissa ja maksuohjeen maksupainikkeessa. Vaalean ja tumman tilan vaihdat yläpalkista.

### Maksuohjepohja

Maksuohjepohja on valinnainen. Oletuspohja on suomeksi ja englanniksi, ja useimmille se riittää. Avaa osio, jos haluat muuttaa maksuohjeen tekstiä.

- Lisää kenttiä, kuten Tapahtuma, Summa tai Maksupainike, osion yläreunan painikkeilla.
- Merkintätavat on lueteltu tekstikentän alla. Esimerkiksi `# Otsikko` tekee otsikon ja `[ … ]` näyttää tekstin vain, jos sen kentillä on arvo.
- Esikatselu näyttää pohjan esimerkkimaksulla.
- **Palauta oletuspohja** palauttaa alkuperäisen tekstin.

Maksulinkit-sivun painike **Muokkaa pohjaa** avaa suoraan tämän osion.

### Kirjanpito-osio

Kirjanpito-osiossa ovat säännöt, joilla Kirjanpito-työkalu tunnistaa MobilePay-rivit, sekä tiedostojen sarakkeiden nimet. Osio on valinnainen ja oletuksena suljettu. Oletusarvot sopivat OP:n tiliotteeseen ja MobilePayn raporttiin sellaisina kuin ne ovat nyt.

Jos lataat tiedostot englanniksi, katso [Englanninkieliset tiedostot](#englanninkieliset-tiedostot). Muuten muuta osiota vain, jos MobilePayn tai OP:n tiedostot muuttuvat. Merkkejä siitä:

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

### Maksuvalvonta-osio

Maksuvalvonta-osiossa ovat [Maksuvalvonnan](#maksuvalvonta) asetukset. Osio on valinnainen ja oletuksena suljettu. Oletukset sopivat useimmille.

- **Tapahtumamyynnin myyntipaikka:** myyntipaikka, jolle tapahtumien maksut tulevat. Valitse se myyntipaikkojen listasta. Oletus on ensimmäinen myyntipaikka, jonka nimessä on ”tapahtum”. Jos sellaista ei ole, se on ensimmäinen, jonka nimessä on ”event”, ja muuten listan ensimmäinen. Maksuvalvonta vertaa viitteettömiä MobilePay-maksuja vain tämän myyntipaikan maksuihin.
- **MobilePayn sarake: asiakkaan nimi** ja **MobilePayn sarake: maksun tunniste:** MobilePayn raportin sarakkeet, jotka Maksuvalvonta lukee Kirjanpito-työkalun sarakkeiden lisäksi. Oletukset ovat `Asiakkaan nimi` ja `PSP-viite`. Muuta niitä vain, jos MobilePay nimeää sarakkeet uudelleen tai [raporttisi on englanniksi](#englanninkieliset-tiedostot).
- **Muistutuspohja** ja **Perintäpohja:** viestit, jotka Maksuvalvonta ja Perintä täyttävät tapahtuman tiedoilla (ks. [vaihe 7](#7-kopioi-sähköpostit-ja-viestit) ja [Viestin lähettäminen](#viestin-lähettäminen-ja-yhteydenoton-merkitseminen)). Lisää kenttiä tekstikentän yläpuolen painikkeilla.
- **Mäppäyspohjat:** pohjat, jotka olet tallentanut Maksuvalvonnassa ilmoittautumisten mäppäyksestä (ks. [vaihe 4](#4-mäppää-ilmoittautumisten-sarakkeet)). Poista tarpeeton pohja painikkeella **Poista**. Jos pohjia ei ole, lukee ”Ei tallennettuja pohjia.”

**Palauta oletukset** palauttaa myyntipaikan, sarakkeet ja viestipohjat oletuksiin. Mäppäyspohjat säilyvät. Tallenna sen jälkeen.

Jos poistat tai vaihdat tapahtumamyynnin myyntipaikan myyntipaikkojen listasta, osio avautuu ja näyttää huomautuksen. Katso [Maksuvalvonnan asetukset](#maksuvalvonnan-asetukset).

### Englanninkieliset tiedostot

Jos käytät MobilePayta tai OP:ta englanniksi, tiedostojen sarakkeilla voi olla englanninkieliset nimet. Sovellus etsii suomenkielisiä nimiä, kunnes vaihdat ne asetuksiin. Sovelluksen oma kieli ei vaikuta tähän.

Helpointa on ladata tiedostot suomeksi. Silloin asetuksia ei tarvitse muuttaa. Jos lataat MobilePayn raportin englanniksi, tee näin:

1. Avaa raportin kopio tekstieditorissa (ei Excelissä) ja katso ensimmäinen rivi. Siinä ovat sarakkeiden nimet. Rivityyppien nimet ovat alempana riveillä, tyypin sarakkeessa.
2. Avaa Asetukset → Kirjanpito. Kirjoita rivityyppien nimet kohtaan **Rivityypit (MobilePayn raportti)** ja sarakkeiden nimet kohtaan **MobilePayn raportti**. Jos jätät rivityypit suomeksi, sovellus lukee raportin mutta ei löydä siitä tilityksiä. Tiedostolista luettelee silloin rivityypit, jotka puuttuvat asetuksista (ks. [Raportista ei löytynyt tilityksiä](#raportista-ei-löytynyt-tilityksiä)).
3. Avaa Asetukset → Maksuvalvonta. Kirjoita nimet kenttiin **MobilePayn sarake: asiakkaan nimi** ja **MobilePayn sarake: maksun tunniste**.
4. Valitse **Tallenna asetukset** ja palaa työkaluun. Pudota tiliote ja raportti uudelleen (Maksuvalvonnassa myös ilmoittautumiset), koska sovellus unohtaa tiedostot, kun siirryt asetuksiin.

Kirjoita jokainen nimi täsmälleen niin kuin se on tiedostossa. Apuna voit käyttää tätä taulukkoa:

| Asetus | Suomeksi | Englanniksi |
|---|---|---|
| Myyntipaikka | `Myyntipaikka` | `Sales unit` |
| Lyhytnumero (ladattu ennen 12.1.2027) | `MSN/MobilePay-lyhytnumero` | `MSN/MobilePay number` |
| Lyhytnumero (ladattu 12.1.2027 alkaen) | `MSN/Vipps-numero` | `MSN/Vipps number` |
| Kirjauspäivä | `Kirjauspäivä` | `Booking date` |
| Tyyppi | `Tyyppi` | `Type` |
| Summa | `Summa` | `Amount` |
| Saldo | `Saldo` | `Balance` |
| Viesti | `Viesti` | `Message` |
| Tilitysviite | `Tilaustunnus/Viite` | `Order ID/Reference` |
| Suunniteltu maksupäivä | `Suunniteltu maksupäivä` | `Scheduled payout date` |
| Rivityyppi: maksu | `Toteutunut` | `Capture` |
| Rivityyppi: hyvitys | `Hyvitys` | `Refund` |
| Rivityyppi: palkkiot | `Palkkiot vähennetty` | `Fees retained` |
| Rivityyppi: tilitys | `Maksu suunniteltu` | `Payout scheduled` |
| Rivityyppi: saldon korotus | `Laskutettu saldon korotus` | `Invoiced top-up` |
| Rivityyppi: hyvityslasku | `Hyvityslasku` | `Credit note` |
| Rivityyppi: korjaus | `Korjaus` | `Correction` |
| Maksuvalvonta: asiakkaan nimi | `Asiakkaan nimi` | `Customer name` |
| Maksuvalvonta: maksun tunniste | `PSP-viite` | `PSP reference` |

**Vertaa nimiä aina omaan tiedostoosi.** Taulukon englanninkieliset nimet ovat MobilePayn omasta ohjeesta (`developer.vippsmobilepay.com`, sivu *Settlements*). Niitä ei ole tarkistettu oikeasta raportista. Lyhytnumeron sarakkeella on kaksi nimeä, koska MobilePay vaihtaa nimen 12.1.2027. Sovellus tunnistaa molemmat, joten kirjoita asetuksiin kumpi tahansa saman kielen nimistä. Jos tiedostossa on eri nimi kuin taulukossa, käytä tiedoston nimeä.

**Henkilökohtaiset tiedot** on MobilePayn latauksessa englanniksi *Personal information*. Valitse se aina.

**OP:n englanninkielisiä nimiä ei tiedetä.** Ei ole myöskään varmistettu, muuttuuko tiliote, kun käytät OP:ta englanniksi. Jos sovellus ei tunnista tiliotetta, katso sarakkeiden nimet tiedoston ensimmäiseltä riviltä ja kirjoita ne kohtaan Asetukset → Kirjanpito → **OP:n tiliote**. Tarkista myös kenttä **Tiliotteen selitys**. Siinä on `VIITESIIRTO`, ja englanninkielisessä tiliotteessa selitys voi olla eri.

**Asetuksissa on yksi kieli kerrallaan.** Et voi käyttää suomenkielistä ja englanninkielistä raporttia yhtä aikaa. Lataa kaikki kuukauden raportit samalla kielellä.

**Kun haluat takaisin suomenkieliset nimet,** kirjoita ne taulukosta samoihin kenttiin tai valitse osion lopusta **Palauta oletukset**. Tallenna sen jälkeen. Painike palauttaa osiosta muutakin:

- **Kirjanpito-osiossa** se palauttaa kaikki osion kentät, siis myös maksajan nimet, tiliotteen selityksen, tilitysviitteen rakenteen ja OP:n sarakkeet.
- **Maksuvalvonta-osiossa** se palauttaa myös tapahtumamyynnin myyntipaikan, muistutuspohjan ja perintäpohjan. Jos olet muokannut viestipohjia, kirjoita mieluummin nämä kaksi nimeä käsin.

### Tietojen vienti ja tuonti

Tiedot tallentuvat vain tälle koneelle. Asetusten kohdassa **Varmuuskopio** on kaksi painiketta:

- **Vie tiedot** tallentaa yhteen tiedostoon asetukset, vakioviitteet, tapahtumat ja maksulinkit (esim. `kirstunvartija-tiedot-esimerkkiyhdistys-ry.json`).
- **Tuo tiedot** lukee tällaisen tiedoston lomakkeelle. Tarkista asetukset ja valitse **Tallenna asetukset**. Vasta silloin asetukset vaihtuvat ja tiedoston vakioviitteet, tapahtumat ja linkit lisätään. Jos poistut sivulta tallentamatta, mitään ei tuoda.

**Kun rahastonhoitaja vaihtuu,** vie tiedot tiedostoon ja anna tiedosto seuraajalle. Seuraaja tuo sen omalla koneellaan. Tee sama, jos vaihdat konetta.

**Avoimet perintätapaukset eivät siirry tiedostossa.** Jos niitä on, painikkeiden alla lukee niiden määrä. Selvitä ne ennen kuin rahastonhoitaja vaihtuu (ks. [Kun rahastonhoitaja vaihtuu](#kun-rahastonhoitaja-vaihtuu)).

Tarkistettu tapahtuma on tarkistettu myös seuraajalla, mutta tieto siinä [jo käytetyistä maksuista](#miten-maksuvalvonta-päättelee-kuka-maksoi) ei siirry. Siksi seuraajan kannattaa vuodenvaihteen lähellä katsoa itse, onko edellisen vuoden myöhässä tullut maksu kohdistunut uuteen tapahtumaan, tai voit antaa hänelle kopion koko tietokannasta. Kopiossa ovat myös kesken olevat päätökset ja perintätapaukset, joissa on ihmisten nimiä.

Tuonti ei muuta eikä poista vakioviitteitä, tapahtumia tai linkkejä, jotka ovat jo koneella. Voit siis tuoda saman tiedoston uudelleen. Tapahtuma on sama, jos sen vakioviite ja aloituspäivä ovat samat. Silloin tiedoston uudet linkit lisätään koneella jo olevaan tapahtumaan.

**Sarakkeiden ja rivityyppien nimet tulevat tiedoston mukana.** Jos edellinen rahastonhoitaja on käyttänyt MobilePayta tai OP:ta eri kielellä kuin sinä, vaihda nimet asetuksiin tuonnin jälkeen (ks. [Englanninkieliset tiedostot](#englanninkieliset-tiedostot)).

Tiedostossa ovat myös Maksuvalvonnan asetukset, viestipohjat ja mäppäyspohjat sekä nimet, jotka olet kirjoittanut vakioviitteille, tapahtumille ja linkeille. Maksuvalvonnan päätökset, käytettyjen maksujen tunnisteet, ilmoittautumisten mäppäykset ja Perinnän tapaukset eivät ole mukana. Teema ja kieli eivät myöskään siirry. Jos haluat siirtää aivan kaiken, kopioi koko tietokanta (ks. [Varmuuskopio ja sen palauttaminen](#varmuuskopio-ja-sen-palauttaminen)).

Myös aiempien versioiden asetustiedostot voi tuoda. Niissä on vain asetukset.

## Maksulinkit

Maksulinkeissä teet MobilePay-maksulinkin, QR-koodin ja maksuohjeen. Avaa Maksulinkit aloitusvalikosta.

![Maksulinkit-sivu, jossa valmis maksulinkki ja QR-koodi](../public/ohje/link-generator.png)

### Maksulinkin tekeminen

Täytä kohta **Maksun tiedot**:

1. **Myyntipaikka:** valitse myyntipaikka, jolle maksut menevät. Jos myyntipaikka ei ole listalla, valitse **Muu numero…** ja kirjoita lyhytnumero.
2. **Maksun kohde:** valitse, mistä maksu on. Tavallisesti valitset tapahtuman. Nimi, eräpäivä ja vakioviite tulevat silloin tapahtumalta, ja näet viitteen ja päivät listan alla.
3. **Summa** euroina, esimerkiksi 15 tai 12,50.
4. **Lukitse viesti:** kun ruutu on valittu, maksaja ei voi muuttaa viitettä. Summaa lukitus ei koske.

Jos tapahtumaa ei ole vielä listalla, valitse **Uusi**. Samassa ikkunassa voit lisätä myös uuden vakioviitteen. Kun tallennat, uusi tapahtuma on valmiiksi valittuna, ja lomakkeen muut tiedot säilyvät. Kentät on selitetty kohdassa [Vakioviitteen ja tapahtuman lisääminen](#vakioviitteen-ja-tapahtuman-lisääminen).

**Mitä valitset maksun kohteeksi:**

| Kohde | Milloin |
|---|---|
| Tapahtuma | Keräät maksuja tapahtumasta. Vain näin tehdyt maksut voit tarkistaa Maksuvalvonnassa. |
| Ilman tapahtumaa | Maksulla on vakioviite, mutta et vertaa maksuja ilmoittautuneisiin, esimerkiksi jäsenmaksut. Valinta on listalla vain, kun vakioviitteellä ei ole tapahtumia. |
| Ilman vakioviitettä | Maksulla ei ole vakioviitettä. Käytä tätä vain, jos viitettä ei ole. |

Kun valitset kohteen ilman tapahtumaa, lomakkeelle tulevat kentät **Nimi** ja **Eräpäivä** (valinnainen). Nimi näkyy maksuohjeessa ja tallennettujen linkkien listassa.

Listalla ovat vain avoimet tapahtumat. Tarkistetut tapahtumat ja arkistoidut vakioviitteet näkyvät vain, kun avaat lomakkeelle linkin, joka kuuluu niille, tai valitset Vakioviitteissä tapahtuman kohdalta **Tee maksulinkki**.

**Käytä vakioviitettä aina, kun voit.** Viite kulkee maksun viestinä MobilePayn raporttiin, ja Kirjanpito-työkalu jakaa myynnin sen perusteella tapahtumille. Maksut ilman viitettä jäävät riville ”Myynti ilman viitettä”, ja kohdistat ne itse. Jos myyntipaikan yhdessäkään maksussa ei ole viitettä, koko myynti on yhdellä rivillä ”Myynti”.

**Jos aiot tarkistaa tapahtuman maksut Maksuvalvonnassa,** anna tapahtumalle eräpäivä ja tallenna linkki. Maksuvalvonta saa hinnat tallennetuista linkeistä. Jos tapahtumalla on kaksi hintaa (esimerkiksi jäsenet ja muut), tee kummallekin hinnalle oma linkki samaan tapahtumaan.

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

Tallennetut linkit näkyvät sivun alaosassa kohdassa **Tallennetut linkit**. Lista säilyy vain tällä koneella.

Listalla tapahtuman linkin nimi, **Aloitus**, **Eräpäivä** ja **Tila** tulevat tapahtumalta. Jos muutat tapahtumaa Vakioviitteissä, myös lista muuttuu. Tilassa lukee **Tarkistettu**, kun tapahtuma on merkitty tarkistetuksi Maksuvalvonnassa. Muuten tila on tyhjä.

Aiemmasta versiosta siirretyllä linkillä voi olla nimen alla pienellä toinen nimi. Se on linkin vanha nimi, jos se oli eri kuin tapahtuman nimi.

Kun tallennat saman linkin uudelleen samaan kohteeseen, se siirtyy listan kärkeen eikä lisäänny toiseen kertaan.

Jokaisella rivillä on kolme painiketta:

- **Kopioi linkki**
- **Avaa lomakkeelle**: täyttää lomakkeen linkin tiedoilla, niin voit tehdä samanlaisen linkin uudelleen tai muuttaa sitä
- **Poista**. Jos poistit vahingossa, valitse ilmoituksesta **Kumoa**. Linkin poistaminen ei poista tapahtumaa eikä sen päätöksiä.

## Vakioviitteet

Vakioviitteissä pidät luetteloa kirjanpidon vakioviitteistä ja tapahtumista, joille keräät maksuja. Avaa Vakioviitteet aloitusvalikosta.

![Vakioviitteet-sivu, jossa vakioviitteiden alla ovat niiden tapahtumat](../public/ohje/vakioviitteet.png)

- **Vakioviite** on numero, jonka kirjanpito-ohjelma (esim. Kitsas) antaa. Se kulkee maksun viestinä ja kertoo, mihin maksu kuuluu. Sovellus ei keksi viitteitä, vaan luot ne kirjanpito-ohjelmassa.
- **Tapahtuma** on yksi kerta, jolta keräät maksuja, esimerkiksi Pikkujoulut 2027. Sillä on nimi, aloituspäivä ja eräpäivä, ja se kuuluu yhteen vakioviitteeseen.

Vakioviitteet ovat numerojärjestyksessä. Kunkin alla ovat sen tapahtumat, uusin ensin. Tapahtuman kohdalla näet päivät, linkkien määrän ja tilan **Avoin** tai **Tarkistettu**. Tilaa et voi muuttaa täällä, vaan vain [Maksuvalvonnassa](#maksuvalvonta).

Vakioviite voi olla myös ilman tapahtumia, esimerkiksi jäsenmaksuille. Silloin maksulinkit tehdään suoraan vakioviitteelle, ja sen kohdalla lukee esimerkiksi ”Ei tapahtumia · 2 linkkiä”.

### Vakioviitteen ja tapahtuman lisääminen

1. Valitse **Uusi vakioviite**. Kirjoita numero kirjanpito-ohjelmasta ja anna nimi, esimerkiksi Pikkujoulut. Sovellus tarkistaa tarkistenumeron.
2. Valitse vakioviitteen kohdalta **Uusi tapahtuma**. Anna nimi, aloituspäivä ja eräpäivä. Aloituspäivä on päivä, jona lähetät maksuohjeen. Eräpäivä on valinnainen, mutta ilman sitä et voi tarkistaa tapahtumaa Maksuvalvonnassa.
3. Valitse tapahtuman kohdalta **Tee maksulinkki**. Maksulinkit avautuu, ja tapahtuma on valmiiksi valittuna. Jos lomake oli kesken, sen muut tiedot säilyvät.

Jos vakioviitteellä on jo linkkejä ilman tapahtumaa, voit liittää ne ensimmäiseen tapahtumaan ruudulla **Liitä viitteen `<määrä>` linkkiä tähän tapahtumaan**. Jos et liitä niitä, vakioviitteen kohdalla lukee esimerkiksi ”Lisäksi 2 linkkiä ilman tapahtumaa.”

### Sama vakioviite seuraavana vuonna

Voit käyttää samaa vakioviitettä joka vuosi. Lisää sille silloin uusi tapahtuma, älä muuta vanhaa. Näin viime vuoden hinnat, linkit ja tila säilyvät.

Aloituspäivä kertoo, kumpaan tapahtumaan maksu kuuluu. Anna siksi aloituspäiväksi päivä, jona lähetät uudet linkit. Sitä ennen tulleet maksut kuuluvat vielä edelliseen tapahtumaan. Saman vakioviitteen tapahtumat eivät voi alkaa samana päivänä.

Tarkista edellinen tapahtuma Maksuvalvonnassa ennen uutta. Katso [Sama vakioviite useana vuonna](#sama-vakioviite-useana-vuonna).

### Muuttaminen

- **Tapahtuma:** valitse tapahtuman kohdalta **Muokkaa**. Voit muuttaa nimeä ja päiviä myös, kun tapahtuma on tarkistettu. Jos tapahtuma on siirretty vanhasta versiosta ilman aloituspäivää, sovellus pyytää sen nyt. Vakioviitettä et voi vaihtaa, kun tapahtumalla on linkkejä.
- **Vakioviite:** valitse vakioviitteen kohdalta **Muokkaa**. Nimen voit muuttaa aina. Numeron voit muuttaa vain, kun vakioviitteellä ei ole tapahtumia eikä linkkejä.

Jo lähetetyt maksulinkit eivät muutu, kun muutat nimeä tai päiviä.

### Arkistoiminen

Arkistoi vakioviite, jota et enää käytä: valitse **Muokkaa** ja **Arkistoi**. Se siirtyy sivun alaosan kohtaan **Arkistoidut** eikä näy enää, kun valitset maksulinkin kohdetta. Maksuvalvonta tunnistaa sen maksut yhä.

Saat vakioviitteen takaisin käyttöön, kun avaat kohdan **Arkistoidut** ja valitset **Muokkaa** ja **Palauta**.

### Poistaminen

- **Tapahtuma:** valitse tapahtuman kohdalta **Poista**. Samalla poistetaan tapahtuman linkit, Maksuvalvonnan päätökset, käytettyjen maksujen tunnisteet, perintätapaukset ja ilmoittautumisten mäppäys. Sovellus kertoo määrät ja kysyy ensin vahvistuksen. Poistoa ei voi perua.
- **Vakioviite:** valitse **Muokkaa** ja **Poista**. Voit poistaa vain vakioviitteen, jolla ei ole tapahtumia eikä linkkejä. Muut voit arkistoida.

Tapahtuman poistaminen ei mitätöi jo lähetettyjä linkkejä. Niillä voi yhä maksaa.

## Kirjanpito

Kirjanpito-työkalu tekee kuukauden MobilePay-kirjanpidon mekaanisen osan. Tarvitset kaksi asiaa:

- kuukauden **OP:n tiliotteen** CSV-tiedostona
- **MobilePayn raportit** CSV-tiedostoina.

Sovellus tekee niistä:

- tiliotteen, josta MobilePay-tilitykset on poistettu, valmiina tuotavaksi kirjanpito-ohjelmaan
- myyntipaikoittaiset tositerivit, jotka kirjaat käsin
- jokaisen myyntipaikan tositteen liitteen
- täsmäytyksen jokaisesta tilityksestä.

Tiedostoja ei tallenneta. Sovellus unohtaa ne, kun poistut Kirjanpidosta (ohjeessa käynti ei tyhjennä niitä).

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

Avaa aloitusvalikosta Kirjanpito. Pudota tiliote ja raportit kohtaan **Pudota CSV-tiedostot tähän** tai valitse ne painikkeella **Valitse tiedostot**. Voit lisätä tiedostoja yksi kerrallaan tai kaikki kerralla.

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
2. Tiedoston nimi on alkuperäinen nimi ja pääte `-ilman-mobilepay.csv`, esimerkiksi `tiliote-ilman-mobilepay.csv`. Valitse tallennuspaikka.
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

## Maksuvalvonta

Maksuvalvonta tarkistaa, ketkä tapahtuman ilmoittautuneista ovat maksaneet. Se vertaa Formsin ilmoittautumisia MobilePay-maksuihin ja OP:n tilille tulleisiin tilisiirtoihin ja kertoo jokaisesta tapahtumasta:

- ketkä ovat maksaneet
- ketkä eivät ole maksaneet, ja heidän sähköpostinsa valmiina kopioitaviksi
- mitkä maksut sinun pitää kuitata
- ketkä ovat maksaneet ilmoittautumatta
- kenen maksu on liian pieni tai liian suuri.

Tarvitset:

- **tapahtuman**, jolla on Vakioviitteissä eräpäivä ja jolle on tallennettu vähintään yksi maksulinkki
- **MobilePayn raportin** CSV-tiedostona
- **OP:n tiliotteen** CSV-tiedostona (valinnainen, mutta ilman sitä tilisiirtoja ei tarkisteta)
- tapahtuman **ilmoittautumiset** Formsista Excel-tiedostona (.xlsx) tai CSV-tiedostona.

**Maksuvalvonta ei arvaa.** Se kohdistaa maksun ilmoittautuneelle itse vain, kun maksussa on tapahtuman viite ja maksajan nimi vastaa yksiselitteisesti yhtä ilmoittautunutta. Kaikki muu näytetään ehdotuksena tai listana, ja sinä päätät.

Tiedostoja ei tallenneta. Sovellus unohtaa ne, kun poistut Maksuvalvonnasta. Käyttöohjeen tai [Perinnän](#perintä) avaaminen ei tyhjennä niitä. Sovellus muistaa vain käsin tekemäsi päätökset, ilmoittautumisten mäppäyksen, joidenkin käytettyjen maksujen tunnisteet (ilman nimiä) ja ne ihmiset, jotka siirrät perintään. Päätökset poistetaan, kun merkitset tapahtuman tarkistetuksi. Perintään siirretyt säilyvät, kunnes suljet heidän tapauksensa. Katso [Tietosuoja](#tietosuoja).

Alla on työnkulku vaihe vaiheelta.

### Tapahtumat tulevat Vakioviitteistä

Maksuvalvonnan lista on sama kuin tapahtumat sivulla [Vakioviitteet](#vakioviitteet):

- **nimi, aloituspäivä ja eräpäivä** ovat ne, jotka annoit tapahtumalle
- **hinnat** ovat tapahtuman tallennettujen linkkien summat, esimerkiksi 15,00 € / 20,00 €.

Jos jokin on väärin, korjaa se Vakioviitteissä tai Maksulinkeissä. Linkit, joilla ei ole tapahtumaa, eivät näy listassa.

### Sama vakioviite useana vuonna

Samalla vakioviitteellä voi olla tapahtuma joka vuosi. Maksussa näkyy vain viite, joten sovellus päättelee tapahtuman maksupäivästä: maksu kuuluu siihen tapahtumaan, jonka aikana se tuli. Tapahtuman aika alkaa sen aloituspäivästä ja päättyy, kun saman vakioviitteen seuraava tapahtuma alkaa.

Esimerkki: Pikkujoulut 2026 alkaa 1.11.2026 ja Pikkujoulut 2027 alkaa 1.11.2027. Lokakuussa 2027 tullut maksu kuuluu vuoden 2026 tapahtumaan ja marraskuussa 2027 tullut vuoden 2027 tapahtumaan.

Joku voi silti maksaa viime vuoden lipun vasta, kun uusi tapahtuma on jo alkanut. Siksi sovellus ei kohdista maksua itse, jos se voi kuulua muualle, vaan tekee ehdotuksen ja kertoo syyn:

- ”Samalla viitteellä on avoin tapahtuma …”: aiempaa tapahtumaa ei ole vielä tarkistettu, joten maksu voi olla myöhässä tullut maksu siihen.
- ”Maksu tuli tapahtuman … aikana.”: maksun päivä sopii toiseen tapahtumaan, mutta maksajan nimi tähän.
- ”Maksu on jo liitetty tapahtumaan …”: olet jo päättänyt maksusta toisessa tapahtumassa.
- ”Maksu tuli myyntipaikkaan, jota ei ole tapahtuman … linkeissä.”: maksaja on voinut käyttää toisen tapahtuman linkkiä.
- ”Viitteellä on myös linkkejä ilman tapahtumaa …”: maksu on voinut tulla linkistä, joka ei kuulu mihinkään tapahtumaan.

Mitä kussakin tilanteessa teet, lukee kohdassa [Tulokset ja summat](#tulokset-ja-summat).

**Näin selviät vähimmällä työllä:**

- Tarkista vanhin tapahtuma ensin ja merkitse se tarkistetuksi. Sen jälkeen se ei enää estä seuraavan vuoden maksujen kohdistamista.
- Jos et aio tarkistaa vanhaa tapahtumaa, valitse sen kohdalla **Sulje tarkistamatta**.
- Valitse samaan tarkistukseen kaikki saman vakioviitteen avoimet tapahtumat, joiden eräpäivä on mennyt.

### 1. Valitse tapahtumat

Avaa aloitusvalikosta Maksuvalvonta. Kohdassa **1. Valitse tapahtumat** tapahtumat ovat kahdessa ryhmässä:

- **Tarkistamattomat:** eräpäivän mukaan, vanhin ensin. Jokaisen kohdalla näkyvät nimi, viite, hinnat ja aikaväli aloituksesta eräpäivään. Jos samalla vakioviitteellä on useita tapahtumia, päivät ovat nimen perässä.
- **Tarkistetut:** tapahtumat, jotka olet merkinnyt tarkistetuiksi. Ryhmä on oletuksena suljettu. Painike **Avaa uudelleen** palauttaa tapahtuman tarkistamattomiin.

Valitse ruuduista tapahtumat, jotka haluat tarkistaa. Voit valita useita tapahtumia yhtä aikaa. Valita voi vain tapahtuman, jonka eräpäivä on mennyt ja jolla on vähintään yksi maksulinkki. Muiden kohdalla lukee syy, esimerkiksi ”Eräpäivä ei ole vielä mennyt.”

**Sulje tarkistamatta** siirtää tapahtuman tarkistettuihin ilman, että maksuja käydään läpi. Et tarvitse siihen tiedostoja, linkkejä etkä eräpäivää. Käytä sitä, kun olet tarkistanut tapahtuman muualla tai et aio tarkistaa sitä lainkaan. Sovellus kysyy ensin vahvistuksen, koska tapahtuman tallennetut päätökset poistetaan. Jos tapahtuman tulokset ovat sivulla, kysymys kertoo myös, moniko maksamaton tai vajaasti maksanut ei ole perinnässä. Katso [vaihe 8](#8-merkitse-tapahtuma-tarkistetuksi).

![Maksuvalvonta: kaksi tapahtumaa valittuna ja latausohje](../public/ohje/taxman-valinta.png)

**Valitse samalla kertaa kaikki tapahtumat, joiden eräpäivä on mennyt.** Silloin maksu, jossa on väärän tapahtuman viite tai ei viitettä lainkaan, löytää oikean ilmoittautuneen. Katso [Miten Maksuvalvonta päättelee, kuka maksoi](#miten-maksuvalvonta-päättelee-kuka-maksoi).

### 2. Lataa tiedostot

Kohta **2. Lataa tiedostot** kertoo, miltä ajalta tiedostot ladataan. Aikaväli alkaa valittujen tapahtumien aikaisimmasta aloituspäivästä ja päättyy tähän päivään.

1. **MobilePay:** kirjaudu MobilePayn yritysportaaliin ja lataa ohjeessa mainittujen myyntipaikkojen raportti CSV-muodossa tältä aikaväliltä. **Valitse latauksessa Henkilökohtaiset tiedot.** Muuten raportista puuttuvat maksajan nimi ja viesti. Ohjeessa on tapahtumamyynnin myyntipaikka (ks. [Maksuvalvonta-osio](#maksuvalvonta-osio)) ja lisäksi kaikki myyntipaikat, joille valittujen tapahtumien vakioviitteillä on linkkejä, myös muiden vuosien linkkejä. Lataa jokaisen raportti. Muuten osa maksuista voi puuttua.
2. **OP:** lataa tilin tapahtumat CSV-tiedostona samalta aikaväliltä. Tiliote on valinnainen, mutta ilman sitä tilisiirtoja ei tarkisteta, ja tilisiirrolla maksaneet näkyvät maksamattomina.
3. **Ilmoittautumiset:** avaa tapahtuman lomake Microsoft Formsissa ja lataa vastaukset Excel-tiedostona. Käytä tiedostoa sellaisenaan. CSV-tiedosto käy myös.

Pidempi aikaväli ei haittaa, joten voit käyttää samoja raportteja ja tiliotteita kuin Kirjanpito-työkalussa, jos ne kattavat aikavälin. Älä avaa ja tallenna MobilePayn tai OP:n tiedostoja Excelissä.

Ohjeen lopussa lukee: ”Tämän päivän maksut voivat puuttua vielä, ja tilisiirrot näkyvät OP:lla yleensä seuraavana pankkipäivänä. Jos odotat vielä maksuja, aja tarkistus uudelleen myöhemmin.”

### 3. Pudota tiedostot

Kohdassa **3. Pudota tiedostot** on kahdenlaisia pudotuskohtia:

- **Pudota OP:n ja MobilePayn CSV-tiedostot tähän:** MobilePayn raportit ja OP:n tiliotteet. Sovellus tunnistaa tiedoston tyypin sen sarakkeista samalla tavalla kuin Kirjanpito-työkalu. Toisin kuin Kirjanpito-työkalussa, tiliotteita ja raportteja saa olla useita. Päällekkäiset rivit lasketaan vain kerran.
- **`<tapahtuma>`: Ilmoittautumiset:** jokaisella valitulla tapahtumalla on oma kohtansa. Pudota siihen sen tapahtuman Forms-vienti (.xlsx tai .csv). **Vaihda tiedosto** korvaa tiedoston.

Tiedostolistassa näkyy jokaisesta maksutiedostosta **Luettu** tai **Ei käytössä**, tyyppi, rivimäärä ja kirjauspäivien aikaväli. Jos pudotat tiedoston, joka ei ole OP:n tiliote eikä MobilePayn raportti, se näkyy listassa tilassa Ei käytössä, ja sen alla kerrotaan syy, esimerkiksi ”Tuntematon tiedosto”. Väärä ilmoittautumistiedosto, esimerkiksi vanha .xls-tiedosto, saa viestin ”Ilmoittautumistiedostoa ei voitu lukea.” Jos tiedoston rivit kattavat selvästi lyhyemmän ajan kuin aikaväli, tiedoston alla on huomautus. Poista tiedosto roskakorikuvakkeella. **Tyhjennä** poistaa kaikki tiedostot mutta säilyttää valitut tapahtumat ja päätökset.

Tulokset lasketaan uudelleen aina, kun lisäät tai poistat tiedoston tai muutat mäppäystä.

### 4. Mäppää ilmoittautumisten sarakkeet

Kun pudotat ilmoittautumistiedoston, sen alle tulee taulukko tiedoston sarakkeista. Jokaisesta sarakkeesta näkyvät otsikko, kolme ensimmäistä arvoa ja **Rooli**. Rooli kertoo, mitä sarakkeessa on:

| Rooli | Mitä sarakkeessa on |
|---|---|
| Ohita | Tietoa, jota ei tarvita, esimerkiksi aloitus- ja valmistumisaika. |
| Sähköposti | Ilmoittautuneen sähköposti. Sarakkeita voi olla useita. Niistä käytetään ensimmäistä täytettyä, ja arvo ”anonymous” ohitetaan. |
| Nimi, lähde 1–3 | Ilmoittautuneen nimi. Samaan lähteeseen voi yhdistää useita sarakkeita, esimerkiksi etunimet ja sukunimen. Eri lähteet ovat saman ihmisen vaihtoehtoisia nimiä, esimerkiksi kirjautumisen nimi (lähde 1) ja itse kirjoitettu nimi (lähde 2). Täsmäytys käyttää niistä parasta osumaa. Arvo ”anonymous” (anonyymi vastaus) ohitetaan, joten nimeksi tulee itse kirjoitettu nimi. |
| Hintaluokka | Vastaus, josta lipun hinta riippuu, esimerkiksi jäsenyys. |
| Maksajan nimi | Kenttä, johon ilmoittautuja kirjoittaa maksajan nimen, jos joku muu maksaa hänen lippunsa. |
| Tunnus | Formsin vastausnumero. Sitä käytetään ilmoittautuneen tunnisteena, jos sähköpostia ei ole. |

Sovellus ehdottaa roolit sarakkeiden otsikoista. Hintaluokkaa se ehdottaa vain sarakkeelle, jonka vastauksissa on tapahtuman hinta ja jossa on enintään 12 eri vastausta. Formsin kirjautumissarakkeiden perässä lukee ”(kirjautuminen)”. Tarkista ehdotukset ja korjaa ne tarvittaessa.

![Ilmoittautumisten mäppäys: sarakkeet, roolit, hinnat ja esikatselu](../public/ohje/taxman-mappays.png)

**Hintaluokka:** jos tapahtumalla on useampi hinta, anna rooli Hintaluokka sarakkeelle, jonka vastaus ratkaisee hinnan. Sen alle tulee jokaisesta vastauksesta rivi, johon kirjoitat summan. Jos hintaluokkasarakkeita on useita, niiden summat lasketaan yhteen, esimerkiksi perushinta ja lisävalinta. Jos tapahtumalla on vain yksi hinta, hintaluokkaa ei tarvita, ja jokaiselta odotetaan sitä hintaa.

- **Ehdotetut summat:** jos vastauksessa on tapahtuman hinta (esimerkiksi ”Jäsen (15 €)”), sovellus täyttää sen summaksi, ja summan vieressä lukee **ehdotus**. Ehdotus on vain arvaus vastauksen tekstistä.
- **Vahvista summat:** tarkista summat ja valitse **Vahvista summat**. Ennen sitä tapahtuman maksuja ei tarkisteta, ja tapahtuman kortissa lukee ”Tarkista hintaluokkien summat ja vahvista ne, niin maksut tarkistetaan.” Vain painike vahvistaa summat. Kun kirjoitat tai muutat summan, se on oma summasi, ja sen rivin ehdotus-merkintä häviää, mutta muiden rivien ehdotukset jäävät odottamaan vahvistusta. Vahvistuksen jälkeen ehdotus-merkinnät häviävät. Kun jokaisella vastauksella on summa, hintojen alla lukee ”Summat vahvistettu.” Jos jokin summa puuttuu, sen kertoo esikatselun yläpuolella oleva huomautus. Jos annat jollekin sarakkeelle roolin Hintaluokka tai poistat sen, summat pitää vahvistaa uudelleen.
- **Tyhjä vastaus:** tyhjällä vastauksella (rivi ”(tyhjä)”) ei ole oletussummaa. Jos esimerkiksi lisävalinnan jättäminen tyhjäksi tarkoittaa, ettei siitä makseta, kirjoita tyhjän vastauksen summaksi 0. Sovelluksen aiemmat versiot antoivat tyhjälle vastaukselle automaattisesti 0 €. Sellainen tallennettu 0 € poistetaan, joten kirjoita 0 uudelleen, jos se on oikein.
- **Summa puuttuu:** jos vastaukselle ei ole summaa, näiden ilmoittautuneiden summaa ei tarkisteta (Summa tarkistamatta), ja esikatselun yläpuolella on huomautus ”Hintaluokalle "`<arvo>`" ei ole annettu summaa.” Sovellus ei koskaan oleta puuttuvaa summaa nollaksi.

**Esikatselu** näyttää ilmoittautuneet nimineen, sähköposteineen ja odotettuine summineen (50 ensimmäistä). Sen yläpuolella ovat mahdolliset huomautukset, esimerkiksi ilmoittautunut ilman nimeä. Ne on selitetty kohdassa [Ilmoittautumiset ja mäppäys](#ilmoittautumiset-ja-mäppäys).

Maksut tarkistetaan, kun vähintään yhdellä sarakkeella on nimirooli ja, jos tapahtumalla on useampi hinta, yhdellä sarakkeella on rooli Hintaluokka ja hintaluokkien summat on vahvistettu.

**Mäppäys tallentuu tapahtumalle,** kun muutat sitä. Kun pudotat saman tapahtuman tiedoston myöhemmin uudelleen, roolit, summat ja vahvistus ovat valmiina. Jos tiedostossa on uusia sarakkeita, sovellus ehdottaa niille roolit. Hintaluokan vastauksista tallentuvat vain ne, joille on annettu summa, joten muut vastaukset (esimerkiksi nimet väärin valitussa sarakkeessa) eivät jää talteen.

**Tallenna pohjaksi:** jos käytät samaa lomaketta muissakin tapahtumissa, kirjoita kohtaan **Pohjan nimi** nimi ja valitse **Tallenna**. Pohjaan tallentuvat vain sarakkeiden otsikot ja roolit, ei summia eikä vastauksia, koska hinnat vaihtelevat tapahtumittain. Kun pudotat uuden tapahtuman lomakkeen, jossa ovat kaikki pohjan sarakkeet, sovellus käyttää pohjaa ja kertoo siitä. Pohjat ovat asetuksissa ja ovat mukana, kun viet tiedot tiedostoon.

### 5. Lue tulokset

Kun maksutiedosto ja tapahtuman ilmoittautumiset on lisätty ja roolit valittu, jokainen valittu tapahtuma saa oman korttinsa. Korttien yläpuolella ovat koko ajon huomautukset, esimerkiksi jos OP:n tiliote puuttuu, sekä varoitus, jos sama maksu on päätetty useammassa tapahtumassa (katso [vaihe 6](#6-tee-päätökset)).

![Tapahtuman kortti: yhteenveto, ehdotukset ja maksamattomat, joista yksi on jo perinnässä](../public/ohje/taxman-tulokset.png)

**Yhteenveto** on kortin ylälaidassa:

- **Odotettu:** ilmoittautuneiden odotettujen summien summa ja ilmoittautuneiden määrä. Selvitetyiksi merkityt ilmoittautuneet eivät ole mukana summassa.
- **Saatu:** ilmoittautuneille kohdistettujen maksujen summa sekä Maksaneet ilman ilmoittautumista -listan maksujen summa, kun maksussa on tämän tapahtuman viite. Jos samalla vakioviitteellä on useita tapahtumia, maksu lasketaan vain siihen, jonka aikana se tuli, ellet liitä sitä itse toiseen.
  Saatu on eritelty riveille **MobilePay viitteellä**, **MobilePay ilman viitettä** ja **Tilisiirto** kappalemäärineen. MobilePay ilman viitettä tarkoittaa maksuja, joissa ei ole tämän tapahtuman viitettä.
  Niiden alla näkyvät tarvittaessa maksut, jotka eivät ole mukana saadussa summassa: ”Lisäksi usean tapahtuman viitteellä: `<määrä>` kpl, `<summa>` €” ja ”Lisäksi selvitetyiksi merkittyjä maksuja: `<määrä>` kpl, `<summa>` €”.
- Perintätapaukset, jotka kannattaa tarkistaa: ”`<määrä>` maksaneella on yhä avoin perintätapaus.”, ”`<määrä>` maksaneella voi olla avoin perintätapaus. Tarkista Perinnästä.” ja ”`<määrä>` perintätapausta ei löydy ilmoittautumisista. Tarkista ne Perinnästä.” Rivit näkyvät vain tarvittaessa.
- Kappalemäärät: maksettu, kuitattavaa, maksamatta, ilman ilmoittautumista ja summapoikkeamaa.

**Saatu ei sisällä** näitä (kahden jälkimmäisen määrä ja summa näkyvät Lisäksi-riveillä):

- **ehdotuksia, joita et ole vielä hyväksynyt**
- **maksuja, joissa on useamman tapahtuman viite.** Ne näkyvät jokaisen mainitun tapahtuman Maksaneet ilman ilmoittautumista -listassa, mutta niitä ei lasketa minkään tapahtuman saatuun summaan, jotta sama raha ei näy kahdesti
- **selvitetyiksi merkittyjä maksuja.** Ne näkyvät Selvitetyt-listassa. Jos olet merkinnyt selvitetyksi ilmoittautuneen, hänelle kohdistetut maksut sen sijaan lasketaan mukaan.

Ota nämä huomioon, kun vertaat saatua summaa kirjanpidossa tapahtumaprojektin myyntiin. Kortissa lukee lisäksi: ”Kirjanpidon viitejaossa MobilePay-maksut, joiden viestissä on muutakin kuin viite, ovat ilman viitettä -rivillä.” Maksuvalvonta löytää viitteen myös viestistä, jossa on muuta tekstiä (esimerkiksi ”1834 Matti Meikäläinen”). Kirjanpito-työkalu taas jakaa myynnin viitteelle vain, kun koko viesti on viite. Siksi Kirjanpito-työkalun viitejaossa saman viitteen summa voi olla pienempi, ja erotus on kirjanpidossa rivillä Myynti ilman viitettä.

Jokaisen summan vieressä on kopiointipainike. Se kopioi luvun muodossa `1234,50`.

Yhteenvedon alla ovat listat:

| Lista | Mitä siinä on |
|---|---|
| Kuitattavat ehdotukset | Maksut, jotka sovellus ehdottaa jollekulle mutta ei kohdista itse: taso (Varma tai Todennäköinen, heikot omana ryhmänään Heikot ehdotukset), maksaja, ehdotettu ilmoittautunut, viesti, summa, päivä, kanava ja syy. |
| Hylätyt ehdotukset | Maksut, joiden ehdotuksen hylkäsit tässä tapahtumassa ja jotka eivät näy kortin muissa listoissa eivätkä viitteettömien listassa, esimerkiksi koska ne ovat ehdotuksena toisessa tapahtumassa. |
| Maksamatta | Ilmoittautuneet, joille ei ole kohdistettu yhtään maksua: nimi, sähköposti ja odotettu summa. |
| Maksaneet ilman ilmoittautumista | Maksut, joissa on tapahtuman viite, mutta maksajan nimi ei vastaa ketään ilmoittautunutta, esimerkiksi myyty lippu. |
| Summapoikkeamat | Ilmoittautuneet, joiden maksut eivät vastaa odotettua summaa: Vajaa, Tuplamaksu, Useampi lippu?, Liian suuri tai Summa tarkistamatta. |
| Selvitetyt | Maksut ja ilmoittautuneet, jotka olet merkinnyt selvitetyiksi, huomautuksineen. |
| Maksettu | Ilmoittautuneet, joiden maksut vastaavat odotettua summaa. Lista on oletuksena suljettu. Jokaisen maksun kohdalla lukee, kohdistuiko se automaattisesti vai päätöksellä. Automaattisen maksun vieressä on **Ei kuulu tälle**. |

**Perinnässä olevan ihmisen rivillä** on merkintä ja linkki **Avaa Perinnässä**, joka vie hänen tapauksensa kohdalle [Perinnässä](#perintä):

- **”Perinnässä · 15,00 € · viimeksi 12.1.2027”** tai **”Perinnässä · 15,00 € · ei yhteyttä”:** tapauksen summa ja viimeisin yhteydenotto.
- **”Perinnässä 15,00 € · puuttuu nyt 10,00 €”:** puuttuva summa on eri kuin tapauksen summa, esimerkiksi koska osa on maksettu. **Päivitä perinnän summa** vaihtaa tapaukseen nyt puuttuvan summan. Sovellus ei vaihda sitä itse, koska olet voinut pienentää summaa esimerkiksi käteismaksun takia.
- **”Perintätapaus on yhä auki.”:** henkilö on maksanut tai merkitty selvitetyksi, tai hänen maksunsa pitää muuten tarkistaa. Sulje tapaus Perinnässä, jos maksua ei enää odoteta.

Jos ilmoittautuneella on sähköposti, sovellus yhdistää tapauksen häneen vain, kun myös nimi on sama. Jos se ei ole varma, rivillä lukee ”Samalla sähköpostilla on avoin perintätapaus – tarkista Perinnästä.” Näin voi käydä, kun kahdella ihmisellä on sama sähköposti tai kun nimeä on korjattu ilmoittautumistiedostossa siirron jälkeen. Katso [Tulokset ja summat](#tulokset-ja-summat).

Jos ilmoittautuneella ei ole sähköpostia, tapaus yhdistetään Formsin vastausnumerolla, eikä nimen korjaaminen haittaa. Jos vastausnumeroakaan ei ole, sovellus tunnistaa hänet vain nimestä. Kun nimeä korjataan, sovellus ei enää löydä tapausta: kortissa lukee ”1 perintätapaus ei löydy ilmoittautumisista. Tarkista se Perinnästä.”, ja rivillä on taas **Siirrä perintään**. **Katso silloin Perinnästä, onko hänellä jo tapaus, ennen kuin siirrät hänet tai koko listan.** Muuten hänelle tulee toinen tapaus samasta maksusta.

Korttien alla voi olla vielä lista **Viitteettömät maksut, joille ei löytynyt ilmoittautunutta**. Siinä ovat maksut, joissa ei ole mitään luettelosi vakioviitettä ja joille sovellus ei löytänyt ilmoittautunutta mistään valitusta tapahtumasta:

- tapahtumamyynnin myyntipaikan MobilePay-maksut tapahtumien aikaväliltä
- tilisiirrot, joiden summa on jonkin valitun tapahtuman hinta tai sen monikerta ja jotka on tehty sen tapahtuman aikavälillä.

Sarakkeessa **Kanava** lukee MobilePay tai Tilisiirto. Kummankin kanavan maksun voi liittää ilmoittautuneeseen tai merkitä selvitetyksi samalla tavalla.

### Miten Maksuvalvonta päättelee, kuka maksoi

**Viite.** Sovellus etsii vakioviitettä MobilePay-maksun viestistä sekä tilisiirron viitteestä ja viestistä. Viestissä saa olla muutakin tekstiä: ”1834”, ”18 34”, ”1834 Matti Meikäläinen” ja ”Pikkujoulut 1834” löytävät kaikki viitteen 1834. Viitteeksi kelpaavat vain numerot, jotka ovat luettelossa [Vakioviitteet](#vakioviitteet), myös arkistoidut. Siksi esimerkiksi puhelinnumero tai summa ei näytä viitteeltä.

**Nimi.** Sovellus vertaa ilmoittautuneen nimeä erikseen maksajan nimeen ja maksun viestissä olevaan nimeen, ja parempi osuma ratkaisee. Jos mäppäyksessä on Maksajan nimi -sarake, sitä verrataan maksajan nimeen. Isot ja pienet kirjaimet, ä- ja ö-kirjaimet, sanojen järjestys ja maksajan ylimääräiset sanat eivät haittaa: ”Matti Meikäläinen”, ”MEIKÄLÄINEN MATTI” ja ”Matti Olavi Meikalainen” ovat sama nimi. Osumalla on taso:

| Taso | Milloin |
|---|---|
| Varma | Ilmoittautuneen nimessä on vähintään kaksi sanaa, ja jokainen niistä löytyy maksajan nimestä. |
| Todennäköinen | Kaikki sanat paitsi yksi löytyvät, ja se yksi eroaa yhdellä kirjaimella tai on lyhennetty (esimerkiksi Jere ja Jeremias). |
| Heikko | Vain osa nimestä täsmää, esimerkiksi sukunimi. |

**Sovellus kohdistaa maksun itse** vain, kun kaikki nämä pätevät:

- maksussa on tämän tapahtuman viite eikä muita vakioviitteitä
- maksu ei voi kuulua saman vakioviitteen toiseen tapahtumaan tai linkkiin (ks. [Sama vakioviite useana vuonna](#sama-vakioviite-useana-vuonna))
- et ole jo liittänyt maksua tapahtumaan, jota et nyt valinnut, etkä merkinnyt sitä siellä selvitetyksi
- taso on Varma
- vain yksi ilmoittautunut on Varma-tasolla, kun ne, jotka ovat jo maksaneet koko summansa, jätetään pois. Jos kaikki parhaalla tasolla olevat ovat jo maksaneet täyden summan, yksittäinen osuma kohdistetaan silti itse, ja se näkyy Summapoikkeamissa tilassa Tuplamaksu.
- maksu ei ole hyvitys
- et ole hylännyt tämän maksun ehdotusta tässä tapahtumassa.

Kaikki muu on **ehdotus**, jonka hyväksyt tai hylkäät:

- Todennäköinen ja Heikko ovat aina ehdotuksia.
- Jos kaksi ilmoittautunutta osuu yhtä hyvin (esimerkiksi sisarukset), ehdotuksessa ovat molemmat ja syy ”Kaksi yhtä hyvää vaihtoehtoa.” Jos maksun summa sopii vain toisen puuttuvaan summaan, ehdotuksessa on vain hän, mutta sinun pitää silti hyväksyä se.
- Kun olet hylännyt maksun ehdotuksen, sovellus ei enää kohdista maksua itse siinä tapahtumassa.

**Maksut ilman viitettä** ovat aina ehdotuksia:

- **MobilePay:** tapahtumamyynnin myyntipaikan maksua ilman viitettä verrataan valittujen tapahtumien niihin ilmoittautuneisiin, jotka eivät ole vielä maksaneet koko summaansa ja joita ei ole merkitty selvitetyiksi. Maksu otetaan mukaan vain, jos se on tehty tapahtuman aloituspäivän ja tämän päivän välillä. Jos sopivaa ilmoittautunutta ei löydy, maksu on listalla Viitteettömät maksut, joille ei löytynyt ilmoittautunutta. Jos maksu sopii useamman tapahtuman ilmoittautuneelle, se näkyy ehdotuksena kaikissa. Kun hyväksyt sen yhdessä, se poistuu muista.
- **Tilisiirto:** tilisiirto ilman viitettä otetaan mukaan vain, jos sen summa on tapahtuman hinta tai sen monikerta ja se on tehty tapahtuman aloituspäivän ja tämän päivän välillä. Jos maksajan nimi osuu ilmoittautuneeseen, se on ehdotus. Muuten se on listalla Viitteettömät maksut, joille ei löytynyt ilmoittautunutta. Muita tilisiirtoja ei näytetä, koska tilille tulee paljon muitakin maksuja.

**Väärä viite.** Jos maksussa on tapahtuman A viite, mutta maksajan nimi ei osu kehenkään A:n ilmoittautuneeseen ja osuu samalla kertaa valitun tapahtuman B ilmoittautuneeseen (vähintään Todennäköinen), maksu ehdotetaan B:lle syyllä ”Maksussa on tapahtuman A viite.” Jos hylkäät ehdotuksen, maksu palaa A:n Maksaneet ilman ilmoittautumista -listaan.

**Valitsematta jääneet tapahtumat.** MobilePay-maksut, jotka kuuluvat tapahtumaan, jota et valinnut, ohitetaan. Niiden määrä kerrotaan tulosten yläpuolella. Poikkeus: jos olet valinnut saman vakioviitteen aiemman tapahtuman ja maksajan nimi sopii siinä johonkuhun, joka ei ole vielä maksanut, maksu näytetään siellä ehdotuksena.

**Toisessa tapahtumassa päätetyt maksut.** Jos olet jo liittänyt maksun tapahtumaan, jota et nyt valinnut, tai merkinnyt sen siellä selvitetyksi, sovellus ei kohdista sitä itse muualle. Jos maksaja osuu valitun tapahtuman ilmoittautuneeseen, maksu on ehdotus, jonka syy on ”Maksu on jo liitetty tapahtumaan …”. Muuten maksua ei lasketa valitun tapahtuman saatuun summaan, vaan se on mukana valitsematta jääneiden määrässä. Kaksi poikkeusta: maksu ilman viitettä jää viitteettömien listaan, ja maksu, jossa on useamman tapahtuman viite, näkyy yhä muiden viitteidensä tapahtumissa. Jos liität sellaisen maksun uudelleen, aiempi päätös poistuu.

Sama koskee maksua, jonka olet liittänyt toiseen valittuun tapahtumaan, jos sen ilmoittautuneita ei ole vielä lisätty tai maksaja ei ole niissä: maksu on vain ehdotus, joka kertoo aiemmasta päätöksestä.

**Puuttuvat ilmoittautumiset.** Jos samalla vakioviitteellä on useita tapahtumia ja jonkin valitun tapahtuman ilmoittautumiset puuttuvat tai ovat kesken, sen maksuja ei voi verrata. Niidenkin määrä kerrotaan tulosten yläpuolella. Tee mäppäys valmiiksi, ennen kuin lähetät muistutuksia.

**Jo käytetyt maksut.** Kun liität tapahtumaan maksun, joka tuli toisen tapahtuman aikana, ilman viitettä tai väärällä viitteellä, sovellus muistaa maksun myös, kun olet merkinnyt tapahtuman tarkistetuksi. Näin samaa maksua ei lasketa uudelleen toiseen tapahtumaan. Tulosten yläpuolella kerrotaan, montako tällaista maksua jätettiin pois ja missä tapahtumissa ne on käytetty.

**Summa.** Ilmoittautuneelle kohdistettujen maksujen yhteissummaa verrataan odotettuun summaan. Yhdellä ilmoittautuneella voi olla useita maksuja. Jos odotettu summa on 0 €, ilmoittautunut näkyy maksaneena. Poikkeamat näkyvät Summapoikkeamat-listassa ([Tulokset ja summat](#tulokset-ja-summat)). Hyvityksiä ei kohdisteta itse. Jos liität hyvityksen ilmoittautuneeseen, se vähentää maksettua summaa.

### 6. Tee päätökset

Käy listat läpi ylhäältä alas:

| Painike | Missä | Mitä tapahtuu |
|---|---|---|
| Hyväksy | Kuitattavat ehdotukset | Maksu kohdistuu ehdotettuun ilmoittautuneeseen. Jos vaihtoehtoja on useita, valitse oikea painikkeesta **Hyväksy: `<nimi>`**. |
| Hylkää | Kuitattavat ehdotukset | Ehdotus hylätään. Maksu, jossa on tapahtuman viite, palaa Maksaneet ilman ilmoittautumista -listaan ja viitteetön maksu (MobilePay tai tilisiirto) viitteettömien listaan, ellei sitä ehdoteta toisessa tapahtumassa. Toisen tapahtuman aikana tullut maksu palaa sen tapahtuman maksuihin. Jos maksu ei näy tämän kortin muissa listoissa eikä viitteettömien listassa, se näkyy listassa Hylätyt ehdotukset. |
| Liitä ilmoittautuneeseen… | Maksaneet ilman ilmoittautumista ja viitteettömien lista | Valitse ilmoittautunut ja **Liitä**. Maksu kohdistuu hänelle, esimerkiksi kun joku on maksanut toisen ilmoittautuneen lipun. Valikossa ovat kaikkien valittujen tapahtumien ilmoittautuneet tapahtumittain, joten voit liittää maksun myös toisen tapahtuman ilmoittautuneeseen. Päätös tallentuu sen tapahtuman päätöksiin. |
| Merkitse selvitetyksi… (maksu) | Maksaneet ilman ilmoittautumista ja viitteettömien lista | Kirjoita huomautus ja **Tallenna** (tai Enter). Maksu siirtyy Selvitetyt-listaan. |
| Merkitse selvitetyksi… (ilmoittautunut) | Maksamatta ja Summapoikkeamat | Kirjoita huomautus, esimerkiksi ”maksoi Matin kanssa”. Ilmoittautunut poistuu maksamattomista ja sähköpostilistalta, eikä häneltä odotettua summaa lasketa mukaan. Hänelle ei enää ehdoteta maksuja, joissa ei ole viitettä. |
| Ei kuulu tälle | Maksettu ja Summapoikkeamat (automaattisesti kohdistettu maksu) | Sovellus ei enää kohdista maksua itse tässä tapahtumassa. Maksu muuttuu ehdotukseksi toiselle ilmoittautuneelle tai, jos muita ei ole, siirtyy listalle Maksaneet ilman ilmoittautumista tai Hylätyt ehdotukset. Maksu poistuu ilmoittautuneen maksuista. Voit perua painikkeella **Kumoa** kohdassa ”Hylätty ehdotus”. |
| Kumoa | Maksettu ja Summapoikkeamat (päätöksellä kohdistettu maksu), Selvitetyt, hylätyn ehdotuksen merkintä ”Hylätty ehdotus” | Peruu päätöksen. |

Jokainen päätös tallentuu heti, ja tulokset lasketaan uudelleen. Voit siis keskeyttää tarkistuksen ja jatkaa myöhemmin: pudota tiedostot uudelleen, niin päätökset ovat voimassa. Päätös koskee tiettyä maksua ja ilmoittautunutta, joten se pysyy voimassa, vaikka lataisit tiedostot eri aikaväliltä.

**Ryhmämaksu:** jos yksi on maksanut usean lipun, kohdista maksu hänelle ja merkitse muut selvitetyiksi huomautuksella. Maksajan kohdalla lukee silloin ”Useampi lippu?”, mikä on oikein.

Kortin yläreunan **Poista tallennetut päätökset** poistaa tapahtuman kaikki päätökset vahvistuksen jälkeen. **Tyhjennä** ei poista päätöksiä.

**Sama maksu kahdessa tapahtumassa:** maksu voi kuulua vain yhteen tapahtumaan. Kun liität maksun tai merkitset sen selvitetyksi, sovellus poistaa saman maksun aiemman liitoksen tai selvityksen muista tapahtumista. Jos tallennetuissa päätöksissä on silti sama maksu useammassa tapahtumassa, korttien yläpuolella on varoitus ”Sama maksu on päätetty useammassa tapahtumassa (`<tapahtumat>`). Se lasketaan tapahtumaan `<tapahtuma>`. Poista ylimääräinen päätös.” Varoituksessa näkyvät myös maksaja, summa, päivä ja kanava.

- Jos maksu kuuluu tapahtumaan, johon se lasketaan, valitse varoituksen painike **Poista ylimääräinen päätös**. Sovellus kysyy ensin ”Poistetaanko maksun päätös tapahtumista `<tapahtumat>`? Maksu lasketaan sen jälkeen vain tapahtumaan `<tapahtuma>`.” Jos jokin niistä tapahtumista ei ole valittuna, kysymyksen perässä lukee ”Tapahtumaa `<tapahtuma>` ei ole valittu, joten et näe sen päätöstä nyt.” Kun valitset OK, saman maksun päätökset poistetaan muista tapahtumista, myös valitsematta jääneistä. Jos et ole varma, peruuta, valitse myös se tapahtuma ja katso tilanne uudelleen.
- Jos maksu kuuluu toiseen tapahtumaan, valitse **Kumoa** maksun kohdalla siinä tapahtumassa, johon se nyt lasketaan. Silloin toisen tapahtuman päätös tulee voimaan.

### 7. Kopioi sähköpostit ja viestit

Maksamatta-listan yläpuolella ovat painikkeet:

- **Kopioi sähköpostit (BCC):** kopioi maksamattomien sähköpostit puolipisteellä erotettuina. Liitä ne sähköpostin piilokopiokenttään (BCC). Jos joltakulta puuttuu sähköposti, painikkeen alla lukee, keneltä.
- **Kopioi muistutusviesti** ja **Kopioi perintäviesti:** kopioivat viestipohjan tapahtuman tiedoilla täytettynä: tapahtuma, hinta, eräpäivä, viite, saaja ja tilinumero, ja jos tapahtumalla on yksi hinta, myös MobilePay-linkki. Viesti on sama kaikille, joten siinä ei ole nimeä.
- **Rivien viesti: Muistutus / Perintä** valitsee, kumman viestin rivien **Kopioi viesti** -painike kopioi. Rivin viestissä on lisäksi ilmoittautuneen nimi ja hänen puuttuva summansa.

Summapoikkeamat-listassa on vastaava **Kopioi vajaasti maksaneiden sähköpostit (BCC)**, ja vajaasti maksaneen rivillä on **Kopioi viesti**. Jos kukaan ei ole maksamatta mutta joku on maksanut vajaasti, muistutus- ja perintäviestin painikkeet ovat tässä listassa.

Maksaneet ilman ilmoittautumista -listan **Kopioi lista** kopioi nimen, summan, päivän, kanavan ja viestin sarkaimilla eroteltuina, joten voit liittää ne suoraan taulukkoon.

Jos OP:n tiliotetta ei ole lisätty, sovellus kysyy ennen maksamattomien sähköpostien kopiointia, koska tilisiirrolla maksaneet ovat silloin listalla.

Viestipohjia voi muokata asetuksissa ([Maksuvalvonta-osio](#maksuvalvonta-osio)). Oletuspohjat ovat suomeksi ja englanniksi. Muistutus pyytää maksamaan ja kertomaan, jos on jo maksanut. Perintäviesti muistuttaa, että ilmoittautuja hyväksyi ilmoittautuessaan lipun maksamisen joka tapauksessa.

Sovellus ei lähetä viestejä. Lähetä ne omasta sähköpostistasi.

**Siirrä perintään ne, joiden maksua jäät odottamaan.** [Perintä](#perintä) muistaa heidät, kun tiedostot on suljettu ja tapahtuma tarkistettu:

- **Siirrä perintään** rivillä siirtää yhden maksamattoman tai vajaasti maksaneen.
- **Siirrä kaikki perintään** Maksamatta-listassa ja **Siirrä vajaasti maksaneet perintään** Summapoikkeamissa siirtävät koko listan. Jo perinnässä olevat ohitetaan, samoin rivit, joilla lukee ”Samalla sähköpostilla on avoin perintätapaus – tarkista Perinnästä.”

Tapauksen summa on se, mikä henkilöltä puuttuu nyt. Jos odotettua summaa ei tiedetä, häntä ei voi siirtää, ennen kuin annat summan mäppäyksessä. Jos OP:n tiliote tai MobilePayn raportti puuttuu tai tapahtumassa on kuitattavia ehdotuksia, sovellus kysyy ensin, koska joku listalla voi olla jo maksanut.

Siirretty henkilö pysyy listassaan, ja hän on edelleen mukana kopioitavissa sähköposteissa ja viesteissä. Perinnässä käyminen ei tyhjennä tiedostoja.

### 8. Merkitse tapahtuma tarkistetuksi

Kun kaikki maksut on selvitetty, valitse kortin yläreunasta **Merkitse tarkistetuksi**. Sovellus kysyy: ”Merkitäänkö `<tapahtuma>` tarkistetuksi? Tapahtuman tallennetut päätökset (`<määrä>` kpl) poistetaan.”

Jos joku jäisi unohduksiin, kysymyksen lopussa lukee lisäksi: ”`<määrä>` maksamatonta tai vajaasti maksanutta ei ole perinnässä. Heidän tietonsa eivät säily.” Jos odotat vielä heidän maksujaan, peruuta ja [siirrä heidät perintään](#7-kopioi-sähköpostit-ja-viestit). Määrässä ovat mukana myös ne, joiden rivillä kehotetaan tarkistamaan Perinnästä.

Kun vahvistat:

- tapahtuman tilaksi tulee Tarkistettu, ja se näkyy myös Vakioviitteissä ja tallennettujen linkkien listassa
- tapahtuman kaikki päätökset poistetaan, myös hylkäykset ja huomautukset, jotta niiden henkilötiedot eivät jää koneelle
- tapahtuma siirtyy ryhmään Tarkistetut, eikä se ole enää Maksulinkkien kohdelistalla. Jos tarvitset sille vielä linkin, valitse Vakioviitteissä **Tee maksulinkki**.

**Mitä sovellus muistaa tarkistuksen jälkeen:**

- **Perintätapaukset.** Ne säilyvät, kunnes suljet ne [Perinnässä](#perintä), myös silloin, kun suljet tapahtuman tarkistamatta tai avaat sen uudelleen.
- **Mäppäyksen.** Siinä ei ole henkilötietoja.
- **Muualta liitettyjen maksujen tunnisteet.** Jos liitit tapahtumaan tai merkitsit selvitetyksi maksun, joka tuli toisen tapahtuman aikana tai jossa ei ollut pelkästään tämän tapahtuman viitettä, sovellus säilyttää maksun tunnisteen. Nimiä ei säilytetä. Näin esimerkiksi viime vuoden lipusta myöhässä tullutta maksua ei käytetä uudelleen tämän vuoden tapahtumassa.

**Sulje tarkistamatta** tekee samat asiat ilman tuloksia. Silloin sovellus ei tiedä, mitkä maksut olivat muualta, joten se säilyttää kaikkien liittämiesi ja selvitetyiksi merkitsemiesi maksujen tunnisteet.

Merkitse tapahtuma tarkistetuksi vasta, kun et enää odota maksuja.

**Avaa uudelleen** löytyy Tarkistetut-ryhmästä. Se palauttaa tapahtuman tarkistamattomiin, ja mäppäys on tallella. **Päätökset eivät palaa.** Tee ne uudelleen, jos tarvitset niitä. Samalla sovellus unohtaa tapahtuman säilytetyt tunnisteet, joten samoja maksuja voidaan taas ehdottaa muille tapahtumille. Jos tunnisteita on, sovellus kysyy ensin vahvistuksen.

## Perintä

Perintä on oma listasi ihmisistä, joiden maksua odotat. Siitä näet, keneen olet ollut yhteydessä ja milloin, ilman tiedostoja ja tapahtuman valintaa. Kun maksu on tullut, suljet tapauksen, ja sen tiedot poistetaan. Maksuvalvontaan voi jäädä henkilön tunniste, jos valitset niin (ks. [Kun maksu on tullut](#kun-maksu-on-tullut)).

Yksi **perintätapaus** on yksi ihminen, yksi tapahtuma ja yksi puuttuva summa. Jos sama ihminen on velkaa kahdesta tapahtumasta, tapauksia on kaksi. Listalle pääsevät vain ne, jotka siirrät sinne itse Maksuvalvonnan tuloksista. Tapaus säilyy, vaikka tapahtuma merkitään tarkistetuksi.

![Perintä-sivu: yksi tapaus odottaa maksua, ja yhdestä ei ole vielä otettu yhteyttä](../public/ohje/perinta.png)

Sivun yläosassa on avointen tapausten määrä ja summa. Tapaukset ovat kahdessa ryhmässä:

- **Odottaa maksua:** olet ollut yhteydessä. Ensimmäisenä on se, jonka viimeisin yhteydenotto on vanhin.
- **Ei yhteyttä:** yhteydenottoa ei ole vielä merkitty. Järjestys on tapahtuman eräpäivän ja nimen mukaan.

Saman sähköpostin tapaukset ovat ryhmässään peräkkäin. Jos ne ovat eri ryhmissä, rivillä lukee ”Toinen avoin tapaus: `<tapahtuma>`”.

Kun tulet sivulle kesken Maksuvalvonnan tarkistuksen, pudottamasi tiedostot säilyvät. Palaa niihin linkistä **Takaisin Maksuvalvontaan**. Aloitusvalikossa käynti tyhjentää ne.

### Viestin lähettäminen ja yhteydenoton merkitseminen

1. Valitse rivin valikosta **Muistutus** tai **Perintä** ja sitten **Kopioi viesti**. Viesti tehdään [asetusten viestipohjasta](#maksuvalvonta-osio) henkilön nimellä ja tapauksen summalla. Valmiiksi valittuna on Muistutus, kunnes olet merkinnyt muistutuksen tai perinnän, ja sen jälkeen Perintä. MobilePay-linkki on mukana vain, kun tapahtumalla on yksi hinta ja tapauksen summa on sama.
2. Lähetä viesti omasta sähköpostistasi. Sovellus ei lähetä mitään.
3. Valitse **Merkitse yhteydenotto…**, tarkista päivä, valitse tapa ja **Tallenna**. Tapa on Muistutus, Perintä tai Muu, esimerkiksi puhelu.

**Viestin kopioiminen ei merkitse yhteydenottoa,** koska sovellus ei tiedä, lähetitkö viestin.

**Usealle kerralla:** valitse ihmiset rivien valintaruuduista tai kohdasta **Valitse kaikki**. Sivun yläosan **Kopioi sähköpostit (BCC)** kopioi heidän osoitteensa sähköpostin piilokopiokenttään, ja **Merkitse yhteydenotto…** merkitsee kaikille saman yhteydenoton. Valinnat unohtuvat, kun poistut sivulta.

**Väärä yhteydenotto:** avaa rivin yhteydenotot niiden kohdalta ja valitse **Poista**.

### Summan ja huomautuksen muuttaminen

**Muokkaa** muuttaa tapauksen summaa ja huomautusta. Jos henkilö on maksanut osan, pienennä summaa, niin tapaus jää auki. Huomautukseen voit kirjoittaa esimerkiksi ”lupasi maksaa perjantaina” tai puuttuvan yhteystiedon.

### Kun maksu on tullut

Etsi maksu MobilePaysta tai OP:sta. Nimen, summan ja viitteen voi kopioida niiden vieressä olevasta painikkeesta. Sovellus ei etsi maksua eikä sulje tapausta puolestasi.

- **Merkitse maksetuksi:** maksu on tullut.
- **Luovu saatavasta:** et enää odota maksua.

Molemmat kysyvät ensin vahvistuksen ja poistavat sitten tapauksen, sen yhteydenotot ja huomautuksen. **Poistoa ei voi perua.**

Jos tapahtuma on vielä tarkistamatta ja sen ilmoittautumistiedosto on auki Maksuvalvonnassa, vahvistuksessa on valinta **Merkitse myös selvitetyksi Maksuvalvonnassa**:

- **Valitse se,** kun maksu ei näy tiedostoissa, esimerkiksi kun henkilö maksoi käteisellä tai luovut saatavasta. Muuten hän on seuraavassa tarkistuksessa taas maksamattomien listalla. Kun luovut saatavasta, valinta on valmiiksi päällä.
- **Jätä se pois,** kun maksu tuli MobilePaylla tai tilisiirrolla. Maksuvalvonta löytää sen yleensä seuraavista tiedostoista.

Merkintä näkyy Maksuvalvonnan Selvitetyt-listassa, ja sen voi siellä kumota. Siinä säilyy henkilön tunniste, kunnes merkitset tapahtuman tarkistetuksi. Tunniste on yleensä sähköposti. Jos sähköpostia ei ole, se on Formsin vastausnumero tai nimi.

**Milloin valintaa ei näytetä?** Merkinnän saa se ilmoittautunut, jolle tapaus kuuluu avoimessa tiedostossa. Siksi valinta puuttuu, jos

- ilmoittautumistiedosto ei ole auki, tai sen sarakkeet tai hinnat ovat vielä kesken
- tapaus ei kuulu varmasti kenellekään tiedoston ilmoittautuneista
- tapahtuma on jo tarkistettu
- henkilö on jo merkitty selvitetyksi.

Jos tarvitset valinnan, lisää tapahtuman ilmoittautumistiedosto ja maksutiedostot ensin Maksuvalvontaan ja siirry sieltä tapaukseen linkillä **Avaa Perinnässä**. Tiedostot unohtuvat, jos kuljet aloitusvalikon kautta. Voit myös sulkea tapauksen ilman valintaa ja merkitä henkilön myöhemmin Maksuvalvonnassa painikkeella **Merkitse selvitetyksi…**.

Jos ilmoittautumistiedoston rivejä poistetaan tai järjestetään uudelleen merkinnän jälkeen, merkintä voi siirtyä toiselle ihmiselle, jolla on sama sähköposti. Jos samalla sähköpostilla on useampi ilmoittautunut, Selvitetyt-listan rivillä lukee ”Sama sähköposti on usealla – tarkista, että merkintä kuuluu hänelle.” Katso silloin, että huomautus ”Maksettu (Perintä)” tai ”Luovuttu saatavasta” on oikean ihmisen rivillä. Jos se on väärän, valitse **Kumoa**.

### Kun rahastonhoitaja vaihtuu

Perintätapaukset eivät siirry seuraavalle rahastonhoitajalle tiedostossa, jonka Vie tiedot tallentaa. Selvitä ne tai luovu niistä ennen vaihtoa.

Jos vaihdat vain konetta ja tapauksia on auki, kopioi koko tietokanta. Silloin myös tapaukset siirtyvät (ks. [Varmuuskopio ja sen palauttaminen](#varmuuskopio-ja-sen-palauttaminen)).

## Viestit ja niiden korjaaminen

Tässä ovat kaikki sovelluksen viestit. Lainausmerkeissä on teksti sellaisena kuin sovellus sen näyttää. Kohdat kuten `<myyntipaikka>` vaihtelevat. Useimmissa viesteissä myyntipaikka näkyy nimenä ja numerona, esimerkiksi ”Tapahtumat (12345)”, kun nimi on tiedossa. Osa viesteistä ja täsmäytystaulukko näyttävät vain numeron, ja ”ei ole vielä tilitetty” -viesti vain nimen.

Viestejä on kolmenlaisia:

- **Estot** (punainen): puhdistettua tiliotetta, tositerivejä ja liitteitä ei voi ladata, ennen kuin korjaat syyn.
- **Varoitukset** (keltainen): lataus onnistuu, mutta tarkista asia ennen kirjausta.
- **Huomautukset** (harmaa): tietoa, ei vaadi toimia.

Estot koskevat vain Kirjanpito-työkalua. Maksuvalvonnan viestit ovat kohdassa [Maksuvalvonnan viestit](#maksuvalvonnan-viestit).

### Tiedostolistan viestit

Useimmat näistä näkyvät tiedostolistassa tiedoston alla. Jos tiedoston tila on Ei käytössä, tiedostoa ei käytetä.

#### Tuntematon tiedosto

**Sovellus näyttää:** ”Tuntematon tiedosto. Odotettiin OP:n tiliotetta tai MobilePayn raporttia. Puuttuvat sarakkeet: `<sarakkeet>`.” Perässä on linkki ”Tarkista sarakkeiden nimet asetuksista.”

**Mitä se tarkoittaa:** tiedoston ensimmäisellä rivillä ei ole niitä sarakkeita, joista sovellus tunnistaa tiliotteen tai raportin. Aluksi sovellus tuntee vain sarakkeiden suomenkieliset nimet. Jos olet kirjoittanut asetuksiin muita nimiä, se etsii niitä. Viestissä luetellut puuttuvat sarakkeet voivat olla OP:n tiliotteen sarakkeita, vaikka tiedosto olisi MobilePayn raportti, koska sovellus ei tiedä, kumpi tiedosto on. Älä muuta kohdan **OP:n tiliote** nimiä MobilePayn raportin takia. Muuten sovellus ei tunnista enää tiliotettakaan.

**Mitä teet:**

- Tarkista, että pudotit oikean tiedoston ja että se on CSV-tiedosto, ei Excel- tai PDF-tiedosto.
- Jos tiedosto on avattu ja tallennettu Excelissä, lataa se uudelleen pankista tai MobilePaysta.
- Jos latasit tiedoston englanniksi, katso [Englanninkieliset tiedostot](#englanninkieliset-tiedostot).
- Jos MobilePay tai OP on muuttanut sarakkeiden nimiä, korjaa nimet kohdassa Asetukset → Kirjanpito. Katso [Sarakkeiden nimet ovat muuttuneet](#sarakkeiden-nimet-ovat-muuttuneet).

#### Raportista puuttuu Viesti-sarake

**Sovellus näyttää:** ”Raportista puuttuu Viesti-sarake, joten maksuja ei voi jakaa vakioviitteille. Lataa raportti uudelleen MobilePayn portaalista ja valitse latauksessa Henkilökohtaiset tiedot.”

**Mitä se tarkoittaa:** raportti on ladattu ilman henkilökohtaisia tietoja. Silloin siinä ei ole maksujen viestejä eli vakioviitteitä.

**Mitä teet:** lataa raportti uudelleen MobilePayn yritysportaalista ja valitse latauksessa **Henkilökohtaiset tiedot**. Poista vanha tiedosto listasta ja pudota uusi.

#### Raportista ei löytynyt tilityksiä

**Sovellus näyttää:** ”Raportista ei löytynyt tilityksiä. Asetuksista puuttuu rivityyppi: `<rivityypit>`. Jos raportti on englanniksi tai MobilePay on nimennyt rivityypin uudelleen, kirjoita nimet kohtaan Asetukset → Kirjanpito → Rivityypit.” Perässä on linkki ”Tarkista rivityypit asetuksista.” Tiedoston tila on Luettu.

**Mitä se tarkoittaa:** sovellus on lukenut raportin, mutta siinä ei ole yhtään riviä, jonka sovellus tunnistaa tilitykseksi. Lisäksi raportissa on rivityyppejä, joita ei ole asetuksissa. Viesti luettelee ne. Todennäköisesti yksi niistä on tilitys. Siihen asti tiliotteen tilitysten tila on ”Ei raportissa”, vaikka raportti on oikea.

**Mitä teet:**

- Avaa Asetukset → Kirjanpito → Rivityypit ja kirjoita viestin luettelemat nimet oikeisiin kenttiin, ensimmäisenä tilityksen rivityyppi (englanniksi `Payout scheduled`). Nimet ovat taulukossa kohdassa [Englanninkieliset tiedostot](#englanninkieliset-tiedostot). Tallenna asetukset ja pudota tiedostot uudelleen.
- Älä lataa samaa raporttia uudelleen samalla kielellä. Se ei auta.
- Jos raportti on niin lyhyt, ettei siinä ole vielä yhtään tilitystä, viestin rivityyppi voi olla MobilePayn uusi tyyppi. Katso silloin [Tuntematon rivityyppi](#tuntematon-rivityyppi).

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

**Mitä se tarkoittaa:** tiliotteella on MobilePay-tilitys, jota sovellus ei löydä yhdestäkään raportista. Joko myyntipaikan raportti puuttuu kokonaan, raportin aikaväli ei kata tilityspäivää tai raportti on englanniksi mutta tilityksen rivityypillä on asetuksissa yhä suomenkielinen nimi. Viimeisessä tapauksessa sovellus on lukenut raportin mutta ei löydä siitä yhtään tilitystä, ja tiedostolistassa raportin alla on viesti ”Raportista ei löytynyt tilityksiä”.

**Mitä teet:**

- Jos raportti puuttuu tai ei kata tilityspäivää, lataa kyseisen myyntipaikan raportti, joka kattaa sen, ja pudota se listaan.
- Jos raportin alla on viesti ”Raportista ei löytynyt tilityksiä”, uusi lataus samalla kielellä ei auta. Korjaa rivityyppien nimet asetuksiin, ensimmäisenä tilityksen rivityyppi (englanniksi `Payout scheduled`). Katso [Raportista ei löytynyt tilityksiä](#raportista-ei-löytynyt-tilityksiä) ja [Englanninkieliset tiedostot](#englanninkieliset-tiedostot).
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
- Jos ero ei selviä, älä kirjaa sovelluksen tuloksia. Tee kuukausi [käsin](#kirjanpito-käsin) ja kerro ongelmasta [Issues-sivulla](https://github.com/jerealeksanteri/kirstunvartija/issues).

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

**Mitä teet:** älä kirjaa tuloksia. Tee kuukausi [käsin](#kirjanpito-käsin) ja kerro ongelmasta [Issues-sivulla](https://github.com/jerealeksanteri/kirstunvartija/issues).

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

**Mitä teet:** ei mitään. Jos viesti koskee raportin koko aikaväliä ja tilitysten tila on ”Ei raportissa”, katso [Tilitystä ei löydy raporteista](#tilitystä-ei-löydy-raporteista). Tammikuussa katso myös [Tammikuu: edellisen vuoden myynnit](#tammikuu-edellisen-vuoden-myynnit).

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
| ”Raportit ovat eri muodossa. Lataa myyntipaikan raportti yhtenä tiedostona, niin liite voidaan muodostaa.” | Myyntipaikan rivit ovat kahdessa raportissa, joiden sarakkeet eroavat. Näin käy myös, jos toinen raportti on ladattu ennen 12.1.2027 ja toinen sen jälkeen. Liitettä ei voi koota niistä. | Lataa myyntipaikan raportti yhtenä tiedostona koko aikaväliltä ja poista vanhat. |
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
| ”Tiedosto luettu. Vakioviitteet, tapahtumat ja linkit lisätään, kun tallennat asetukset.” | Tiedoston asetukset ovat lomakkeella. Mitään ei ole vielä tallennettu. | Tarkista asetukset ja tallenna. |
| ”Asetukset tuotu – tarkista ja tallenna.” | Aiemman version asetustiedosto luettiin lomakkeelle. Siinä on vain asetukset. | Tarkista tiedot ja tallenna. |
| ”Tallenna tuodut tiedot ennen vientiä.” | Toit tiedoston, mutta et ole vielä tallentanut sitä. Tiedostoa ei viety, koska siitä puuttuisivat tuodut vakioviitteet, tapahtumat ja linkit. | Tallenna asetukset ja valitse sitten **Vie tiedot** uudelleen. |
| ”Lisättiin `<määrä>` vakioviitettä, `<määrä>` tapahtumaa ja `<määrä>` linkkiä. `<määrä>` oli jo olemassa.” | Asetukset tallennettiin, ja tiedoston uudet tiedot lisättiin. Koneella jo olleet säilyivät ennallaan. | Tarkista tapahtumat Vakioviitteissä. |
| ”`<määrä>` virheellistä riviä jätettiin pois.” | Osa tiedoston vakioviitteistä, tapahtumista tai linkeistä oli viallisia, esimerkiksi päivä, jota ei ole, linkki muualle kuin MobilePayhin tai linkki, jonka osoitteessa on eri numero tai summa kuin sen tiedoissa. Jos tapahtuma on viallinen, myös sen linkit jäävät pois. | Vertaa Vakioviitteitä ja linkkejä edellisen rahastonhoitajan tietoihin ja lisää puuttuvat itse. Älä muokkaa tiedostoa käsin. |
| ”Tiedosto ei ole Kirstunvartijan asetustiedosto.” | Valittua tiedostoa ei ole tehty painikkeella Vie tiedot. | Valitse tiedosto, jonka nimi on esim. `kirstunvartija-tiedot-….json` (aiemmissa versioissa `kirstunvartija-asetukset-….json` tai `mobilepay-asetukset-….json`). |
| ”Tiedosto on tallennettu uudemmalla versiolla. Päivitä sovellus.” | Tiedosto on tehty uudemmalla sovelluksella, eikä tämä versio osaa lukea sitä. Mitään ei tuotu. | Asenna uusin versio ja tuo tiedosto uudelleen. |
| ”Tietoja ei voitu tallentaa tiedostoon.” | Tietojen vienti epäonnistui. | Yritä uudelleen ja valitse toinen tallennuspaikka. |
| ”1 avoin perintätapaus ei siirry tiedoston mukana. Selvitä se ennen kuin rahastonhoitaja vaihtuu.” tai ”`<määrä>` avointa perintätapausta ei siirry tiedoston mukana. Selvitä ne ennen kuin rahastonhoitaja vaihtuu.” | Lukee **Vie tiedot** -painikkeen luona, kun [Perinnässä](#perintä) on avoimia tapauksia. | Jos olet luovuttamassa tehtävää, sulje tapaukset Perinnässä. Muuten ei vaadi toimia. |

Maksuvalvonta-osion viestit on selitetty kohdassa [Maksuvalvonnan asetukset](#maksuvalvonnan-asetukset).

### Käynnistyksen ja tallennuksen viestit

Jos sovellus ei saa tietojasi auki, se näyttää valikon sijaan sivun, jolla on viestin lisäksi tietokannan paikka (Tiedosto) ja virheen syy (Syy). Kopioi ne mukaan, jos pyydät apua. Sovelluksen omaa ohjetta ei voi avata siltä sivulta, mutta painike **Avaa käyttöohje selaimessa** avaa saman ohjeen verkossa.

| Viesti | Mitä se tarkoittaa | Mitä teet |
|---|---|---|
| ”Tietokantaa ei voitu avata.” | Tiedostoa, jossa tietosi ovat, ei voitu avata tai lukea. Mitään ei poistettu. | Valitse **Yritä uudelleen**. Jos se ei auta, käynnistä tietokone uudelleen ja tarkista, että levyllä on tilaa. Jos viesti tulee yhä, tiedosto voi olla vioittunut. Katso [Tietokanta on vioittunut tai kadonnut](#tietokanta-on-vioittunut-tai-kadonnut). |
| ”Sovellus on jo auki toisessa ikkunassa.” | Tietoja voi käyttää vain yksi sovellus kerrallaan. | Siirry toiseen ikkunaan, tai sulje se ja valitse **Yritä uudelleen**. |
| ”Tiedot on tallennettu uudemmalla versiolla. Päivitä sovellus.” | Tietoja on käytetty uudemmalla sovelluksella, eikä tämä versio osaa lukea niitä. Näin käy esimerkiksi, jos avaat version 2.0.0 sen jälkeen, kun olet jo käyttänyt versiota 2.1.0. Mitään ei poistettu. | Asenna uusin versio. |
| ”Vanhoja tietoja ei voitu siirtää. Ne ovat tallella. Yritä uudelleen.” | Sovellus siirtää aiemman version asetukset, linkit ja päätökset tietokantaan ensimmäisellä käynnistyksellä. Siirto keskeytyi. Vanhat tiedot ovat ennallaan. | Valitse **Yritä uudelleen**. |
| ”Tietokantaa ei löydy, vaikka se on ollut tällä koneella.” | Tiedosto, jossa tietosi olivat, on poistettu tai siirretty. | Jos sinulla on varmuuskopio, sulje sovellus, kopioi tiedosto näkyvään paikkaan ja avaa sovellus uudelleen. Jos siirsit tiedoston itse, siirrä se takaisin ja valitse **Yritä uudelleen**. **Palauta vanhat asetukset ja linkit** hakee tiedot, jotka jäivät aiemmasta versiosta. Painike näkyy vain, jos niitä on. Katso [Tietokanta on vioittunut tai kadonnut](#tietokanta-on-vioittunut-tai-kadonnut). |
| ”Sovellusta ei voitu käynnistää. Sulje sovellus ja avaa se uudelleen.” | Tietosi saatiin auki, mutta sovelluksessa tapahtui virhe ennen kuin se näkyi. | Sulje sovellus ja avaa se uudelleen. Jos viesti tulee uudelleen, asenna uusin versio tai ilmoita virheestä. |
| ”Aloitetaanko alusta? Sovellus luo uuden tyhjän tietokannan.” | Vahvistus painikkeelle **Aloita alusta**. | Vahvista vain, jos tietoja ei saa takaisin. Annat silloin asetukset, vakioviitteet ja linkit uudelleen. |
| ”Avaa käyttöohje selaimessa” | Painike avaa tämän ohjeen selaimeen kohdasta [Tietokanta on vioittunut tai kadonnut](#tietokanta-on-vioittunut-tai-kadonnut). Se ei muuta tietojasi eikä käynnistä mitään. Tarvitset verkkoyhteyden. | Jos selain ei avaudu, kopioi painikkeen alla näkyvä osoite ja liitä se selaimeen. |
| ”Muutoksia ei voitu tallentaa. Älä sulje sovellusta, ennen kuin tallennus onnistuu.” | Viimeisimmät muutokset ovat vasta sovelluksen muistissa. Ne katoavat, jos suljet sovelluksen. | Valitse **Yritä uudelleen**. Jos se ei auta, tarkista, että levyllä on tilaa. Viesti katoaa, kun kaikki on tallennettu. |
| ”Vaihdetaanko kieli? Lisätyt tiedostot unohdetaan.” | Vahvistus, kun vaihdat kielen ja Kirjanpidossa tai Maksuvalvonnassa on tiedostoja. | Peruuta, jos työ on kesken. Jos vaihdat kielen, lisää tiedostot sen jälkeen uudelleen. |
| ”Vaihdetaanko kieli? Lomakkeen tallentamattomat tiedot katoavat.” | Vahvistus, kun vaihdat kielen ja jollakin lomakkeella on tietoja, joita ei ole tallennettu. Lomake voi olla myös toisella sivulla: Maksulinkit muistaa täytetyt kentät, vaikka käyt välillä muualla. | Peruuta ja tallenna tiedot ensin, jos tarvitset niitä. Jos Maksulinkkien kentät ovat turhia, valitse siellä **Tyhjennä**. |
| ”Kieltä ei voi vaihtaa, ennen kuin muutokset on tallennettu.” | Viimeisimpien muutosten tallennus epäonnistui, ja ne katoaisivat kielen vaihtuessa. | Valitse sivun yläosan ilmoituksesta **Yritä uudelleen**. Vaihda kieli, kun ilmoitus on kadonnut. |
| ”Kieltä ei voitu vaihtaa.” | Sovellus ei voinut tallentaa valintaa tälle koneelle. Tietosi ovat ennallaan. | Käynnistä sovellus uudelleen ja vaihda kieli sitten. Jos se ei auta, tarkista, että levyllä on tilaa. |
| ”Esikatselu – tietoja ei tallenneta.” | Käytät sovellusta selaimessa. Tiedot katoavat, kun suljet välilehden. | Käytä työpöytäsovellusta, kun haluat säilyttää tiedot. |

#### Vanhojen tietojen siirto

Kun avaat uuden version ensimmäisen kerran, sivun yläosassa kerrotaan, mitä aiemmasta versiosta siirrettiin. Teksti näkyy joka käynnistyksellä, kunnes valitset **Selvä**. Kirjoita viitteet muistiin ennen sitä, jos jotain jäi siirtämättä. Katso myös [Päivitys versioon 2.0.0](#päivitys-versioon-200).

| Viesti | Mitä se tarkoittaa | Mitä teet |
|---|---|---|
| ”Tiedot siirrettiin: `<määrä>` vakioviitettä, `<määrä>` tapahtumaa ja `<määrä>` linkkiä. Tarkista ne Vakioviitteissä.” | Aiemman version linkeistä tehtiin vakioviitteet ja tapahtumat. | Tarkista tapahtumien nimet ja päivät. |
| ”`<määrä>` vanhaa tietoa ei voitu siirtää.” | Osa vanhoista linkeistä, päätöksistä tai mäppäyksistä oli viallisia, tai niiden tapahtumaa ei ole. | Katso seuraavat rivit. |
| ”Tarkista vakioviitteet: `<viitteet>`.” | Näiden vakioviitteiden tiedoista jäi jotain siirtämättä. | Tarkista jokaisesta vakioviitteestä, että sen linkit ovat Maksulinkkien listalla ja että tapahtuman päivät ovat oikein. Jos tapahtuman tarkistus oli kesken, käy sen maksut läpi Maksuvalvonnassa uudelleen. Tee puuttuva linkki uudelleen. |
| ”Vakioviite ei selviä tiedoista: `<määrä>` kpl.” | Siirtämättä jäi tietoja, joista ei näe, mihin vakioviitteeseen ne kuuluivat. | Vertaa Maksulinkkien listaa linkkeihin, joita olet lähettänyt, ja tee puuttuvat uudelleen. |
| ”Vanhoja asetuksia ei voitu lukea. Anna ne uudelleen.” | Aiemman version asetukset olivat viallisia. Muut tiedot siirrettiin. | Täytä asetukset tai tuo ne tiedostosta. |

### Maksulinkkien viestit

| Viesti | Mitä se tarkoittaa | Mitä teet |
|---|---|---|
| ”Anna summa muodossa 15 tai 12,50.” | Summa ei ole luku, tai se on mahdottoman suuri, esimerkiksi jos kenttään on liitetty tilinumero. | Kirjoita summa numeroina. |
| ”Summan pitää olla yli 0 €.” | Summa on nolla. | Kirjoita oikea summa. |
| ”Vakioviite on numero, esim. 1834.” | Viitteessä on muita merkkejä kuin numeroita. | Kirjoita viite pelkkinä numeroina. |
| ”Viitenumerossa on 4–20 numeroa.” | Viite on liian lyhyt tai pitkä. | Tarkista viite kirjanpito-ohjelmasta. |
| ”Tarkistenumero ei täsmää – tarkista viite kirjanpidosta. Tarkoititko `<viite>`?” | Viitteen viimeinen numero on väärä. Viite on luultavasti kirjoitettu väärin. Jos viesti näkyy, kun valitset maksun kohteen, virhe on vakioviitteessä itsessään, eikä sille voi tehdä linkkiä. | Tarkista viite kirjanpito-ohjelmasta. Ehdotus on vain arvaus. Lisää oikea vakioviite painikkeella **Uusi** ja tee linkki sille. |
| ”MobilePay-numerossa on 5–6 numeroa.” | Muu numero -kentän numero on väärän pituinen. | Korjaa numero. |
| ”Korjaa punaisella merkityt kentät.” | Lomakkeessa on virhe. | Korjaa punaiset kentät. |
| ”Selain esti kopioinnin. Valitse teksti ja kopioi käsin.” | Kopiointi leikepöydälle ei onnistunut. | Valitse teksti hiirellä ja kopioi se. |
| ”Linkkiä ei voitu avata. Kopioi se ja avaa selaimessa.” | Linkkiä ei voitu avata selaimessa. | Kopioi linkki ja liitä se selaimeen. |
| ”QR-koodia ei voitu tallentaa.” | QR-koodin tallennus epäonnistui. | Yritä uudelleen ja valitse toinen tallennuspaikka. |
| ”QR-koodia ei voitu luoda.” | Linkistä ei voitu tehdä QR-koodia. | Tarkista tiedot ja yritä uudelleen. Voit jakaa myös pelkän linkin. |
| ”Tuntematon kenttä `<kenttä>` – se näkyy viestissä sellaisenaan.” (pohjan muokkaus) | Pohjassa on aaltosulkeissa nimi, jota sovellus ei tunne. | Korjaa kentän nimi tai lisää kenttä painikkeilla. |
| ”Pohjassa ei ole maksulinkkiä: lisää {painike: …} tai {linkki}.” (pohjan muokkaus) | Maksuohjeessa ei olisi maksulinkkiä. | Lisää Maksupainike tai Maksulinkki. |
| ”Valitse maksun kohde.” | Tapahtuma tai vakioviite, jolle linkki tehtiin, on poistettu, eikä linkkiä tallennettu. | Valitse kohde listasta uudelleen. |
| ”Viitteellä on tapahtumia – valitse tapahtuma.” | Vakioviitteellä on tapahtumia, joten uusi linkki tehdään tapahtumalle. Muuten Maksuvalvonta ei tietäisi, mihin maksu kuuluu. | Valitse listasta vakioviitteen tapahtuma tai lisää uusi. |
| ”Linkkiä ei voi palauttaa, koska sen tapahtuma on poistettu.” | Valitsit **Kumoa** linkin poiston jälkeen, mutta linkin tapahtuma tai vakioviite ei ole enää tallella. | Tee linkki uudelleen. |

### Vakioviitteiden viestit

| Viesti | Mitä se tarkoittaa | Mitä teet |
|---|---|---|
| ”Ei vakioviitteitä. Lisää kirjanpito-ohjelman antama vakioviite, niin voit käyttää sitä maksulinkeissä.” | Luettelo on tyhjä. | Valitse **Uusi vakioviite**. |
| ”Kaikki vakioviitteet on arkistoitu.” | Käytössä ei ole yhtään vakioviitettä. | Palauta vakioviite kohdasta **Arkistoidut** tai lisää uusi. |
| ”Ei tapahtumia · `<määrä>` linkkiä” | Vakioviitteellä ei ole tapahtumia. Luku kertoo, montako linkkiä on tehty suoraan vakioviitteelle. | Ei vaadi toimia. Lisää tapahtuma, jos haluat tarkistaa sen maksut Maksuvalvonnassa. |
| ”Lisäksi `<määrä>` linkkiä ilman tapahtumaa.” | Vakioviitteellä on tapahtumia ja myös linkkejä, jotka eivät kuulu mihinkään tapahtumaan. Maksusta ei näe, kummasta linkistä se tuli, joten Maksuvalvonta vain ehdottaa näitä maksuja. | Käy ehdotukset läpi Maksuvalvonnassa. |
| ”Numeroa ei voi muuttaa, kun viitteellä on tapahtumia tai linkkejä.” | Numero on jo tapahtumilla tai lähetetyissä linkeissä. | Lisää oikea numero uutena vakioviitteenä ja arkistoi tämä. |
| ”Vakioviitettä ei voi poistaa, kun sillä on tapahtumia tai linkkejä. Arkistoi se.” | Tapahtumat ja linkit jäisivät ilman vakioviitettä. | Valitse **Arkistoi**. |
| ”Poistetaanko vakioviite `<numero ja nimi>`? Tätä ei voi perua.” | Vahvistus vakioviitteen poistamiselle. | Vahvista, jos vakioviite on tarpeeton. |
| ”Poistetaanko `<tapahtuma>`? Samalla poistetaan `<määrä>` linkkiä, `<määrä>` päätöstä, `<määrä>` käytetyn maksun tunnistetta ja `<määrä>` perintätapausta sekä ilmoittautumisten mäppäys. Tätä ei voi perua.” | Vahvistus tapahtuman poistamiselle. Viestissä mainitaan vain ne tiedot, joita tapahtumalla on. | Vahvista vain, jos et enää tarvitse tapahtumaa etkä sen linkkejä. |
| ”Arkistoitu: `<vakioviite>`”, ”Palautettu: `<vakioviite>`” tai ”Poistettu: `<nimi>`” | Muutos on tehty. | Ei vaadi toimia. |

#### Tapahtuman lisääminen ja muokkaaminen

Nämä viestit näkyvät myös, kun lisäät tapahtuman Maksulinkeissä painikkeella **Uusi**. Viestit vakioviitteen numerosta ovat kohdassa [Maksulinkkien viestit](#maksulinkkien-viestit).

| Viesti | Mitä se tarkoittaa | Mitä teet |
|---|---|---|
| ”Anna vakioviite.” | Vakioviite puuttuu. | Valitse vakioviite listasta, tai valitse **Uusi vakioviite…** ja kirjoita numero. |
| ”Anna vakioviitteelle nimi.” | Uudella vakioviitteellä ei ole nimeä. | Kirjoita nimi, esim. Pikkujoulut. |
| ”Vakioviite on jo luettelossa.” | Sama numero on jo lisätty. Vakioviite voi olla arkistoitu, jolloin se ei näy listassa. | Valitse vakioviite listasta. Jos se on arkistoitu, palauta se ensin Vakioviitteissä. |
| ”Anna tapahtumalle nimi.” | Tapahtuman nimi puuttuu. | Kirjoita nimi. |
| ”Anna aloituspäivä.” | Aloituspäivä puuttuu tai on kirjoitettu kesken. | Valitse päivä, jona lähetät maksuohjeen. |
| ”Tarkista eräpäivä.” | Eräpäivä on kirjoitettu kesken, tai päivää ei ole kalenterissa. | Korjaa päivä tai tyhjennä kenttä. |
| ”Aloituspäivä ei voi olla eräpäivän jälkeen.” | Aloituspäivä on myöhemmin kuin eräpäivä. | Korjaa jompikumpi päivä. |
| ”Samalla vakioviitteellä on jo tapahtuma, joka alkaa samana päivänä.” | Maksun päivä kertoo, kumpaan tapahtumaan maksu kuuluu, joten saman vakioviitteen tapahtumat eivät voi alkaa samana päivänä. | Valitse toinen aloituspäivä, tai käytä jo lisättyä tapahtumaa. |
| ”Viitettä ei voi vaihtaa, kun tapahtumalla on linkkejä.” | Tapahtuman linkit on jo tehty nykyiselle vakioviitteelle. | Lisää uusi tapahtuma oikealle vakioviitteelle ja tee sille omat linkit. |

### Maksuvalvonnan viestit

Maksuvalvonta ei estä mitään. Sen viestit ovat huomautuksia ja varoituksia, jotka kertovat, mitä tarkistaa ennen kuin lähetät muistutuksia tai merkitset tapahtuman tarkistetuksi.

#### Tapahtumien valinta

| Viesti | Mitä se tarkoittaa | Mitä teet |
|---|---|---|
| ”Ei eräpäivää – lisää eräpäivä Vakioviitteissä.” | Tapahtumalla ei ole eräpäivää. Tapahtumaa ei voi valita. | Lisää tapahtumalle eräpäivä. |
| ”Ei maksulinkkejä – tee tapahtumalle linkki, jotta hinta tiedetään.” | Tapahtumalle ei ole tallennettu yhtään linkkiä, joten sen hintaa ei tiedetä. | Tee linkki Maksulinkeissä ja tallenna se. |
| ”Eräpäivä ei ole vielä mennyt.” | Tapahtuman eräpäivä on tänään tai myöhemmin. | Odota eräpäivän jälkeiseen päivään. |
| ”Ei tarkistamattomia tapahtumia. Lisää tapahtuma Vakioviitteissä.” | Yhtään tarkistamatonta tapahtumaa ei ole. | Lisää tapahtuma ja tee sille maksulinkki. |
| ”Suljetaanko `<tapahtuma>` tarkistamatta? Tapahtuma merkitään tarkistetuksi, ja sen tallennetut päätökset (`<määrä>` kpl) poistetaan.” | Vahvistus painikkeelle **Sulje tarkistamatta**. Se siirtää tapahtuman tarkistettuihin ilman, että maksuja käydään läpi. | Vahvista, jos et aio tarkistaa tapahtumaa sovelluksella, esimerkiksi koska tarkistit sen käsin. |
| ”Avataanko `<tapahtuma>` uudelleen? `<määrä>` muualta liitettyä maksua on taas muiden tapahtumien käytettävissä.” | Liitit tapahtumaan maksuja, joiden viite tai päivä kuului muualle. Kun avaat tapahtuman, sovellus voi taas ehdottaa niitä muille tapahtumille. | Vahvista, jos haluat tarkistaa tapahtuman uudelleen. Liitä maksut sitten uudelleen. |
| ”Valitse ensin vähintään yksi tapahtuma.” | Latausohje näkyy vasta, kun tapahtuma on valittu. | Valitse tapahtuma kohdassa 1. Valitse tapahtumat. |
| ”Tämän päivän maksut voivat puuttua vielä, ja tilisiirrot näkyvät OP:lla yleensä seuraavana pankkipäivänä. Jos odotat vielä maksuja, aja tarkistus uudelleen myöhemmin.” | Raportissa ja tiliotteella ei ole vielä aivan viimeisimpiä maksuja. | Jos joku kertoo maksaneensa juuri, tarkista uudelleen parin päivän päästä, ennen kuin lähetät hänelle muistutuksen. |

#### Maksutiedostot

| Viesti | Mitä se tarkoittaa | Mitä teet |
|---|---|---|
| Kirjanpito-työkalun tiedostoviestit, esimerkiksi ”Tuntematon tiedosto. …”, ”Tiedostoa ei voitu lukea CSV-tiedostona.”, ”Raportista puuttuu Viesti-sarake, …” tai ”… ei voi lukea summaksi …” | Maksuvalvonta lukee OP:n ja MobilePayn tiedostot samalla tavalla kuin Kirjanpito-työkalu. | Katso [Tiedostolistan viestit](#tiedostolistan-viestit). |
| ”Raportista puuttuu sarake `<sarake>`, jota Maksuvalvonta tarvitsee. Lataa raportti uudelleen ja valitse latauksessa Henkilökohtaiset tiedot.” | Raportista puuttuu asiakkaan nimi tai maksun tunniste (PSP-viite). Tiedostoa ei käytetä. | Lataa raportti uudelleen MobilePayn portaalista ja valitse latauksessa **Henkilökohtaiset tiedot**. Jos MobilePay on nimennyt sarakkeen uudelleen, korjaa nimi kohdassa Asetukset → Maksuvalvonta. |
| ”Tiedoston rivit kattavat vain ajan `<päivä>`–`<päivä>` – tarkista, että latasit koko aikavälin.” | Tiedoston ensimmäinen rivi on yli viikon latausohjeen aikavälin alun jälkeen, tai viimeinen rivi on yli viikon ennen tätä päivää. Hiljaisina viikkoina maksuja ei ehkä ole, joten tämä voi olla normaalia. | Tarkista, että latasit tiedoston koko aikaväliltä. Jos latasit, ei tarvitse tehdä mitään. |
| ”Lisää MobilePayn raportti tai OP:n tiliote.” | Yhtään käytettävää maksutiedostoa ei ole, joten tuloksia ei lasketa. | Pudota MobilePayn raportti, OP:n tiliote tai molemmat. |
| ”Tilisiirtoja ei tarkistettu, koska OP:n tiliotetta ei ole lisätty. Tilisiirrolla maksaneet näkyvät maksamattomina.” | Tarkistus tehtiin pelkillä MobilePay-maksuilla. | Lisää tiliote, jos joku on voinut maksaa tilisiirrolla. Älä lähetä muistutuksia ennen sitä. |
| ”MobilePay-maksuja ei tarkistettu, koska MobilePayn raporttia ei ole lisätty.” | Tarkistus tehtiin pelkillä tilisiirroilla. MobilePaylla maksaneet näkyvät maksamattomina. | Lisää MobilePayn raportti. |
| ”Raportissa on `<määrä>` riviä tuntematonta tyyppiä, joita ei tarkistettu.” | Raportissa on rivityyppi, jota sovellus ei tunne. Niitä ei käsitellä maksuina. | Katso [Tuntematon rivityyppi](#tuntematon-rivityyppi). Jos MobilePay on nimennyt maksun tai hyvityksen rivityypin uudelleen, korjaa nimi kohdassa Asetukset → Kirjanpito → Rivityypit. |
| ”`<määrä>` päällekkäistä riviä ohitettu.” | Samat rivit ovat useammassa maksutiedostossa, koska aikavälit menevät päällekkäin. Teksti näkyy tiedostolistan alla, ja sovellus laskee jokaisen rivin vain kerran. | Ei mitään. |
| ”`<määrä>` maksua kuuluu tapahtumiin tai vakioviitteisiin, joita ei valittu.” | Tiedostoissa on MobilePay-maksuja, joiden viite tai päivä kuuluu tapahtumalle, jota et valinnut, tai joiden vakioviitteellä ei ole tapahtumaa. Mukana ovat myös valitun tapahtuman viitteellä tulleet maksut, jotka olet jo liittänyt tapahtumaan, jota et valinnut, tai merkinnyt siellä selvitetyiksi. Ne ohitetaan. Tilisiirrot ovat määrässä mukana vain, kun niissä on jonkin valitun tapahtuman viite. | Jos joku sanoo maksaneensa mutta näkyy maksamattomana, valitse myös saman viitteen muut tapahtumat ja etsi maksu niistä. Muuten ei tarvitse tehdä mitään. |
| ”`<määrä>` maksua kuuluu valittuihin tapahtumiin, joiden ilmoittautumiset puuttuvat tai ovat kesken.” | Samalla vakioviitteellä on useita tapahtumia. Näiden maksujen omalle tapahtumalle ei ole lisätty ilmoittautumisia, tiedostoa ei voitu lukea, tai sarakkeiden roolit tai hintaluokkien summat ovat vielä kesken. Siksi maksuja ei voitu verrata ilmoittautuneisiin. | Lisää tapahtuman ilmoittautumiset ja tee mäppäys valmiiksi, ennen kuin lähetät muistutuksia. |
| ”`<määrä>` maksua on jo käytetty tarkistetuissa tapahtumissa: `<tapahtumat>`.” | Liitit nämä maksut aiemmin ilmoittautuneeseen tai merkitsit ne selvitetyiksi mainituissa tapahtumissa, jotka on jo tarkistettu. Siksi niitä ei kohdisteta eikä ehdoteta enää muualle. | Ei mitään. Jos maksu liitettiin väärään tapahtumaan, valitse sen tapahtuman kohdalla **Avaa uudelleen**. Silloin maksu on taas käytettävissä. |
| ”Tulokset näkyvät tässä, kun maksutiedostot ja ilmoittautumiset on lisätty.” | Tuloksia ei vielä ole. | Pudota maksutiedostot ja tapahtuman ilmoittautumiset. |

#### Ilmoittautumiset ja mäppäys

| Viesti | Mitä se tarkoittaa | Mitä teet |
|---|---|---|
| ”Ilmoittautumistiedostoa ei voitu lukea. Tallenna se Excel-muodossa (.xlsx) tai CSV:nä.” | Tiedosto ei ole .xlsx- tai CSV-tiedosto, se on vanhaa .xls-muotoa, tai siitä puuttuu otsikkorivi. | Lataa vastaukset Formsista uudelleen tai tallenna tiedosto Excelissä .xlsx-muodossa. |
| ”Lisää tapahtuman ilmoittautumiset.” | Tapahtumalle ei ole vielä pudotettu ilmoittautumistiedostoa, joten sen kortissa ei ole tuloksia. | Pudota Formsin vienti tapahtuman kohtaan **`<tapahtuma>`: Ilmoittautumiset**. |
| ”Valitse sarakkeille roolit, niin maksut tarkistetaan.” | Yhdelläkään sarakkeella ei ole nimiroolia, tai tapahtumalla on useampi hinta eikä yhdelläkään sarakkeella ole roolia Hintaluokka. | Anna nimisarakkeelle rooli Nimi ja tarvittaessa hintasarakkeelle rooli Hintaluokka. |
| ”Lomake ei vaadi kirjautumista – nimet otetaan lomakkeen kentistä, eikä sähköpostia ole kaikilla.” | Formsin kirjautumissarakkeet (sähköposti ja nimi) puuttuvat, tai yli puolet sähköposteista on ”anonymous”. | Tarkista, että lomakkeen omilla nimi- ja sähköpostikentillä on oikeat roolit. Ilmoittautuneet ilman sähköpostia luetellaan sähköpostien kopiointipainikkeen alla. |
| ”Käytetään pohjaa "`<nimi>`".” | Sovellus täytti roolit tallennetusta mäppäyspohjasta, koska tiedostossa ovat kaikki pohjan sarakkeet. | Tarkista roolit ja anna hintaluokille summat. |
| ”Ilmoittautuneella ei ole nimeä. (rivi `<rivi>`)” | Rivin nimisarakkeet ovat tyhjät. Ilmoittautunut on mukana, mutta hänen maksuaan ei voi tunnistaa nimestä. | Tarkista rivi Formsissa. Jos nimi on toisessa sarakkeessa, anna sillekin nimirooli. |
| ”Sama sähköposti on ilmoittautunut useammin kuin kerran. (`<sähköposti>`)” | Samalla sähköpostilla on useampi ilmoittautuminen. Kaikki ovat mukana, ja jokaiselta odotetaan maksua. | Jos ilmoittautuminen on vahingossa tehty kahdesti, merkitse ylimääräinen selvitetyksi tuloksissa (**Merkitse selvitetyksi…**). |
| ”Hintaluokalle "`<arvo>`" ei ole annettu summaa.” | Hintaluokan vastaukselle ei ole summaa, joten näiden ilmoittautuneiden summaa ei tarkisteta (Summa tarkistamatta). Tyhjästä vastauksesta viesti on ”Hintaluokalle "(tyhjä)" ei ole annettu summaa.”, koska tyhjällä vastauksella ei ole oletussummaa. | Kirjoita summa vastauksen kohdalle. Jos tyhjästä vastauksesta ei makseta mitään, kirjoita 0. |
| ”Tarkista hintaluokkien summat ja vahvista ne, niin maksut tarkistetaan.” | Tapahtumalla on useampi hinta, eikä hintaluokkien summia ole vielä vahvistettu. Ehdotetut summat ovat vain arvauksia vastausten tekstistä. Viesti näkyy mäppäyksessä ja tapahtuman kortissa. | Tarkista summat ja valitse **Vahvista summat**, tai korjaa summa, joka on väärin. |
| ”ehdotus” (merkintä summan vieressä) | Sovellus täytti summan vastauksen tekstistä, eikä summia ole vielä vahvistettu. Merkintä häviää riviltä, kun kirjoitat summan itse, ja kaikilta riveiltä, kun valitset **Vahvista summat**. | Tarkista summa ja valitse **Vahvista summat**. Summan kirjoittaminen ei yksin vahvista summia. |
| ”Summat vahvistettu.” | Hintaluokkien summat on vahvistettu, ja jokaisella vastauksella on summa, joten maksut tarkistetaan. | Ei mitään. Jos muutat Hintaluokka-rooleja, vahvista summat uudelleen. |
| ”Odotettu summa `<summa>` € ei ole yksikään tapahtuman linkkien hinnoista.” | Hintaluokista laskettu summa ei ole minkään tallennetun linkin hinta. Se voi olla oikein, kun summat lasketaan yhteen useasta sarakkeesta. | Tarkista hintaluokkien summat. Jos summa on oikein, ei tarvitse tehdä mitään. |
| ”Anna pohjalle nimi.” | Mäppäyspohjaa ei voi tallentaa ilman nimeä. | Kirjoita nimi kohtaan **Pohjan nimi** ja tallenna. |
| ”Pohja tallennettu.” | Mäppäyspohja tallentui asetuksiin. Samanniminen vanha pohja korvautui. | Ei mitään. |
| ”Pohjaa ei voitu tallentaa.” | Tallennetut asetukset eivät kelpaa, joten pohjaa ei voitu lisätä niihin. | Avaa Asetukset, korjaa punaiset kentät, tallenna ja yritä uudelleen. |

#### Tulokset ja summat

| Viesti | Mitä se tarkoittaa | Mitä teet |
|---|---|---|
| Vajaa: ”Maksettu `<summa>` € / odotettu `<summa>` € – puuttuu `<summa>` €.” | Ilmoittautuneen maksut ovat yhteensä pienemmät kuin odotettu summa. | Kopioi rivin viesti. Siinä on puuttuva summa. |
| Tuplamaksu: ”Maksettu kahdesti – palauta ylimääräinen maksu.” | Ilmoittautuneelle on kohdistettu ainakin kaksi maksua, ja niiden summa on odotetun monikerta. | Palauta ylimääräinen maksu. Jos maksu kohdistettiin päätöksellä väärälle, valitse **Kumoa**. |
| Useampi lippu?: ”Maksu on `<summa>` € – maksoiko useammasta lipusta?” | Yksi maksu on tapahtuman hinnan monikerta, esimerkiksi kaksi lippua. | Selvitä, kenen liput maksaja maksoi, ja merkitse muut selvitetyiksi huomautuksella. |
| Liian suuri: ”Maksettu `<summa>` €, odotettu `<summa>` €.” | Maksut ovat suuremmat kuin odotettu summa. | Tarkista hintaluokka ja palauta tarvittaessa ylimääräinen osa. |
| Summa tarkistamatta | Ilmoittautuneen odotettua summaa ei ole, koska hänen hintaluokalleen ei ole annettu summaa. | Anna summa mäppäyksessä. |
| ”`<määrä>` ilmoittautuneen summa jäi mäppäämättä, joten sitä ei tarkistettu.” | Joidenkin ilmoittautuneiden hintaluokalle ei ole summaa. He eivät ole mukana odotetussa summassa. | Anna summat mäppäyksessä. |
| ”Selvitetyksi merkittyjä ilmoittautuneita `<määrä>` (ei mukana odotetussa summassa).” | Tieto yhteenvedossa. | Ei mitään. |
| ”`<määrä>` maksaneella on yhä avoin perintätapaus.” | Joku on maksanut, mutta hänen tapauksensa on auki Perinnässä. Tapaus ei sulkeudu itse. | Avaa lista Maksettu (tai katso Summapoikkeamat), valitse rivin **Avaa Perinnässä** ja merkitse tapaus maksetuksi. |
| ”`<määrä>` maksaneella voi olla avoin perintätapaus. Tarkista Perinnästä.” | Joku on maksanut, ja hänen sähköpostillaan on avoin tapaus, mutta sovellus ei tiedä, onko se hänen vai toisen, jolla on sama sähköposti. | Katso Perinnästä, kenen tapaus on. Jos se on maksaneen, merkitse se maksetuksi. |
| ”`<määrä>` perintätapausta ei löydy ilmoittautumisista. Tarkista ne Perinnästä.” | Tapahtumalla on perintätapaus ihmisestä, jota ei ole lisätyssä ilmoittautumistiedostossa, esimerkiksi koska ilmoittautuminen on poistettu tai sähköposti on vaihtunut. Näin käy myös, jos nimeä on korjattu eikä ilmoittautuneella ole sähköpostia eikä vastausnumeroa. | Tarkista tapaus Perinnässä. Tarkista myös, että lisäsit oikean tiedoston. Jos tapauksen ihminen on listalla uusilla tiedoilla, älä siirrä häntä uudelleen: hänelle tulisi toinen tapaus. |
| ”Perinnässä `<summa>` € · puuttuu nyt `<summa>` €” | Henkilö on perinnässä, mutta tapauksen summa on eri kuin nyt puuttuva summa. | Valitse **Päivitä perinnän summa**, jos nyt puuttuva summa on oikea. Jos pienensit summaa itse, esimerkiksi käteismaksun takia, jätä se ennalleen. |
| ”Perintätapaus on yhä auki.” | Henkilöllä on perintätapaus, mutta hän ei ole enää maksamattomien eikä vajaasti maksaneiden joukossa. | Valitse **Avaa Perinnässä** ja sulje tapaus, jos et enää odota maksua. |
| ”Samalla sähköpostilla on avoin perintätapaus – tarkista Perinnästä.” | Sovellus ei tiedä, onko avoin tapaus tämän ihmisen vai jonkun toisen, jolla on sama sähköposti. Näin käy myös, jos ilmoittautuneella on sähköposti ja hänen nimeään on korjattu tiedostossa siirron jälkeen. Listan siirto ohittaa hänet. | Katso Perinnästä, kenen tapaus on. Jos se on hänen, jatka sen hoitamista Perinnässä. Jos se ei ole hänen, valitse rivin **Siirrä perintään**. Jos painiketta ei ole, toinen tapaus käyttää samaa tunnistetta. Sulje se ensin, jos se on turha. Muuten kirjoita tämän ihmisen nimi sen huomautukseen ja siirrä hänet, kun toinen tapaus on suljettu. |
| ”Sama sähköposti on usealla – tarkista, että merkintä kuuluu hänelle.” | Selvitetyksi merkityn ilmoittautuneen sähköposti on myös toisella ilmoittautuneella. Merkintä tallentuu tunnisteella, joka tehdään sähköpostista ja rivien järjestyksestä. Kun rivejä poistetaan tai järjestetään uudelleen, merkintä voi siirtyä toiselle. | Katso nimestä ja huomautuksesta, että merkintä kuuluu tälle ihmiselle. Jos ei kuulu, valitse **Kumoa** ja merkitse oikea ihminen. |
| ”Lisäksi usean tapahtuman viitteellä: `<määrä>` kpl, `<summa>` €” | Tapahtuman listassa Maksaneet ilman ilmoittautumista on maksuja, joissa on usean tapahtuman viite. Niitä ei lasketa saatuun summaan. | Selvitä, mitä maksu koskee, ja liitä se oikeaan ilmoittautuneeseen tai merkitse selvitetyksi. |
| ”Lisäksi selvitetyiksi merkittyjä maksuja: `<määrä>` kpl, `<summa>` €” | Tapahtumassa on selvitetyiksi merkittyjä maksuja. Niitä ei lasketa saatuun summaan. | Ota ne huomioon, kun vertaat saatua summaa kirjanpitoon. |
| ”Sama maksu on päätetty useammassa tapahtumassa (`<tapahtumat>`). Se lasketaan tapahtumaan `<tapahtuma>`. Poista ylimääräinen päätös.” | Samalla maksulla on liitos tai selvitys useammassa tapahtumassa. Maksu lasketaan vain yhteen tapahtumaan. | Valitse **Poista ylimääräinen päätös**, jos maksu kuuluu tapahtumaan, johon se lasketaan. Muuten valitse siinä tapahtumassa maksun kohdalla **Kumoa**. Katso [vaihe 6](#6-tee-päätökset). |
| ”Poistetaanko maksun päätös tapahtumista `<tapahtumat>`? Maksu lasketaan sen jälkeen vain tapahtumaan `<tapahtuma>`.” (ja tarvittaessa ”Tapahtumaa `<tapahtuma>` ei ole valittu, joten et näe sen päätöstä nyt.”) | Vahvistus ennen kuin painike **Poista ylimääräinen päätös** poistaa saman maksun päätökset muista tapahtumista. Valitsematta jääneen tapahtuman päätös ei näy nyt, ja jos valitsisit senkin tapahtuman, sen päätös voisi tulla voimaan. | Valitse OK vain, jos maksu kuuluu tapahtumaan, johon se nyt lasketaan. Muuten peruuta ja valitse tarvittaessa myös toinen tapahtuma. |
| ”Kaksi yhtä hyvää vaihtoehtoa.” | Maksu sopii yhtä hyvin useammalle ilmoittautuneelle, esimerkiksi sisaruksille. | Valitse oikea painikkeesta **Hyväksy: `<nimi>`** tai hylkää ehdotus. |
| ”Maksussa on tapahtuman `<tapahtuma>` viite.” | Maksussa on toisen valitun tapahtuman viite, mutta maksaja osuu tämän tapahtuman ilmoittautuneeseen. Katso [Väärä viite](#miten-maksuvalvonta-päättelee-kuka-maksoi). | Hyväksy, jos maksu kuuluu tähän tapahtumaan. Jos hylkäät, maksu palaa toisen tapahtuman listaan Maksaneet ilman ilmoittautumista. |
| ”Samalla viitteellä on avoin tapahtuma `<tapahtuma>` – tarkista, kumpaan maksu kuuluu.” | Samalla vakioviitteellä on aiemmin alkanut tapahtuma, jota ei ole merkitty tarkistetuksi. Maksu voi olla myöhässä tullut maksu siihen, joten sovellus ei kohdista sitä itse. | Tarkista maksajalta tai aiemman tapahtuman maksamattomista, kumpaa maksu koskee. Hyväksy, jos se kuuluu tähän tapahtumaan. Kun aiempi tapahtuma on merkitty tarkistetuksi, se ei enää estä kohdistamista. |
| ”Viitteellä on myös linkkejä ilman tapahtumaa – tarkista, mistä maksu on.” | Samalla vakioviitteellä on maksulinkkejä, jotka eivät kuulu mihinkään tapahtumaan. Maksusta ei näe, kummasta linkistä se tuli, joten sovellus ei kohdista sitä itse. | Hyväksy, jos maksu kuuluu tähän tapahtumaan. Muuten hylkää ehdotus. |
| ”Maksu tuli tapahtuman `<tapahtuma>` aikana.” | Maksu tuli saman vakioviitteen toisen tapahtuman aikana, mutta maksaja osuu tämän tapahtuman ilmoittautuneeseen. Se voi olla esimerkiksi viime vuoden lipun myöhässä tullut maksu. | Hyväksy, jos maksu kuuluu tähän tapahtumaan. Jos hylkäät, maksu palaa sen tapahtuman maksuihin, jonka aikana se tuli. Jos sitä tapahtumaa ei ole valittu, maksu lasketaan huomautukseen valitsematta jääneistä. |
| ”Maksu tuli myyntipaikkaan, jota ei ole tapahtuman `<tapahtuma>` linkeissä.” | Maksussa on tapahtuman viite, mutta se maksettiin myyntipaikkaan, jota tapahtuman omat maksulinkit eivät käytä. Maksu voi olla tehty saman vakioviitteen toisen tapahtuman linkillä, joten sovellus ei kohdista sitä itse. | Tarkista, minkä tapahtuman linkissä myyntipaikka on. Hyväksy, jos maksu kuuluu silti tähän tapahtumaan. Muuten hylkää ehdotus. |
| ”Maksu on jo liitetty tapahtumaan `<tapahtuma>`.” | Olet jo liittänyt maksun ilmoittautuneeseen tai merkinnyt sen selvitetyksi toisessa tapahtumassa, jota et ehkä valinnut nyt. Tapahtumalla voi olla sama tai eri vakioviite. Siksi sovellus ei kohdista sitä itse tähän tapahtumaan. | Jos aiempi päätös on oikein, hylkää ehdotus. Jos hyväksyt ehdotuksen, maksu siirtyy tähän tapahtumaan, ja aiempi päätös poistuu. |
| ”Maksussa on useamman tapahtuman viite.” | Maksussa on usean tapahtuman viite. Se näkyy jokaisen mainitun tapahtuman listassa Maksaneet ilman ilmoittautumista, mutta sitä ei lasketa minkään tapahtuman saatuun summaan. | Selvitä maksajalta, mitä maksu koskee. Liitä se oikeaan ilmoittautuneeseen tai merkitse selvitetyksi. |
| ”Kirjanpidon viitejaossa MobilePay-maksut, joiden viestissä on muutakin kuin viite, ovat ilman viitettä -rivillä.” | Maksuvalvonta löytää viitteen myös pidemmästä viestistä, Kirjanpito-työkalu vain viestistä, joka on pelkkä viite. | Ota tämä huomioon, kun vertaat saatua summaa kirjanpitoon. Katso [vaihe 5](#5-lue-tulokset). |
| ”Viitteettömät maksut, joille ei löytynyt ilmoittautunutta” (lista korttien alla) | Maksuja ilman viitettä, joille ei löytynyt ilmoittautunutta mistään valitusta tapahtumasta: tapahtumamyynnin myyntipaikan MobilePay-maksuja ja tilisiirtoja, joiden summa on tapahtuman hinta tai sen monikerta. Sarake Kanava kertoo, kumpi maksu on. | Selvitä maksaja. Liitä maksu oikeaan ilmoittautuneeseen tai merkitse se selvitetyksi, jos se ei kuulu tapahtumiin. |
| ”Hylätyt ehdotukset” (lista) ja ”Hylätty ehdotus” (merkintä rivillä) | Olet hylännyt maksun ehdotuksen. Jos maksu ei näy tämän tapahtuman muissa listoissa eikä viitteettömien maksujen listassa (esimerkiksi koska se on ehdotus toisessa tapahtumassa), se on tämän kortin listassa Hylätyt ehdotukset. | Jos hylkäsit vahingossa, valitse **Kumoa**. Ehdotus palaa. |

#### Päätökset ja kopiointi

| Viesti | Mitä se tarkoittaa | Mitä teet |
|---|---|---|
| ”`<määrä>` maksamattomalla ei ole sähköpostia: `<nimet>`” tai ”`<määrä>` vajaasti maksaneella ei ole sähköpostia: `<nimet>`” | Näiden ilmoittautuneiden sähköposti puuttuu, joten he eivät ole kopioitavassa listassa. Nimet eivät näy tulosteessa. | Ota heihin yhteyttä muuta kautta. |
| ”OP:n tiliotetta ei ole lisätty, joten tilisiirrolla maksaneet ovat listalla. Kopioidaanko silti?” | Ilman tiliotetta tilisiirrolla maksaneet näkyvät maksamattomina. | Valitse Peruuta ja lisää tiliote. Jatka vain, jos kukaan ei ole voinut maksaa tilisiirrolla. |
| ”OP:n tiliotetta ei ole lisätty, joten tilisiirrolla maksaneet ovat listalla.”, ”MobilePayn raporttia ei ole lisätty, joten MobilePaylla maksaneet ovat listalla.” tai ”Tapahtumassa on `<määrä>` kuitattavaa ehdotusta, joten joku listalla voi olla jo maksanut.” ja lopuksi ”Siirretäänkö silti perintään?” | Vahvistus ennen siirtoa, kun joku siirrettävistä voi olla jo maksanut. | Valitse Peruuta, lisää puuttuva tiedosto ja käy ehdotukset läpi. Jatka vain, jos tiedät, että siirrettävät eivät ole maksaneet. |
| ”Siirretty perintään: `<määrä>`.” | Ihmiset ovat nyt [Perinnässä](#perintä). | Merkitse siellä yhteydenotot. |
| ”1 ilmoittautuneen summa puuttuu, joten häntä ei siirretty.” tai ”`<määrä>` ilmoittautuneen summa puuttuu, joten heitä ei siirretty.” | Näiden ilmoittautuneiden odotettua summaa ei tiedetä. | Anna summa mäppäyksessä ja siirrä heidät sitten. |
| ”Sähköpostit kopioitu”, ”Lista kopioitu”, ”Viesti kopioitu” tai ”Kopioitu” | Kopiointi onnistui: sähköpostit, Maksaneet ilman ilmoittautumista -lista, muistutus- tai perintäviesti tai summa on nyt leikepöydällä. | Liitä teksti haluamaasi paikkaan. |
| ”Ei kopioitavaa.” | Listalla ei ole yhtään sähköpostia tai rivejä. | Ei mitään. |
| ”Kopiointi ei onnistunut.” | Kopiointi leikepöydälle ei onnistunut. | Yritä uudelleen. |
| ”Merkitäänkö `<tapahtuma>` tarkistetuksi? Tapahtuman tallennetut päätökset (`<määrä>` kpl) poistetaan.” | Vahvistus ennen kuin tapahtuma merkitään tarkistetuksi ja sen päätökset poistetaan. | Vahvista vain, jos tarkistus on valmis. Katso [vaihe 8](#8-merkitse-tapahtuma-tarkistetuksi). |
| ”`<määrä>` maksamatonta tai vajaasti maksanutta ei ole perinnässä. Heidän tietonsa eivät säily.” (edellisen vahvistuksen lopussa, ja myös Sulje tarkistamatta -vahvistuksen lopussa, kun tapahtuman tulokset ovat sivulla) | Sovellus unohtaa nämä ihmiset, kun tapahtuma on tarkistettu ja tiedostot suljettu. | Peruuta ja siirrä heidät perintään, jos odotat vielä heidän maksujaan. |
| ”Poistetaanko tapahtuman `<tapahtuma>` tallennetut päätökset (`<määrä>` kpl)?” | Vahvistus ennen kaikkien päätösten poistoa. Tapahtuma jää tarkistamattomaksi. | Vahvista, jos haluat aloittaa tarkistuksen alusta. |

#### Maksuvalvonnan asetukset

| Viesti | Mitä se tarkoittaa | Mitä teet |
|---|---|---|
| ”Tapahtumamyynnin myyntipaikkaa ei enää löydy myyntipaikoista, joten tilalle on valittu `<nimi>` (`<numero>`). Tarkista valinta ja tallenna.” | Tallennettu tapahtumamyynnin myyntipaikka on poistettu listasta, tai asetukset on tuotu toisesta tiedostosta. Maksuvalvonta käyttää sillä välin oletusta. Maksuvalvonta-osio avautuu, jotta näet viestin. | Valitse oikea myyntipaikka ja tallenna asetukset. |
| ”Lisää myyntipaikka, niin Maksuvalvonta tietää, mistä tapahtumamaksut tulevat.” | Myyntipaikkoja ei ole. | Lisää myyntipaikka kohdassa MobilePay-myyntipaikat ja tallenna. |
| ”Ei tallennettuja pohjia.” | Mäppäyspohjia ei ole vielä tallennettu. | Ei mitään. Pohja tallennetaan Maksuvalvonnassa kohdassa **Tallenna pohjaksi**. |
| ”Anna sarakkeen nimi.” | MobilePayn sarakkeen nimi on tyhjä. | Kirjoita nimi tai valitse Palauta oletukset. |
| ”Tuntematon kenttä `<kenttä>` – se näkyy viestissä sellaisenaan.” (viestipohja) | Viestipohjassa on aaltosulkeissa nimi, jota sovellus ei tunne. Viestipohjissa käytössä ovat {tapahtuma}, {summa}, {erapaiva}, {viite}, {nimi}, {linkki}, {saaja}, {tilinumero} ja {bic}. | Korjaa kentän nimi tai lisää kenttä painikkeilla. Maksulinkkiä viestipohjassa ei tarvita. |

### Perinnän viestit

| Viesti | Mitä se tarkoittaa | Mitä teet |
|---|---|---|
| ”Ei avoimia perintätapauksia. Siirrä maksamaton ilmoittautunut perintään Maksuvalvonnan tuloksista.” | Kukaan ei ole perinnässä. | Ei vaadi toimia. |
| ”Anna päivä.” | Yhteydenoton päivä puuttuu tai on kirjoitettu kesken. | Valitse päivä, jona otit yhteyttä. |
| ”Päivä ei voi olla tulevaisuudessa.” | Yhteydenoton päivä on tämän päivän jälkeen. | Korjaa päivä. |
| ”Anna summa, joka on yli 0 €. Jos kaikki on maksettu, valitse Merkitse maksetuksi.” | Tapauksen summa on tyhjä tai nolla. | Kirjoita summa, joka on vielä maksamatta. Jos mitään ei puutu, valitse Peruuta ja sitten **Merkitse maksetuksi**. |
| ”`<määrä>` valitulla ei ole sähköpostia: `<nimet>`” | Näiden valittujen sähköposti puuttuu, joten he eivät ole kopioitavassa listassa. Nimet eivät näy tulosteessa. | Ota heihin yhteyttä muuta kautta. |
| ”Merkitäänkö maksetuksi: `<nimi>`, `<tapahtuma>`, `<summa>`? Tapauksen tiedot poistetaan, eikä niitä saa takaisin.” | Vahvistus ennen kuin tapaus poistetaan maksettuna. | Vahvista, kun olet nähnyt maksun. |
| ”Luovutaanko saatavasta: `<nimi>`, `<tapahtuma>`, `<summa>`? Tapauksen tiedot poistetaan, eikä niitä saa takaisin.” | Vahvistus ennen kuin tapaus poistetaan ilman maksua. | Vahvista, jos et enää odota maksua. |
| ”Merkitse myös selvitetyksi Maksuvalvonnassa” | Valinta edellisissä vahvistuksissa, kun tapahtuman ilmoittautumistiedosto on auki Maksuvalvonnassa. Sen alla lukee: ”Henkilö ei silloin palaa maksamattomiin. Maksuvalvonta säilyttää hänen tunnisteensa, yleensä sähköpostin, joskus nimen, kunnes tapahtuma merkitään tarkistetuksi.” | Katso [Kun maksu on tullut](#kun-maksu-on-tullut). |
| ”Merkitty maksetuksi. Tiedot poistettu.” tai ”Saatavasta luovuttu. Tiedot poistettu.” | Tapaus, sen yhteydenotot ja huomautus on poistettu. | Ei vaadi toimia. |
| ”Poistetaanko yhteydenotto `<tapa ja päivä>`?” | Vahvistus ennen yhteydenoton poistamista. Tapaus jää auki. | Vahvista, jos yhteydenotto on merkitty väärin. |

Viestit summan muodosta ovat kohdassa [Maksulinkkien viestit](#maksulinkkien-viestit) ja kopioinnin viestit kohdassa [Päätökset ja kopiointi](#päätökset-ja-kopiointi).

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
- MobilePayn raportit, joissa ovat maksajien nimet, puhelinnumeroiden osat ja maksujen viestit
- Maksuvalvonnassa Formsin ilmoittautumisviennit, joissa ovat ilmoittautuneiden nimet, sähköpostit ja vastaukset.

Kirjanpito-työkalu käyttää raportista vain summia, päivämääriä, rivityyppejä, viitteitä ja viestejä. Nimiä ja puhelinnumeroita se ei lue laskentaan eikä näytä niitä. Maksuvalvonta lukee lisäksi maksajan nimen ja maksun tunnisteen, koska se vertaa maksajia ilmoittautuneisiin. Puhelinnumeroita sekään ei lue.

**Mitä sovellus tallentaa:** vain tälle koneelle

- asetukset, myös Maksuvalvonnan asetukset, viestipohjat ja mäppäyspohjat (pohjissa on vain sarakkeiden otsikot ja roolit)
- kielen (suomi tai englanti)
- teeman (järjestelmän mukaan, vaalea tai tumma)
- vakioviitteet, tapahtumat ja tallennetut maksulinkit
- **Maksuvalvonnan päätökset:** jokaisesta käsin tekemästäsi päätöksestä maksun tunniste, ilmoittautuneen tunniste (sähköposti, Formsin vastausnumero tai nimi), päätöksen tyyppi ja kirjoittamasi huomautus. Nämä ovat henkilötietoja.
- **Perintätapaukset:** jokaisesta ihmisestä, jonka olet siirtänyt perintään, nimi, sähköposti, ilmoittautuneen tunniste, tapahtuma, puuttuva summa, siirtopäivä, yhteydenottojen päivät ja tavat sekä huomautuksesi. Nämä ovat henkilötietoja.
- **Joidenkin käytettyjen maksujen tunnisteet** tarkistetuista tapahtumista. Niissä ei ole nimiä (ks. [vaihe 8](#8-merkitse-tapahtuma-tarkistetuksi)).
- **Maksuvalvonnan mäppäykset tapahtumittain:** sarakkeiden otsikot, roolit sekä ne hintaluokkien vastaukset, joille on annettu summa, summineen.

**Missä tiedot ovat:** kieltä ja teemaa lukuun ottamatta kaikki on yhdessä tiedostossa, tietokannassa `kirstunvartija.db`. Se on tässä kansiossa:

| Järjestelmä | Kansio |
|---|---|
| Windows | `%LOCALAPPDATA%\io.github.jerealeksanteri.mobilepay-helper` |
| macOS | `~/Library/Application Support/io.github.jerealeksanteri.mobilepay-helper` |
| Linux | `~/.local/share/io.github.jerealeksanteri.mobilepay-helper` |

**Tietokannassa ja sen kopiossa on nimiä,**

- kun jonkin tapahtuman tarkistus on kesken: päätöksissä on ilmoittautuneiden sähköposteja tai nimiä sekä huomautuksesi
- kun Perinnässä on avoimia tapauksia: niissä on nimiä, sähköposteja ja huomautuksia myös tapahtumista, jotka on jo tarkistettu.

Tietokantaa ei ole salattu. Säilytä kopio yhtä huolellisesti kuin ilmoittautumislistat, äläkä lähetä sitä eteenpäin. Kun päätökset poistetaan tai perintätapaus suljetaan, ne häviävät myös tietokannasta, mutta aiemmin ottamassasi kopiossa ne ovat yhä. Poista siksi vanhat kopiot, joita et enää tarvitse.

**Aiemman version tiedot:** kun päivität versioon 2.0.0, tiedot siirretään tietokantaan. Vanhat asetukset ja tallennetut linkit jäävät kopioksi vanhaan paikkaan sovelluksen sisäiseen muistiin. Sovellus ei enää päivitä niitä. Vanhat päätökset poistetaan sieltä siirron jälkeen, koska niissä on nimiä.

**Kuinka kauan Maksuvalvonnan ja Perinnän tiedot säilyvät:**

- Päätökset säilyvät, kunnes merkitset tapahtuman tarkistetuksi, suljet sen tarkistamatta, poistat päätökset painikkeella Poista tallennetut päätökset tai poistat tapahtuman. Tyhjennä ei poista niitä, eikä myöskään linkin poistaminen.
- Perintätapaus säilyy, kunnes valitset Perinnässä **Merkitse maksetuksi** tai **Luovu saatavasta** tai poistat sen tapahtuman. Silloin poistuvat myös yhteydenotot ja huomautus. Tapahtuman merkitseminen tarkistetuksi ei poista tapausta, eikä sovellus poista sitä itse ajan kuluessa.
- Jos valitset tapausta sulkiessasi **Merkitse myös selvitetyksi Maksuvalvonnassa**, Maksuvalvontaan jää päätös, jossa on henkilön tunniste: yleensä sähköposti, muuten Formsin vastausnumero tai nimi. Se säilyy kuten muutkin päätökset, yleensä siihen asti, kun merkitset tapahtuman tarkistetuksi.
- Käytettyjen maksujen tunnisteet säilyvät, kunnes avaat tapahtuman uudelleen tai poistat sen.
- Mäppäys säilyy myös tarkistuksen jälkeen, koska siinä ei ole henkilötietoja. Se poistuu, kun poistat tapahtuman.

**Tiedostoon, jonka Vie tiedot tallentaa, ei tule** Maksuvalvonnan päätöksiä, ilmoittautumisten mäppäyksiä, käytettyjen maksujen tunnisteita eikä Perinnän tapauksia. Siinä ei siis ole ilmoittautuneiden eikä maksajien tietoja, joten sen voi antaa seuraavalle rahastonhoitajalle. Mukana ovat nimet, jotka olet itse kirjoittanut vakioviitteille, tapahtumille ja linkeille.

**Mitä sovellus ei tallenna:**

- Pudottamiasi tiedostoja, ilmoittautuneiden listoja eikä tuloksia. Ne ovat vain muistissa ja unohtuvat, kun poistut Kirjanpidosta tai Maksuvalvonnasta, vaihdat kielen tai valitset Tyhjennä. Käyttöohjeen avaaminen ei tyhjennä niitä, eikä Perinnässä käyminen tyhjennä Maksuvalvontaa.
- Muita henkilötietoja maksajista ja ilmoittautuneista kuin Maksuvalvonnan päätökset ja Perinnän tapaukset. Perintään tallentuvat vain ne, jotka siirrät sinne itse.
- Sovellus ei lähetä mitään verkkoon. Linkit avautuvat selaimessa vain, kun itse valitset ne. Sovellus ei myöskään lähetä sähköpostia: kopioit osoitteet ja viestit itse.

**Tositteen liite** sisältää raportin alkuperäiset rivit, myös maksajien nimet ja puhelinnumeroiden osat. Se tallentuu vain, kun itse valitset Lataa tositteen liite. Säilytä se kirjanpidon liitteenä äläkä jaa sitä muualle.

**Tulosteessa** ei näy maksajien nimiä eikä maksujen viestejä. Maksuvalvonnan tulosteessa ei näy myöskään ilmoittautuneiden nimiä ja sähköposteja, huomautuksia eikä mäppäyksen esimerkkiarvoja. Perinnän tulosteessa ei näy nimiä, sähköposteja eikä huomautuksia. Summat, määrät ja tilat tulostuvat.

## Usein kysyttyä ja vianmääritys

### Päivitys MobilePay Helperistä

Sovelluksen nimi oli versioon 1.2.0 asti MobilePay Helper. Uusi versio löytää vanhan sovelluksen asetukset, tallennetut linkit ja päätökset ja siirtää ne tietokantaan ensimmäisellä käynnistyksellä. Katso [Päivitys versioon 2.0.0](#päivitys-versioon-200).

> Kun poistat vanhan sovelluksen Windowsista, **älä valitse sovelluksen tietojen poistamista** (”Delete the application data”). Asetukset, linkit ja päätökset katoaisivat myös uudesta versiosta, eikä linkkejä ja päätöksiä saisi takaisin.

1. Avaa vanha sovellus ja vie asetukset varmuuden vuoksi tiedostoon: **Asetukset → Vie asetukset**. Tiedostossa ei ole tallennettuja linkkejä eikä päätöksiä. Sulje sitten vanha sovellus.
2. Asenna Kirstunvartija, avaa se ja tarkista, että asetukset ja tallennetut linkit näkyvät. Älä käytä vanhaa sovellusta enää.
3. Poista vanha MobilePay Helper, jos se on yhä koneella. Jätä ”Delete the application data” valitsematta.

### Päivitys versioon 2.0.0

Versiosta 2.0.0 alkaen tiedot ovat tietokannassa. Kun avaat uuden version ensimmäisen kerran, sovellus siirtää vanhat asetukset, linkit ja päätökset. Sinun ei tarvitse tehdä mitään.

1. Sulje vanha versio, asenna uusi ja avaa se.
2. Lue sivun yläosan ilmoitus. Se kertoo, montako vakioviitettä, tapahtumaa ja linkkiä siirrettiin ja jäikö jotain siirtämättä. Viestit on selitetty kohdassa [Vanhojen tietojen siirto](#vanhojen-tietojen-siirto).
3. Avaa **Vakioviitteet** ja tarkista tapahtumien nimet ja päivät. Valitse sitten ilmoituksesta **Selvä**.

**Mitä linkeistä tuli:** kaikista saman vakioviitteen linkeistä tuli yksi tapahtuma, jos ainakin yhdellä oli eräpäivä. Jos eräpäivää ei ollut, linkit ovat suoraan vakioviitteen alla ilman tapahtumaa. Linkit ilman viitettä ovat yhä ilman vakioviitettä.

Tapahtuman aloituspäivä on linkkien aikaisin aloituspäivä. Vanha versio tallensi tyhjän aloituspäivän tallennuspäivänä, joten päivä saattoi olla eräpäivän jälkeen. Silloin aloituspäivä on nyt sama kuin eräpäivä. Korjaa se Vakioviitteissä päiväksi, jona lähetit linkit: Maksuvalvonta neuvoo lataamaan maksutiedostot aloituspäivästä alkaen.

**Älä käytä vanhaa versiota päivityksen jälkeen.** Siinä tekemäsi muutokset eivät siirry uuteen versioon, koska siirto tehdään vain kerran.

**Jos samalla vakioviitteellä oli kahden vuoden linkit,** ne ovat nyt yhdessä tapahtumassa, koska sovellus ei arvaa, mikä linkki kuuluu mihinkin vuoteen. Voit antaa asian olla, jos molemmat vuodet on jo tarkistettu. Muuten tee niistä kaksi tapahtumaa.

> Tallennetut päätökset jäävät nykyiseen tapahtumaan. Jos ne ovat väärältä vuodelta, sovellus voi näyttää maksaneeksi ihmisen, joka ei ole maksanut tämän vuoden lippua. Tee siksi vaihe 1 aina ensin.

1. Valitse Maksuvalvonnassa tapahtuman kohdalta **Sulje tarkistamatta**. Kysymyksessä lukee, montako tallennettua päätöstä tapahtumalla on.
   - **0 kpl:** valitse **Peruuta**. Nykyisestä tapahtumasta tulee vanhempi vuosi.
   - **Kaikki päätökset ovat varmasti samalta vuodelta:** valitse **Peruuta**. Nykyisestä tapahtumasta tulee se vuosi.
   - **Päätöksiä on molemmilta vuosilta, tai et ole varma:** valitse **OK** ja avaa tapahtuma heti takaisin: **Tarkistetut → Avaa uudelleen**, ja jos sovellus kysyy vahvistusta, **OK**. Päätökset on nyt poistettu, ja teet ne myöhemmin uudelleen. Jos et avaa tapahtumaa, sovellus pitää päätettyjä maksuja käytettyinä eikä ehdota niitä toiselle vuodelle. Nykyisestä tapahtumasta tulee vanhempi vuosi.
2. Valitse Vakioviitteissä tapahtuman kohdalta **Muokkaa** ja anna sille vaiheessa 1 valitun vuoden nimi, aloituspäivä ja eräpäivä.
3. Valitse vakioviitteen kohdalta **Uusi tapahtuma** ja anna toisen vuoden nimi ja päivät.
4. Siirrä toisen vuoden linkit Maksulinkeissä yksi kerrallaan. Kaikissa näkyvät nyt nykyisen tapahtuman nimi ja päivät, joten tunnista linkit summasta tai nimen alla olevasta vanhasta nimestä. Jos vanhaa nimeä ei näy, linkin nimi oli sama kuin tapahtuman nimi ennen vaihetta 2. Valitse **Avaa lomakkeelle**, vaihda **Maksun kohde** uuteen tapahtumaan ja valitse **Tallenna**. Poista sitten alkuperäinen rivi, jolla on yhä nykyisen tapahtuman päivät. Jos sama linkki oli käytössä molempina vuosina ja se on listalla vain kerran, älä poista sitä: kumpikin tapahtuma tarvitsee linkin jokaiselle hinnalleen. Jo lähetetyt linkit toimivat ennallaan.
5. Jos toinen vuosista on jo tarkistettu, valitse Maksuvalvonnassa sen kohdalla **Sulje tarkistamatta**.
6. Myös ilmoittautumisten mäppäys ja hintaluokkien summat jäävät nykyiseen tapahtumaan. Kun tarkistat sen, katso ensin, että ne ovat oikein ([vaihe 4](#4-mäppää-ilmoittautumisten-sarakkeet)).

### Päivitys versioon 2.1.0

Versiossa 2.1.0 on uusi työkalu [Perintä](#perintä), ja aloitusvalikon työkalut ovat ryhmissä. Asetukset, vakioviitteet, tapahtumat, linkit ja päätökset säilyvät. Sinun ei tarvitse tehdä mitään.

**Vanhempi versio ei enää avaa tietojasi,** kun olet avannut ne versiolla 2.1.0. Jos haluat varmuuden vuoksi mahdollisuuden palata vanhempaan versioon, ota [varmuuskopio](#varmuuskopio-ja-sen-palauttaminen) ennen päivitystä.

### Sovellus ei aukea macOS:llä

Sovellusta ei ole allekirjoitettu maksullisella kehittäjävarmenteella, joten macOS varoittaa ensimmäisellä kerralla.

1. Avaa sovellus kerran ja sulje varoitus.
2. Avaa Järjestelmäasetukset → Tietosuoja ja turvallisuus ja valitse **Avaa silti**.

Jos macOS sanoo, että sovellus on vahingoittunut, avaa Pääte ja suorita:

```
xattr -cr "/Applications/Kirstunvartija.app"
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
- Raportti on englanniksi, mutta rivityypeillä on asetuksissa yhä suomenkieliset nimet (ks. [Englanninkieliset tiedostot](#englanninkieliset-tiedostot)).
- Raportti on avattu ja tallennettu Excelissä.

Jos sovellus sallii latauksen mutta kirjanpidon käyttötilin saldo ei ole sama kuin pankissa, tarkista, että toit puhdistetun tiliotteen ja kirjasit jokaisen myyntipaikan tositteen. Jos ero ei selviä, tee kuukausi [käsin](#kirjanpito-käsin) ja kerro ongelmasta [Issues-sivulla](https://github.com/jerealeksanteri/kirstunvartija/issues).

### Raportti on avattu ja tallennettu Excelissä

Excel muuttaa tiedostoa tallentaessaan: erottimet, päivämäärät, desimaalit ja pitkät numerot, kuten viitteet, voivat muuttua. Silloin näet viestejä kuten ”Tuntematon tiedosto”, ”ei voi lukea summaksi” tai ”Saldo ei täsmää”.

Lataa tiedosto uudelleen pankista tai MobilePaysta. Jos haluat katsoa tiedostoa, avaa kopio äläkä tallenna sitä.

### Sarakkeiden nimet ovat muuttuneet

Jos MobilePay tai OP muuttaa tiedostonsa sarakkeita, tiedostolista näyttää ”Tuntematon tiedosto” ja luettelee puuttuvat sarakkeet.

1. Avaa tiedoston kopio tekstieditorissa (ei Excelissä) ja katso ensimmäinen rivi. Siinä ovat sarakkeiden nimet.
2. Avaa Asetukset → Kirjanpito ja korjaa vastaavan sarakkeen nimi kohtaan OP:n tiliote tai MobilePayn raportti.
3. Tallenna asetukset ja pudota tiedosto uudelleen.
4. Korjaus tulee seuraajalle samassa tiedostossa kuin muut tiedot (ks. [Tietojen vienti ja tuonti](#tietojen-vienti-ja-tuonti)).

**Tiedossa oleva muutos 12.1.2027:** Vipps MobilePay vaihtaa raporttien sarakkeen `MSN/MobilePay-lyhytnumero` nimeksi `MSN/Vipps-numero`. Sovellus tunnistaa molemmat nimet versiosta 2.2.1 alkaen, joten sinun ei tarvitse muuttaa asetuksia. Voit käyttää ennen muutosta ja sen jälkeen ladattuja raportteja myös yhtä aikaa. Jos saman myyntipaikan rivit tulevat sekä vanhasta että uudesta raportista, tositteen liitettä ei voi muodostaa. Lataa silloin myyntipaikan raportti uudelleen yhtenä tiedostona ja poista vanhat raportit listalta. Muutoksen yhteydessä raporttien sähköpostit alkavat tulla osoitteesta noreply@vipps.no.

Jos sarakkeita on poistunut tai muoto on muuttunut muuten, älä yritä korjata sitä asetuksilla. Tee kuukausi [käsin](#kirjanpito-käsin) ja kerro muutoksesta [Issues-sivulla](https://github.com/jerealeksanteri/kirstunvartija/issues).

### Maksuvalvonnan saatu summa ei täsmää kirjanpitoon

Maksuvalvonnan Saatu-summa ei ole sama luku kuin kirjanpidon tapahtumaprojektin myynti. Erotus syntyy yleensä näistä:

- Saatu ei sisällä ehdotuksia, joita et ole hyväksynyt, maksuja, joissa on useamman tapahtuman viite, eikä selvitetyiksi merkittyjä maksuja. Kahden jälkimmäisen määrät ja summat näkyvät yhteenvedon Lisäksi-riveillä. Katso [vaihe 5](#5-lue-tulokset).
- Kirjanpito-työkalu jakaa myynnin viitteelle vain, kun koko viesti on viite. Maksu, jonka viesti on esimerkiksi ”1834 Matti Meikäläinen”, on Maksuvalvonnassa tapahtuman maksu mutta kirjanpidossa rivillä Myynti ilman viitettä.
- Aikaväli: Maksuvalvonta katsoo maksuja aloituspäivästä tähän päivään, kirjanpito kuukausittain.

### Maksuvalvonnan päätökset katosivat

Päätökset poistetaan aina, kun merkitset tapahtuman tarkistetuksi, suljet sen tarkistamatta tai poistat sen. **Avaa uudelleen** ei tuo niitä takaisin. Katso [vaihe 8](#8-merkitse-tapahtuma-tarkistetuksi).

Perintätapaukset eivät poistu päätösten mukana. Tapaus poistuu vain, kun suljet sen [Perinnässä](#perintä) tai poistat sen tapahtuman.

Muita syitä:

- **Vaihdoit konetta tai toit tiedot tiedostosta.** Päätökset eivät ole mukana tiedostossa, jonka Vie tiedot tallentaa. Ne siirtyvät vain, kun kopioit koko tietokannan.
- **Palautit vanhat asetukset ja linkit** kadonneen tietokannan tilalle. Päätökset eivät yleensä ole siinä mukana.
- **Päivitit versioon 2.0.0,** ja osa vanhoista päätöksistä oli viallisia. Siirron ilmoitus kertoi niiden vakioviitteet.

Jos sinulla on tietokannan kopio ajalta, jolloin päätökset olivat tallella, voit palauttaa sen. Tee muuten päätökset uudelleen.

### Mihin tiedostoni tallentuivat?

Sovellus ei tallenna pudotettuja tiedostoja. Puhdistettu tiliote ja liitteet tallentuvat sinne, minne ne tallennat. Asetukset, tapahtumat, linkit, päätökset ja perintätapaukset ovat tietokannassa. Sen paikka on kohdassa [Tietosuoja](#tietosuoja).

### Tallennetut linkit tai asetukset katosivat

Asetukset, vakioviitteet, tapahtumat ja linkit ovat vain sillä koneella ja sillä käyttäjätilillä, jolla ne tehtiin.

- **Vaihdoit konetta:** vie tiedot vanhalla koneella ja tuo ne uudella (ks. [Tietojen vienti ja tuonti](#tietojen-vienti-ja-tuonti)).
- **Poistit tapahtuman:** myös sen linkit poistettiin. Ne saa takaisin vain varmuuskopiosta tai tiedostosta, jonka olet aiemmin vienyt painikkeella Vie tiedot. Jo lähetetyt linkit toimivat yhä.
- **Et löydä tapahtumaa Maksulinkkien listalta:** se on voitu merkitä tarkistetuksi, tai sen vakioviite on arkistoitu. Etsi se Vakioviitteistä ja valitse **Tee maksulinkki**.
- **Sovellus kertoo, että tietokantaa ei löydy:** toimi seuraavan kohdan mukaan.

Jos tiedosto katoaa, sovellus ei aloita huomaamatta tyhjästä, vaan kertoo siitä käynnistyessään.

### Tietokanta on vioittunut tai kadonnut

Jos sovellus ei saa tietokantaa auki, se näyttää valikon sijaan virhesivun. Kaikki sivun viestit on selitetty kohdassa [Käynnistyksen ja tallennuksen viestit](#käynnistyksen-ja-tallennuksen-viestit). Tässä ovat kaksi hankalinta tilannetta.

**”Tietokantaa ei löydy, vaikka se on ollut tällä koneella.”** Sivulla on enintään kolme vaihtoehtoa painikkeen **Avaa käyttöohje selaimessa** lisäksi:

| Painike | Mitä se tekee |
|---|---|
| Yritä uudelleen | Etsii tiedostoa uudelleen. Valitse tämä, kun olet palauttanut tiedoston paikalleen. Tämä ei muuta mitään. |
| Palauta vanhat asetukset ja linkit | Tekee uuden tietokannan tiedoista, jotka jäivät versiota 2.0.0 edeltäneestä versiosta. Saat asetukset ja linkit sellaisina kuin ne olivat päivityksen aikaan. Sen jälkeen tekemäsi muutokset, Maksuvalvonnan päätökset ja perintätapaukset puuttuvat. Painike näkyy vain, jos vanhoja tietoja on. |
| Aloita alusta | Tekee uuden tyhjän tietokannan. Sovellus kysyy ensin vahvistuksen. |

Etsi ensin varmuuskopio. **Kahta viimeistä valintaa ei voi perua sovelluksessa:** sen jälkeen sovellus käyttää uutta tietokantaa, eikä sivu tule enää näkyviin. Jos löydät varmuuskopion myöhemmin, voit palauttaa sen, mutta se korvaa kaiken, mitä olet tehnyt sen jälkeen.

**”Tietokantaa ei voitu avata.”, eikä uudelleen yrittäminen tai koneen käynnistäminen auta.** Tiedosto voi olla vioittunut.

1. Kirjoita muistiin sivulla kohdassa Tiedosto näkyvä polku. Sen loppuosa `kirstunvartija.db` on tiedoston nimi, ja alkuosa on kansio. Sulje sitten sovellus.
2. Avaa kansio ja anna tiedostolle `kirstunvartija.db` toinen nimi, esimerkiksi `kirstunvartija-rikki.db`. Älä poista sitä. Jos kansiossa on myös tiedosto `kirstunvartija.db-journal`, siirrä se pois kansiosta.
3. Jos sinulla on varmuuskopio, kopioi se samaan kansioon nimellä `kirstunvartija.db`.
4. Avaa sovellus. Jos sinulla ei ollut varmuuskopiota, sovellus kertoo, että tietokantaa ei löydy. Valitse silloin jokin yllä olevista vaihtoehdoista. Tuo sen jälkeen tiedot, jos olet aiemmin vienyt ne tiedostoon.

### Varmuuskopio ja sen palauttaminen

**Vie tiedot** riittää useimmille varmuuskopioksi: siinä ovat asetukset, vakioviitteet, tapahtumat ja linkit. Kaiken muunkin, kuten kesken olevat päätökset ja perintätapaukset, saat talteen, kun kopioit tietokannan. Kansio on kohdassa [Tietosuoja](#tietosuoja).

Kansion saat auki näin:

- **Windows:** liitä kansion polku Resurssienhallinnan osoiteriville ja paina Enter.
- **macOS:** valitse Finderissa **Siirry → Siirry kansioon…** ja liitä polku.
- **Linux:** kansio on piilossa. Kirjoita polku tiedostonhallinnan osoiteriville.

**Näin otat kopion:**

1. Sulje sovellus.
2. Jos kansiossa on myös tiedosto `kirstunvartija.db-journal`, avaa sovellus kerran ja sulje se ennen kopiointia. Tiedosto voi jäädä kansioon. Sitä ei tarvitse kopioida.
3. Kopioi tiedosto `kirstunvartija.db` turvalliseen paikkaan. Kopiossa voi olla nimiä.

**Näin palautat kopion:**

1. **Sulje sovellus ensin.** Se pitää tiedostoa varattuna, kun se on auki, eikä Windows anna silloin korvata tiedostoa.
2. Siirrä nykyinen `kirstunvartija.db` toiseen kansioon tai anna sille toinen nimi. Jos kansiossa on myös `kirstunvartija.db-journal`, siirrä se samalla pois. Näin saat nykyiset tiedot takaisin, jos kopio onkin väärä.
3. Kopioi varmuuskopio kansioon nimellä `kirstunvartija.db`.
4. Avaa sovellus ja tarkista, että tiedot ovat oikein. Poista sitten siirtämäsi vanha tiedosto, koska siinäkin voi olla nimiä.

**Jos sovellus ei käynnisty,** avaa tämä ohje virhesivun painikkeella **Avaa käyttöohje selaimessa** tai kopioi selaimeen painikkeen alla näkyvä osoite. Sivulla itsellään lukee, mikä on vikana, ja yleensä myös tietokannan polku (Tiedosto) ja syy (Syy). Jos tietokantaa ei löydy, sivulla on myös lyhyt ohje varmuuskopion palauttamiseen. Kirjoita polku muistiin, ennen kuin suljet sovelluksen.

**Näin siirrät kaiken toiselle koneelle:** asenna uudelle koneelle sama tai uudempi versio, avaa se kerran ja sulje se. Palauta sitten kopio uudelle koneelle samalla tavalla. Jos päätöksiä ei ole kesken eikä perintätapauksia auki, helpompi tapa on **Vie tiedot** ja **Tuo tiedot**.
