# Käännökset: suomi ja englanti

Päivitetty 23.12.2026. Tila: hyväksytty 23.12.2026.

Tehdään [Perinnän](2026-12-23-perinta-design.md) (2.1.0) jälkeen. Tämä korvaa aiempien specien maininnan ruotsista ja tekstistä "Not available yet": ruotsi jää pois, ja englanninkielinen käyttöohje valmistuu samaan julkaisuun.

## Tarkoitus

Rahastonhoitaja voi olla suomen- tai englanninkielinen, ja hän voi käyttää myös OP:ta ja MobilePayta englanniksi (rahastonhoitaja 23.12.2026). Tehtävä vaihtaa tekijää lähes joka vuosi, ja sovelluksen pitää olla käytettävissä ilman, että kukaan selittää sitä. Siksi koko työ pitää voida tehdä englanniksi, ei vain maksulinkkejä.

## Tavoitteet

- Jokainen työkalu, viesti ja asetus on suomeksi ja englanniksi.
- Käyttöohje on kokonaan molemmilla kielillä, ja se selittää viestit samoin sanoin kuin sovellus ne näyttää.
- Puuttuva käännös huomataan ennen julkaisua, ei käytössä.
- Suomenkieliselle käyttäjälle päivitys ei muuta mitään muuta kuin sen, että yläpalkissa on kielivalinta.

## Ei tavoitteena

