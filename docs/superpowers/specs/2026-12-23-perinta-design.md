# Perintä ja aloitusvalikon ryhmät

Päivitetty 23.12.2026. Tila: hyväksytty 23.12.2026.

Tehdään [Vakioviitteiden ja tietokannan](2026-12-23-vakioviitteet-tietokanta-design.md) (2.0.0) jälkeen ja ennen käännöksiä. Koodissa Maksuvalvonta on `taxman`.

## Tarkoitus

Maksuvalvonta kertoo, ketkä eivät ole maksaneet, mutta tieto häviää, kun tiedostot suljetaan. Sen jälkeen rahastonhoitaja ottaa itse yhteyttä maksamattomiin ja selvittää asian. Vaivalloisinta on **muistaa kaikki**: keneen on oltu yhteydessä, onko asia kesken ja onko maksu tullut (rahastonhoitaja 23.12.2026).

Perintä on rahastonhoitajan oma lista näistä ihmisistä. Se näyttää, kenen maksua odotetaan, jotta maksun voi etsiä MobilePaysta tai OP:sta. Kun maksu on tullut, henkilön tiedot poistetaan.

## Käsitteet

- **Perintätapaus:** yksi ihminen, yksi tapahtuma ja yksi puuttuva summa. Kahdesta tapahtumasta velkaa oleva on kaksi tapausta.
- **Yhteydenotto:** päivä ja tapa (Muistutus, Perintä tai Muu), jolla rahastonhoitaja on ollut yhteydessä.
- **Vaihe** päätellään yhteydenotoista, eikä sitä tallenneta: *Ei yhteyttä*, kun niitä ei ole, muuten *Odottaa maksua*. Maksettua vaihetta ei ole, koska maksettu tapaus poistetaan.

## Tavoitteet