- Ruotsi. Rakenne sallii kolmannen kielen myöhemmin.
- Englanninkielisten tiedostojen automaattinen tunnistus tai nappi, joka täyttää niiden sarakkeiden nimet (ks. [Toteutustapa](#toteutustapa)).
- Maksajille menevien viestien muuttaminen. Oletuspohjat ovat jo suomeksi ja englanniksi.
- Wikin kääntäminen: se on jo englanniksi.
- Kirjanpidon laskennan, täsmäytyksen tai ladattavien tiedostojen (puhdistettu tiliote, liitteet) muuttaminen.
- Lyhytnumeron sarakkeen oletusnimen vaihtaminen 12.1.2027. Se on oma muutoksensa (wiki: When-Formats-Change).
- Koodin, reittien tai tallennettujen kenttien nimien vaihtaminen.

## Epäonnistumista, vaikka koodi toimisi

- Kirjanpidon lataus estyy tai summa muuttuu kielen takia.
- Kielen vaihto hävittää pudotetut tiedostot, keskeneräisen lomakkeen tai tallentamattoman muutoksen kysymättä.
- Nykyisen käyttäjän sovellus vaihtuu päivityksessä englanniksi.
- Englanninkielisessä näkymässä on suomenkielinen viesti, tai käyttöohje selittää viestin eri sanoin kuin sovellus.
- Maksaja saa eri viestin sen mukaan, millä kielellä rahastonhoitaja käyttää sovellusta.

## Rajoitteet

Repon käytännöt ovat voimassa: domain on puhdasta, summat ovat sentteinä, testiaineisto on keksittyä, ja käyttöohje ja wiki päivitetään samassa pull requestissa. `src/domain/bookkeeping/`-kansiossa tekstit siirretään, mutta laskentaa ei muuteta.

## Työn koko

Arvio on laskettu koodista automaattisesti, joten luvut ovat suuntaa antavia.

| Mitä | Määrä |
|---|---|
| Eri tekstejä koodissa | noin 640, joista osassa on vaihtuvia arvoja |
| Tekstejä `index.html`-tiedostossa | noin 200 |
| Käyttöohje | noin 19 000 sanaa, 108 otsikkoa ja 12 kuvaa |
| Viestejä, jotka testi vaatii käyttöohjeeseen | 229 |

## Toteutustapa

Rahastonhoitajan valinnat 23.12.2026.

**Mihin tekstit tulevat**

- **A. Valittu: kaksi tekstitiedostoa omassa koodissa**, yksi suomelle ja yksi englannille. Koodi viittaa tekstiin nimellä. Vaihtuvia arvoja sisältävä teksti on funktio, joten kumpikin kieli muodostaa lauseensa ja monikkonsa itse. Tyyppitarkistus kaatuu, jos teksti puuttuu tai käyttää eri arvoja. Haittana kaikki tekstit pitää siirtää, joten muutos koskee lähes jokaista näkymää.
- B. Suomenkielinen teksti avaimena ja erillinen lista käännöksistä. Vähiten muutoksia koodiin, mutta suomen korjaaminen rikkoo käännöksen, ja yhdellä sanalla voi olla vain yksi käännös ("Perintä" on sekä työkalu että yhteydenoton tapa).
- C. Valmis kirjasto, esimerkiksi i18next. Toimii kuten A, mutta tuo riippuvuuden eikä anna kahdelle kielelle juuri lisää.

**Englanninkielisten tiedostojen sarakkeet**

- **Valittu: nimet kirjoitetaan käsin** nykyisiin asetuksiin, ja käyttöohje luettelee tunnetut nimet.
- Hylätty: nappi, joka täyttää nimet, ja molempien kielten automaattinen tunnistus.

**Työkalujen nimet englanniksi**

- **Valittu: englanninkieliset nimet** (ks. [Nimet](#2-nimet-ja-sanasto)). Hylätty: suomenkieliset nimet myös englanninkielisessä versiossa.

**Käyttöohje**

- **Valittu: koko ohje samaan julkaisuun.** Hylätty: ohje myöhemmin.

**Kielen vaihtaminen**

- **Valittu: sivu avataan uudelleen valitulla kielellä.** Hylätty: jokaisen avoimen näkymän päivittäminen paikallaan, koska se on paljon työtä toiminnolle, jota käytetään noin kerran.

## 1. Kielen valinta

```
Kirstunvartija / Esimerkkiyhdistys ry   [FI|EN]  [teema]  Käyttöohje  Asetukset
```

- Valinta on yläpalkissa teeman vieressä. Se näkyy myös ensimmäisessä käynnistyksessä ja silloin, kun tietokantaa ei voida avata.
- Valinta on tietokonekohtainen. Se tallennetaan `localStorage`en avaimella `mph-lang` kuten teema, koska sitä tarvitaan ennen tietokannan avaamista. Se ei ole tietokannassa eikä Vie tiedot -tiedostossa.
- **Kun valintaa ei ole tallennettu**, kieli päätellään kerran ja tallennetaan heti:
  1. jos `localStorage`ssa on jokin sovelluksen vanha avain (`mph-…`), suomi, koska sovellusta on jo käytetty tällä koneella;
  2. muuten suomi, jos järjestelmän kieli on suomi;
  3. muuten englanti.

  Päätelty kieli pitää tallentaa ennen tietokannan avaamista. Muuten ensimmäinen käynnistys kirjoittaisi vanhan avaimen, ja seuraava käynnistys vaihtaisi englannin suomeksi.
- Tuntematon tallennettu arvo käsitellään kuin valintaa ei olisi. Jos `localStorage` ei ole käytettävissä, käytetään järjestelmän kieltä.
- `<html lang>` on valittu kieli, joten ruudunlukija ääntää oikein.

### Vaihtaminen

1. Jos vaihto hävittäisi jotain, sovellus kysyy ensin `askConfirm`illa. Kysytään, kun Kirjanpidossa tai Maksuvalvonnassa on tiedostoja tai kun jossain lomakkeessa on tallentamatta jotain, minkä rahastonhoitaja on kirjoittanut tai valinnut. Tyhjästä lomakkeesta ei kysytä.
2. Sovellus odottaa, että kesken olevat tallennukset ovat valmiit. Jos tallennus on epäonnistunut, kieltä ei vaihdeta: `Kieltä ei voi vaihtaa, ennen kuin muutokset on tallennettu.`
3. Kieli tallennetaan ja sivu ladataan uudelleen. Sama näkymä aukeaa. Käyttöohjeesta siirrytään ohjeen alkuun, koska otsikoiden osoitteet ovat eri kielillä erilaiset.

Kun kysymykseen vastataan Peruuta, valitsin palaa nykyiseen kieleen. Kysymys on nykyisellä kielellä. Tietokannan uudelleen avaaminen sivun latauksen jälkeen toimii jo (`reopen`).

## 2. Nimet ja sanasto

Sovelluksen nimi on molemmilla kielillä **Kirstunvartija**. Rahastonhoitaja on hyväksynyt työkalujen nimet:

| Suomeksi | Englanniksi |
|---|---|
| Vakioviitteet | Standard references |
| Maksulinkit | Payment links |
| Maksuvalvonta | Payment tracking |
| Perintä | Collection |
| Kirjanpito | Bookkeeping |

Muu sanasto on sama kaikkialla englanninkielisessä sovelluksessa ja ohjeessa. Se perustuu wikin Glossary-sivuun:

| Suomeksi | Englanniksi |
|---|---|
| rahastonhoitaja | treasurer |
| vakioviite, viite | standard reference, reference |
| tapahtuma, ilmoittautunut | event, registrant |
| myyntipaikka, lyhytnumero | sales point, short number |
| tiliote, puhdistettu tiliote | bank statement, cleaned statement |
| tilitys, tilitysviite | settlement, settlement reference |
| tosite, tositerivit | voucher, voucher lines |
| siirtosaamiset | accrued receivables |
| saldon korotus | balance top-up |
| hyvitys, palkkiot | refund, fees |
| tarkistettu, Sulje tarkistamatta | checked, Close without checking |
| mäppäys | column mapping |
| perintätapaus, yhteydenotto | collection case, contact |
| Muistutus, Perintä, Muu (yhteydenoton tavat) | Reminder, Collection, Other |
| Merkitse maksetuksi, Luovu saatavasta | Mark as paid, Waive |

- Englannin kirjoitusasu on brittiläinen, lauseet ovat lyhyitä ja viesti kertoo, mitä tehdään seuraavaksi, kuten suomeksi.
- Reitit (`#/linkit` ja muut) pysyvät suomenkielisinä molemmissa kielissä.

## 3. Tekstit

- Kaikki käyttäjälle näkyvät tekstit siirretään tekstitiedostoihin: näkymät, viestit, vahvistukset, kenttien virheet, ruudunlukijan tekstit, vihjeet, esimerkit (`esim. …`), tallennusikkunan tiedostotyypit ja kopioitavan listan otsikot.
- **Suomenkieliset tekstit eivät muutu** muuten kuin tässä mainituissa kohdissa. Nykyiset testit, joissa on suomenkielinen odotus, menevät läpi samoilla odotuksilla, ja testien oletuskieli on suomi.
- **`index.html`** ei enää sisällä tekstejä. Elementissä on tekstin nimi, ja sovellus täyttää tekstit ennen ensimmäistä näkymää. Näin molemmat kielet tulevat samasta paikasta.
- Kieli on valittu ennen kuin mitään tekstiä luetaan. Moduulitason vakiot, joissa on nyt tekstiä (esimerkiksi `TOOL_NAMES`, `TITLES`, `PLACEHOLDER_CHIPS` ja `TYPE_LABELS`), eivät saa jäädä väärälle kielelle siksi, että ne luettiin liian aikaisin.
- Domain-funktiot palauttavat edelleen valmiita tekstejä. Ne lukevat ne valitun kielen tekstitiedostosta, eivät `localStorage`sta eivätkä DOMista.
- **Tekstiä ei käytetä päättelyyn.** Nyt Kirjanpito tunnistaa pankkirivit selitteistä `Pankki` ja `Netto (siirtosaamisia vastaan)` ([`index.ts`](https://github.com/jerealeksanteri/kirstunvartija/blob/main/src/domain/bookkeeping/index.ts), `BANK_LABELS`). Käännettynä summa ei täsmäisi, ja lataus estyisi. Tositeriville tulee oma tieto siitä, että se on pankkirivi. Laskenta ja tulos pysyvät samoina.
- **Tositerivien selitteet ja tulostettu sivu** ovat valitulla kielellä, esimerkiksi `Bank` ja `Sales, reference 1834`. Rivi, jonka selite on raportin oma rivityyppi (kuten hyvitys), näyttää sen niin kuin se on tiedostossa. Rahastonhoitaja kirjoittaa rivit Kitsaaseen itse, joten englanninkielinen ohje neuvoo käyttämään selitteissä yhdistyksen kirjanpidon kieltä.
- Tekniset virheet, jotka näkyvät kohdassa `Syy:`, ovat jo englanniksi ja jäävät niin.

### Mikä on samaa molemmilla kielillä

- **Summat ja päivät:** `1 234,50 €` ja `31.12.2026`, koska Kitsas ja pankki käyttävät niitä. Myös aakkosjärjestys on suomalainen.
- **Maksuohjeen, muistutuksen ja perinnän pohjat.** Oletuspohjat ovat samat, ja muokatut säilyvät.
- **Pohjien kentät** (`{tapahtuma}`, `{summa}`, `{painike: …}`), koska tallennetut pohjat käyttävät niitä. Kenttien painikkeet käännetään, ja englanninkielinen ohje selittää jokaisen kentän.
- **Tiedostojen sarakkeiden ja rivityyppien oletusnimet**, viiterakenteen ryhmien nimet (`myyntipaikka`, `paiva`) ja maksajien nimet.
- **Tallennettavien tiedostojen nimet**, koska `.gitignore` estää ne nimellä, ja siirtotiedoston kentät.
- **Tallennetut tiedot:** nimet, huomautukset ja viitteet. Sovelluksen itse kirjoittama huomautus (`Maksettu (Perintä)`, `Luovuttu saatavasta`) tallentuu sillä kielellä, joka on silloin valittuna, eikä muutu myöhemmin.
- Asennuspaketin kuvaus ja ikkunan otsikko.

## 4. Englanninkieliset tiedostot

Tiedostojen lukeminen ei muutu. Kun rahastonhoitaja käyttää OP:ta tai MobilePayta englanniksi, hän kirjoittaa sarakkeiden ja rivityyppien nimet asetuksiin (Kirjanpito ja Maksuvalvonta). Asetuksissa on yksi kieli kerrallaan, joten molemmankielisiä raportteja ei voi käyttää samalla kertaa.

Molemmankieliset käyttöohjeet saavat osion **Englanninkieliset tiedostot** (*Files in English*), koska myös suomenkielinen rahastonhoitaja voi käyttää MobilePayta englanniksi. Osiossa on taulukko nimistä, joita [Vipps MobilePayn ohje](https://developer.vippsmobilepay.com/docs/knowledge-base/settlements/) käyttää:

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

- Osio kertoo, että nimet ovat MobilePayn ohjeesta eikä niitä ole tarkistettu oikeasta raportista, ja neuvoo vertaamaan niitä tiedoston ensimmäiseen riviin. Uusi englanninkielinen nimi `MSN/Vipps number` on päätelty ohjeesta, jossa se on markkinan mukaan vaihtuva vaihtoehto.
- Latausvalinta *Henkilökohtaiset tiedot* on englanniksi *Personal information*. Englanninkieliset viestit käyttävät englanninkielistä nimeä ja suomenkielistä suluissa.
- **OP:n englanninkielisiä nimiä ei tunneta**, eikä ole varmistettu, muuttuuko OP:n tiedosto kielen mukana. Ohje neuvoo katsomaan nimet tiedoston ensimmäiseltä riviltä ja muistuttaa, että myös kenttä *Tiliotteen selitys* (`VIITESIIRTO`) voi olla eri.
- Viesti `Raportista puuttuu Viesti-sarake …` käyttää asetuksissa olevaa sarakkeen nimeä. Oletusasetuksilla suomenkielinen teksti on sama kuin nyt.

## 5. Käyttöohje

- Englanninkielinen ohje on `docs/user-guide.md`, ja sen kuvat ovat kansiossa `public/ohje/en/`. Suomenkielinen ohje ja kuvat jäävät paikoilleen.
- Ohjeissa on samat osiot samassa järjestyksessä. Englanninkielisen ohjeen viestit ovat täsmälleen sovelluksen englanninkieliset tekstit. Kunkin työkalun osion alussa kerrotaan kerran työkalun suomenkielinen nimi, jotta erikieliset rahastonhoitajat ymmärtävät toisiaan.
- Sovellus näyttää valitun kielen ohjeen. Näkymien **Ohje**-linkit ja käynnistysvirheen linkki verkossa olevaan ohjeeseen vievät saman kielen ohjeen oikeaan kohtaan.
- Molempien ohjeiden alussa on linkki toiseen kieleen GitHubissa, ja Asetukset-osio kertoo kielen valinnasta.
- Englanninkielinen ohje olettaa, että MobilePayta käytetään englanniksi: se käyttää taulukon englanninkielisiä nimiä ja kertoo suomenkielisen suluissa, esimerkiksi `Message` (`Viesti`). Ensimmäisen käynnistyksen osio neuvoo kirjoittamaan nimet asetuksiin, jos raportit ovat englanniksi. OP:n sarakkeet ovat ohjeessa suomeksi ja niiden merkitys englanniksi.
- OP:n, MobilePayn, Kitsaan ja Formsin painikkeiden nimet kirjoitetaan englanniksi vain, kun nimi on tiedossa luotettavasta lähteestä. Muuten ohjeessa on suomenkielinen nimi ja sen merkitys.
- Kuvat otetaan englanninkielisestä sovelluksesta. `help-fixtures` tuottaa sitä varten myös englanninkielisen aineiston: samat summat ja päivät, englanninkieliset tapahtumien ja myyntipaikkojen nimet ja Formsin otsikot, MobilePayn raportti taulukon englanninkielisin nimin ja asetukset, joissa nämä nimet ovat. OP:n tiliote on suomenkielinen. Suomenkielinen aineisto ei muutu.

## 6. Testit

- **Tyypit:** puuttuva tai ylimääräinen teksti tai eri arvot kaatavat `npm run typecheck`in.
- **Tyhjät tekstit:** yksikään teksti ei ole tyhjä kummallakaan kielellä.
- **`index.html`:** jokaiselle siinä nimetylle tekstille on teksti, eikä sivulla ole tekstiä ilman nimeä. Poikkeuksia ovat sovelluksen nimi ja kielivalitsimen `FI` ja `EN`.
- **Suomea koodissa:** testi etsii ä- ja ö-kirjaimia tekstivakioista tekstitiedostojen ulkopuolella. Sallitut kohdat luetellaan testissä: tiedostojen nimet asetuksissa, viestipohjat ja sarake-ehdotusten sanat. Testi ei löydä sanoja, joissa ei ole ä:tä eikä ö:tä, joten jokainen näkymä käydään lisäksi läpi englanniksi ennen julkaisua.
- **Käyttöohjeet:** `MESSAGES`-listan jokaisella viestillä on pätkä molemmilla kielillä, ja kumpikin löytyy oman kielensä ohjeesta. Linkkien, kuvien, IBANien ja myyntipaikkojen tarkistukset koskevat molempia ohjeita. Ohjeissa on yhtä monta otsikkoa samassa järjestyksessä samoilla tasoilla.
- **Kirjanpito:** sama aineisto ajetaan molemmilla kielillä. Summat, esteiden tila, puhdistettu tiliote ja liitteet ovat tavulleen samat.
- **Maksuvalvonta ja Perintä:** kohdistukset, tilat ja summat sekä maksajien viestit ovat samat molemmilla kielillä.
- **Englanninkielinen raportti:** keksitty raportti luetaan, kun asetuksissa on taulukon nimet.
- **Kielen valinta:** jokainen päättelyn kohta, tuntematon arvo, puuttuva `localStorage` ja se, että toinen käynnistys ei vaihda kieltä. Vaihtaminen: kysymys tiedostoista ja lomakkeesta, peruutus, keskeneräinen ja epäonnistunut tallennus.
- **Siirtotiedosto:** kieli ei ole siinä.

## 7. Muut dokumentit ja julkaisu

- **Wiki:** Development (uusi viesti lisätään molempiin tekstitiedostoihin ja molempiin ohjeisiin), Architecture, Settings, Testing ja Glossary (työkalujen englanninkieliset nimet).
- **README:** molemmat kielet, linkki englanninkieliseen ohjeeseen ja työkalujen englanninkieliset nimet.
- **Pull request -pohja:** muistutus molemmista ohjeista.
- **Julkaisun kuvaus:** suomenkielisen tekstin jälkeen lyhyt englanninkielinen osio: mitä uutta, mikä tiedosto ladataan ja miten sovelluksen saa auki ensimmäisellä kerralla.
- Julkaistaan versiona 2.2.0, tai seuraavana vapaana numerona, jos jokin muu julkaistaan ensin. Tietokannan rakenne ei muutu.

**Tarkistus ennen julkaisua (rahastonhoitaja):**

1. Lukee englanninkielisen ohjeen, noin 19 000 sanaa.
2. Vaihtaa kielen omassa sovelluksessaan ja käy jokaisen työkalun läpi.
3. Jos mahdollista, lataa yhden MobilePayn raportin englanniksi, kirjoittaa nimet asetuksiin ja kertoo, täsmäsivätkö ne taulukkoon. Tiedostoa ei anneta kehitykseen.

## Tunnetut seuraukset

- Jokainen uusi teksti kirjoitetaan jatkossa kahdesti, ja molemmat ohjeet päivitetään.
- Kun seuraaja tuo edeltäjän tiedot, mukana tulevat edeltäjän tiedostojen sarakkeiden nimet. Jos seuraaja käyttää MobilePayta toisella kielellä, hänen pitää vaihtaa ne. Ohje kertoo tästä tietojen tuonnin kohdalla.
- Kielen vaihto unohtaa pudotetut tiedostot. Sovellus kysyy siitä ensin.
- Järjestelmän omat ikkunat ja päivämääräkenttä noudattavat järjestelmän kieltä.

## Rakentajan päätökset

Rahastonhoitaja on hyväksynyt luonnoksen kielivalitsimen paikasta, oletuskielestä, summien ja päivien muodosta ja maksajien viesteistä. Näitä hän ei ole erikseen päättänyt:

- Päätelty kieli tallennetaan heti ensimmäisessä käynnistyksessä.
- Kieltä ei vaihdeta, kun tallennus on epäonnistunut.
- Muu englanninkielinen sanasto kuin työkalujen nimet, ja brittiläinen kirjoitusasu.
- `src/domain/bookkeeping/report.ts` jättää asiakkaan nimen ja puhelinnumeron pois vertailuavaimesta suomenkielisten sarakkeiden nimien perusteella. Listaan lisätään `Customer name` ja `Customer phone number`, jotta englanninkielinen raportti käsitellään samoin. Laskenta ei muutu.
- Tapahtumamyynnin myyntipaikan oletus etsii nimestä nyt sanaa "tapahtum". Se etsii myös sanaa "event". Tallennettu valinta ei muutu.
- Taulukko englanninkielisistä nimistä on myös suomenkielisessä ohjeessa.
- Englanninkielinen ohje ja sen kuvat käyttävät MobilePayn englanninkielisiä nimiä ja OP:n suomenkielisiä.
- Tositerivien selitteet ja tuloste ovat valitulla kielellä.
- Lyhyt englanninkielinen osio julkaisun kuvauksessa.

## Rakentajalle jätetty

Tekstitiedostojen sijainti, jako osiin ja nimet, tapa merkitä tekstin nimi `index.html`-tiedostoon, tallentamattoman lomakkeen tunnistus, kielivalitsimen ulkoasu nykyisillä tyyleillä myös 400 px:n leveydellä, `MESSAGES`-listan muoto, työn jako pull requesteihin ja englanninkielisten tekstien tarkka sanamuoto.