- Yhdellä silmäyksellä näkee, kenen maksua odotetaan, ilman tiedostoja ja tapahtuman valintaa.
- Tapaus säilyy, vaikka tapahtuma merkitään tarkistetuksi.
- Vain ne tallennetaan, jotka rahastonhoitaja itse siirtää perintään.
- Maksun jälkeen tapaus poistetaan kokonaan. Ainoa poikkeus on rahastonhoitajan itse valitsema selvitysmerkintä Maksuvalvonnassa (ks. [tapauksen sulkeminen](#tapauksen-sulkeminen)).
- Aloitusvalikko kertoo ryhmillä, mihin mitäkin työkalua käytetään.

## Ei tavoitteena

- Maksujen automaattinen etsiminen tai tapausten sulkeminen sovelluksen toimesta.
- Viestien lähettäminen, muistutuskulut, korot ja aineisto perintätoimistolle.
- Velan kirjaaminen käsin ilman Maksuvalvontaa.
- Tapausten siirto seuraavalle rahastonhoitajalle.
- Historia tai tilasto maksetuista ja luovutuista tapauksista.
- Maksujen kohdistuksen (`matchEvents`) tai Kirjanpidon laskennan muuttaminen.

## Epäonnistumista, vaikka koodi toimisi

- Tapaus katoaa ilman, että rahastonhoitaja on itse poistanut sen.
- Suljetun tapauksen nimi, sähköposti, huomautus tai yhteydenotto jää Perinnän tauluihin, tai sulkeminen jättää jäljen Maksuvalvontaan ilman, että rahastonhoitaja valitsi sen.
- Joku siirtyy tietokantaan ilman, että rahastonhoitaja painoi siirtopainiketta.
- Vie tiedot -tiedostossa on perintätapausten tietoja.
- Maksuvalvonta tietää henkilön maksaneen, mutta rahastonhoitaja jatkaa perintää, koska siitä ei kerrottu.

## Rajoitteet

Repon käytännöt ovat voimassa: domain on puhdasta (kello ja uudet tunnisteet annetaan parametreina), summat ovat sentteinä, muutokset tehdään `store.update`-kutsulla, kysymykset `askConfirm`illa, ja nimet, sähköpostit ja huomautukset saavat luokan `.bk-private`, joten ne eivät tulostu. Testiaineisto on keksittyä.

## Toteutustapa

Rahastonhoitajan valinnat 23.12.2026.

**Missä tapaukset näkyvät**

- **A. Valittu: oma Perintä-sivu**, kortti aloitusvalikossa. Odotettavat näkyvät heti ilman tiedostoja. Haittana on yksi sivu lisää, ja Maksuvalvonnan tiedostojen pitää säilyä sivulla käydessä.
- B. Osio Maksuvalvonnan yläosassa. Kaikki maksuihin liittyvä olisi yhdessä paikassa, mutta pitkä sivu pitenisi, ja päivittäinen lista olisi yhden tarkistuksen työvaiheiden seassa.
- C. Tapaukset tapahtuman päätöksinä. Hylätty: päätökset poistetaan, kun tapahtuma merkitään tarkistetuksi.

**Miten maksu todetaan**

- **A. Valittu: rahastonhoitaja etsii maksun itse** MobilePaysta tai OP:sta ja merkitsee tapauksen maksetuksi.
- B. Sovellus ehdottaa maksua pudotetuista tiedostoista. Vähemmän etsimistä, mutta enemmän logiikkaa.
- C. Kuten B, mutta varmat sulkeutuvat itse. Väärä osuma poistaisi tapauksen huomaamatta.

**Ketkä siirretään**

- **Valittu: rahastonhoitaja valitsee joka kerta**, yksi kerrallaan tai kaikki. Hylätyt: kaikki ensimmäisestä muistutuksesta alkaen, tai vain muistutuksen jälkeen jääneet.

**Rahastonhoitajan vaihtuessa**

- **Valittu: tapauksia ei siirretä.** Ne selvitetään tai niistä luovutaan ennen vaihtoa. Hylätyt: kopioitava lista ja valinta Vie tiedot -toiminnossa.

## 1. Tietomalli

| Taulu | Kentät |
|---|---|
| `debts` | `id`, `event_id`, `registrant_id`, `name`, `email` (voi olla tyhjä), `amount_cents` (> 0), `note` (voi olla tyhjä), `created` (päivä) |
| `debt_contacts` | `debt_id`, järjestys, `date`, `type` (`reminder`/`collection`/`other`) |

- `registrant_id` on Maksuvalvonnan ilmoittautuneen tunniste. Sama tapahtuma ja tunniste voi olla vain kerran.
- **Saman henkilön tunnistus Maksuvalvonnassa.** Tunniste voi muuttua, jos sähköpostisarake mäpätään toisin tai kaksoisilmoittautuminen poistetaan. Siksi tapauksen ilmoittautunut haetaan tapahtuman sisällä näin:
  1. sama tunniste ja, jos ilmoittautuneella on sähköposti, myös sama nimi. Sähköpostista tehty tunniste riippuu rivien järjestyksestä: kun yhteisen osoitteen toinen ilmoittautuminen poistetaan, sen tunniste siirtyy toiselle ihmiselle;
  2. muuten sama sähköposti ja sama nimi, jos parilla on tasan yksi tapaus ja tasan yksi ilmoittautunut, joille ei löytynyt paria kohdassa 1;
  3. jos samalla sähköpostilla on vielä sekä tapaus että ilmoittautunut, sovellus ei valitse. Näillä riveillä lukee `Samalla sähköpostilla on avoin perintätapaus – tarkista Perinnästä.`, ja listan siirto ohittaa ne. Yksittäin siirtäminen onnistuu, paitsi jos toisella tapauksella on jo sama tunniste. Silloin rivillä on sama teksti ilman painiketta.
  - Nimien sanajärjestys ja kirjainkoko eivät vaikuta. Merkitse tarkistetuksi -vahvistus laskee epäselvät perinnän ulkopuolelle: turha varoitus on parempi kuin unohdettu ihminen.
- Tapaukset, joille ei löydy ilmoittautunutta lisätystä tiedostosta, lasketaan tapahtuman korttiin: `N perintätapausta ei löydy ilmoittautumisista. Tarkista ne Perinnästä.`
- Tapahtuman nimi, päivät, vakioviite ja linkki luetaan aina tapahtumalta, joten korjaus Vakioviitteissä näkyy heti.
- `debts` poistuu tapahtuman mukana ja `debt_contacts` tapauksen mukana (`ON DELETE CASCADE`).
- Taulut lisätään skeeman versiona 2. Version 1 rivejä ei muuteta. Vanhempi sovellus kertoo silloin nykyisellä viestillään, että tiedot on tallennettu uudemmalla versiolla.
- `AppData` saa tapaukset yhteydenottoineen. Luku, `diffStatements` ja `clearStatements` käsittelevät ne kuten muutkin taulut. Rivi, jota ei voi lukea, on avausvirhe eikä katoa hiljaa.

## 2. Siirto Maksuvalvonnasta

- **Rivillä:** Maksamatta-listan ja Summapoikkeamien *Vajaa*-rivien painike **Siirrä perintään**.
- **Listalla:** **Siirrä kaikki perintään** Maksamatta-listassa ja **Siirrä vajaasti maksaneet perintään** Summapoikkeamissa. Jo perinnässä olevat ohitetaan.
- **Summa** on sama puuttuva summa kuin rivin viestissä nyt: odotettu miinus maksettu. Jos odotettua summaa ei tiedetä, rivillä ei ole painiketta, ja listan siirto kertoo: `N ilmoittautuneen summa puuttuu, joten heitä ei siirretty.`
- **Vahvistus** kysytään, jos siirrettävä voi olla jo maksanut: OP:n tiliote tai MobilePayn raportti puuttuu, tai tapahtumassa on kuitattavia ehdotuksia. Kysymys kertoo syyn. Muuten siirto tehdään heti: `Siirretty perintään: N.`
- **Siirron jälkeen** henkilö pysyy listassaan merkinnällä `Perinnässä · 15,00 € · viimeksi 12.1.2027` tai `Perinnässä · 15,00 € · ei yhteyttä`. Painikkeen tilalla on linkki **Avaa Perinnässä**, joka vie tapauksen kohdalle.
- **Jos puuttuva summa on muuttunut**, esimerkiksi koska osa on maksettu, merkintä näyttää molemmat: `Perinnässä 15,00 € · puuttuu nyt 10,00 €`. Painike **Päivitä perinnän summa** muuttaa tapauksen summan. Sovellus ei muuta sitä itse, koska rahastonhoitaja on voinut pienentää summaa esimerkiksi käteismaksun takia.
- **Jos henkilö on myöhemmässä tarkistuksessa muussa listassa** (Maksettu, Selvitetyt tai muu summapoikkeama kuin Vajaa), samassa kohdassa lukee `Perintätapaus on yhä auki.` ja linkki **Avaa Perinnässä**. Tapaus ei sulkeudu itse. Koska Maksettu-lista on oletuksena suljettu, kortin yhteenvedossa on lisäksi rivi `N maksaneella on yhä avoin perintätapaus.` Jos ei ole varmaa, onko tapaus maksaneen vai toisen, jolla on sama sähköposti, rivi on `N maksaneella voi olla avoin perintätapaus. Tarkista Perinnästä.`
- Sähköpostien kopiointi ja tapahtumakohtaiset viestit toimivat kuten nyt, ja niissä ovat mukana myös perinnässä olevat.
- **Merkitse tarkistetuksi** kertoo vahvistuksessa, jos joku jäisi muistamatta: `N maksamatonta tai vajaasti maksanutta ei ole perinnässä. Heidän tietonsa eivät säily.` **Sulje tarkistamatta** kertoo saman, kun tapahtuman tulokset ovat sivulla. Tapaukset säilyvät tarkistuksessa, Sulje tarkistamatta -toiminnossa ja kun tapahtuma avataan uudelleen.
- Perinnässä käyminen ei tyhjennä Maksuvalvonnan tiedostoja, kuten ei käyttöohjekaan. Palatessa merkinnät ovat ajan tasalla. Koska aloitusvalikossa käynti tyhjentää tiedostot, Perinnän yläosassa on linkki **Takaisin Maksuvalvontaan**, kun siellä on tiedostoja.

## 3. Perintä-sivu

Reitti `#/perinta`, joka vapautui [nimien vaihdossa](2026-12-23-nimet-design.md).

```
Perintä                                          3 avointa · 50,00 €

Valitut (2)   [Kopioi sähköpostit (BCC)] [Merkitse yhteydenotto…]

Odottaa maksua (2)                                    [valitse kaikki]
[x] Matti Meikäläinen   matti@example.com                15,00 €
    Pikkujoulut 2026 · viite 1834
    Perintä 12.1.2027 · Muistutus 3.1.2027
    "lupasi maksaa perjantaina"
    [Merkitse maksetuksi] [Merkitse yhteydenotto…]
    [Kopioi viesti: Perintä ▾] [Muokkaa] [Luovu saatavasta]

Ei yhteyttä (1)                                       [valitse kaikki]
[ ] Testi Asiakas       testi@example.com                20,00 €
    Sitsit 2027 · viite 1847
    …
```

- **Järjestys:** ylimpänä *Odottaa maksua*, jossa pisimpään hiljaa ollut on ensin (vanhin viimeisin yhteydenotto). *Ei yhteyttä* on tapahtuman eräpäivän ja nimen mukaan.
- **Sama henkilö:** saman sähköpostin tapaukset ovat ryhmässään peräkkäin, ensimmäisen paikalla. Jos ne ovat eri ryhmissä, kummallakin rivillä lukee `Toinen avoin tapaus: <tapahtuma>`.
- **Etsimistä varten** nimen, summan ja viitteen voi kopioida napilla. Summa kopioituu muodossa `15,00`.
- **Merkitse yhteydenotto** avaa rivin tai valittujen lomakkeen: päivä (oletuksena tänään, ei tulevaisuudessa) ja tapa **Muistutus**, **Perintä** tai **Muu** (esimerkiksi puhelu). Kaikki valitut saavat saman yhteydenoton yhdellä tallennuksella. Väärän yhteydenoton voi poistaa historiasta.
- **Viestin kopiointi ei merkitse yhteydenottoa**, koska sovellus ei tiedä, lähetettiinkö viesti.
- **Kopioi viesti** käyttää asetusten nykyisiä pohjia henkilön nimellä ja tapauksen summalla. Oletuksena on Muistutus, kunnes tapaukselle on merkitty muistutus tai perintä, ja sen jälkeen Perintä, koska perintäpohja väittää, että henkilöä on muistutettu. `{linkki}` on mukana vain, kun tapahtumalla on yksi hinta ja summa on sama kuin se. Muuten linkki pyytäisi väärän summan.
- **Kopioi sähköpostit (BCC)** toimii kuten Maksuvalvonnassa ja kertoo, keneltä sähköposti puuttuu.
- **Muokkaa** muuttaa summaa ja huomautusta. Kun osa on maksettu, summaa pienennetään ja tapaus jää auki. Summan pitää olla yli 0: `Anna summa, joka on yli 0 €. Jos kaikki on maksettu, valitse Merkitse maksetuksi.`
- Mitään ei poisteta määräajan perusteella.
- **Tyhjä sivu:** `Ei avoimia perintätapauksia. Siirrä maksamaton ilmoittautunut perintään Maksuvalvonnan tuloksista.`
- Valinnat unohtuvat, kun sivulta poistutaan.

### Tapauksen sulkeminen

- **Merkitse maksetuksi** kysyy: `Merkitäänkö maksetuksi: <nimi>, <tapahtuma>, 15,00 €? Tapauksen tiedot poistetaan, eikä niitä saa takaisin.`
- **Luovu saatavasta** kysyy vastaavasti: `Luovutaanko saatavasta: …?`
- Molemmat poistavat tapauksen, yhteydenotot ja huomautuksen samassa transaktiossa. Kumoa-toimintoa ei ole, ja ilmoituksessa ei ole nimeä.
- **Valinta `Merkitse myös selvitetyksi Maksuvalvonnassa`** (rahastonhoitaja 23.12.2026) on vahvistuksessa, kun tapahtuma on tarkistamatta ja sen ilmoittautumistiedosto on auki Maksuvalvonnassa. Ilman merkintää käteisellä maksanut tai luovutettu palaisi Maksamatta-listaan, ja **Siirrä kaikki perintään** veisi hänet takaisin perintään.
  - Oletuksena päällä, kun saatavasta luovutaan. Pois päältä, kun tapaus merkitään maksetuksi, koska MobilePay- tai OP-maksu löytyy yleensä seuraavassa tarkistuksessa.
  - Tallentaa samassa transaktiossa nykyisen `resolveRegistrant`-päätöksen. Päätös tehdään sille avoimen tiedoston ilmoittautuneelle, johon tapaus on yhdistetty ([Tietomalli](#1-tietomalli)). Jos tapausta ei ole yhdistetty kehenkään tai tiedosto ei ole auki, sen sarakkeet puuttuvat tai hinnat ovat vahvistamatta, valintaa ei näytetä: tapauksen `registrant_id` voi kuulua nyt toiselle ihmiselle (rahastonhoitaja 23.12.2026, katselmoinnin jälkeen). Silloin henkilö merkitään selvitetyksi Maksuvalvonnassa käsin. Huomautus on aina `Maksettu (Perintä)` tai `Luovuttu saatavasta`, ei tapauksen oma huomautus.
  - Päätös noudattaa Maksuvalvonnan sääntöjä: se näkyy Selvitetyt-listassa, sen voi kumota, ja se poistetaan, kun tapahtuma merkitään tarkistetuksi. Siihen asti tietokannassa on henkilön tunniste, joka on yleensä sähköposti, joskus Formsin vastausnumero tai nimi. Valinnan alla lukee tästä.
  - `askConfirm` näyttää nyt vain kysymyksen, OK:n ja Peruutan. Se saa vapaaehtoisen valintaruudun, ja nykyiset kysymykset toimivat ennallaan.
  - Jos ilmoittautuneella on jo selvitysmerkintä, valintaa ei näytetä ja vanha huomautus säilyy.
  - Jos tiedoston rivit muuttuvat merkinnän jälkeen, merkintä voi siirtyä toiselle ihmiselle, jolla on sama sähköposti. Siksi Selvitetyt-listassa lukee ilmoittautuneen rivillä `Sama sähköposti on usealla – tarkista, että merkintä kuuluu hänelle.`, kun tapahtuman toisella ilmoittautuneella on sama sähköposti. Teksti koskee myös käsin tehtyjä merkintöjä.
- Tapauksen sulkeminen ei poista Maksuvalvonnan aiempia päätöksiä, kuten maksun liitoksia. Ne poistuvat tarkistuksessa kuten nyt.

## 4. Aloitusvalikko

```
KERÄÄ MAKSUJA
  Vakioviitteet        Maksulinkit
SEURAA MAKSUJA
  Maksuvalvonta        Perintä  (3 avointa)
TEE KIRJANPITO
  Kirjanpito

  Käyttöohje
```

- Rahastonhoitaja pyysi ryhmät, ja otsikot ja Perinnän paikka Maksuvalvonnan vieressä on hyväksytty 23.12.2026.
- Ryhmien otsikot ovat oikeita otsikoita (`h2`), joten ruudunlukija löytää ne. Korttien ulkoasu ei muutu.
- Perintä-kortissa on avointen tapausten määrä. Kun niitä ei ole, määrää ei näytetä. Nimiä tai summia valikossa ei ole.
- Kortin kuvaus: `Muista, keneltä odotat maksua ja milloin otit yhteyttä.`

## 5. Muut muutokset

- **Tapahtuman poisto** Vakioviitteissä poistaa myös sen perintätapaukset. Vahvistus kertoo niiden määrän muiden määrien tapaan.
- **Vie tiedot:** tiedostoon ei tule mitään Perinnästä. Jos tapauksia on auki, painikkeen vieressä lukee `N avointa perintätapausta ei siirry tiedoston mukana. Selvitä ne ennen kuin rahastonhoitaja vaihtuu.` Tuo tiedot ei muuta tapauksia.

## Tunnetut seuraukset

- Jos tapauksen sulkee ilman selvitysmerkintää ja maksu ei näy tiedostoissa, henkilö on seuraavassa tarkistuksessa taas Maksamatta-listassa, eikä sovellus muista aiempaa tapausta. Käyttöohje kertoo, milloin merkintä kannattaa valita.
- Jos tarkistetun tapahtuman maksu tulee, kun saman vakioviitteen seuraava tapahtuma on jo alkanut, se näkyy seuraavan tapahtuman tarkistuksessa ilman ilmoittautumista. Se merkitään selvitetyksi kuten nytkin.
- Tietokannassa on nyt nimiä myös tarkistetuista tapahtumista, kunnes tapaukset suljetaan. Aiemmin otettuun varmuuskopioon ne jäävät senkin jälkeen.

## 6. Testit ja dokumentit

- **Domain:** siirto yksittäin ja kaikki kerralla, jo perinnässä olevat, muuttunut tunniste ja sama sähköposti usealla, muuttunut summa, puuttuva summa, vajaa maksu, vaihe, järjestys ja sama henkilö, yhteydenotto usealle, summan muutos, molemmat sulkemiset selvitysmerkinnän kanssa ja ilman, tapahtuman poisto, viestin oletuspohja ja linkin ehto.
- **Tietokanta** (`node:sqlite`): päivitys versiosta 1 versioon 2 olemassa olevilla tiedoilla, luku ja kirjoitus, kaksi kertaa ajettu tallennus, tapahtuman poisto. Suljetun tapauksen tietoja ei ole Perinnän tauluissa, eikä Maksuvalvonnan päätöksiin tule mitään ilman selvitysvalintaa.
- **Elinkaari:** tapaukset säilyvät, kun tapahtuma tarkistetaan, suljetaan tarkistamatta ja avataan uudelleen.
- **Vie tiedot:** tiedostossa ei ole tapausten nimiä, sähköposteja eikä huomautuksia.
- **Reitti:** `#/perinta` avaa Perinnän, ja nykyinen testi, jossa se avaa valikon, muutetaan. Maksuvalvonnan tiedostot säilyvät Perinnässä käydessä ja unohtuvat muilla sivuilla.
- **Käyttöohje:** uusi osio Perintä, Maksuvalvonnan vaiheet 7 ja 8, Tietosuoja (mitä tallennetaan, kuinka kauan, varmuuskopio), tietojen vienti, uudet viestit ja kuvat valikosta ja Perinnästä. Tietosuojan lause, jonka mukaan muita henkilötietoja kuin päätökset ei tallenneta, korjataan.
- **Wiki:** Architecture, Payment-Tracking, Settings, Testing ja Glossary (perintätapaus, yhteydenotto).
- **Hyväksymistesti:** rahastonhoitaja siirtää omassa sovelluksessaan yhden maksamattoman, merkitsee yhteydenoton, sulkee ja avaa sovelluksen ja merkitsee tapauksen maksetuksi.

## Rakentajan päätökset

Näitä rahastonhoitaja ei ole erikseen päättänyt:

- Vahvistus siirrossa, kun tiliote tai raportti puuttuu tai ehdotuksia on kuittaamatta.
- Merkitse tarkistetuksi kertoo niistä maksamattomista, jotka eivät ole perinnässä.
- Yhteenvedon rivi maksaneista, joilla on avoin tapaus.
- Muuttunut summa näytetään Maksuvalvonnassa ja päivitetään napilla.
- Tapauksen ilmoittautunut haetaan tunnisteen jälkeen sähköpostilla ja nimellä, ja epäselvä tapaus vain kerrotaan. Nimi lisättiin rakentamisen aikana, kun katselmointi näytti, että tunniste voi siirtyä toiselle ihmiselle.
- Linkki Perinnästä takaisin Maksuvalvontaan.
- Selvitysvalinnan oletukset ja vakiohuomautukset.
- Viestin oletuspohja yhteydenottojen mukaan ja linkin jättäminen pois, kun summa ei ole tapahtuman hinta.
- Sama henkilö tunnistetaan vain sähköpostista. Sähköpostittomien tapauksia ei yhdistetä nimen perusteella, koska kahdella ihmisellä voi olla sama nimi.
- Nimeä ja sähköpostia ei voi muokata Perinnässä. Puuttuvan yhteystiedon voi kirjoittaa huomautukseen.
- Julkaistaan versiona 2.1.0.

## Rakentajalle jätetty

Moduulijako ja nimet koodissa, tarkat SQL-tyypit, rivin asettelu 400 px:n leveydellä nykyisillä tyyleillä, lomakkeiden ulkoasu, yhden kortin ryhmän leveys valikossa ja uusien viestien tarkka sanamuoto.
