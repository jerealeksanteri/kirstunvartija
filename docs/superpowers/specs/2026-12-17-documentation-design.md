# Dokumentaatio: käyttöohje ja tekninen wiki

Päivitetty 17.12.2026. Tila: hyväksytty.

## Tarkoitus

Seuraava rahastonhoitaja osaa käyttää MobilePay Helperiä, ja seuraava kehittäjä osaa ylläpitää sitä ilman, että kukaan selittää mitään. Dokumentaatiota on kahdenlaista:

1. **Käyttöohje sovelluksen sisällä.**
   - Kieli: suomi.
   - Lukija: rahastonhoitaja, joka ei ole ohjelmoija ja käyttää sovellusta kerran kuussa.
   - Toimii ilman verkkoyhteyttä.
2. **Tekninen dokumentaatio GitHubin wikissä** (https://github.com/jerealeksanteri/mobilepay-helper/wiki).
   - Kieli: englanti.
   - Lukija: kehittäjä, joka ottaa sovelluksen ylläpitoon.
   - Lähde on repossa, ja CI julkaisee sen wikiin.

## Tavoitteet

- Rahastonhoitaja selviää kuukauden kirjanpidosta ohjeen avulla alusta loppuun. Jokaisen estoviestin kohdalla hän tietää, mitä tehdä.
- Kehittäjä ymmärtää laskennan säännöt, tiedostomuodot ja sen lupauksen, jota sovellus pitää. Hän osaa toimia, kun MobilePayn tai OP:n tiedostomuoto muuttuu.
- Dokumentaatio pysyy ajan tasalla. Se päivitetään samassa PR:ssä kuin toiminnallisuus, ja testi varmistaa, että käyttöohje kattaa sovelluksen viestit.

## Ei tavoitteena

- Ei käännöksiä. Käyttöohje on vain suomeksi ja wiki vain englanniksi.
- Ei verkosta ladattavaa ohjetta eikä hakutoimintoa.
- Ei videoita.

## Epäonnistumista, vaikka kaikki toimisi

- Ohjeessa tai wikissä on yhdistyksen oikeita tietoja (repo on julkinen): myyntipaikkojen numeroita, nimiä, IBANeja, summia tai kuvakaappauksia oikeasta aineistosta.
- Ohje kertoo vanhentunutta tietoa, koska sitä ei päivitetty muutoksen yhteydessä.
- Wikin linkit tai kuvat toimivat repossa mutta eivät wikissä, tai päinvastoin.

## Toteutustapa

### Ohjeen näyttäminen

Harkitut vaihtoehdot:

- **A. Valittu: sovelluksen oma näkymä `#/ohje`** (käyttäjä hyväksynyt).
  - Sama koodi kaikilla alustoilla ja selainversiossa.
  - Toimii ilman verkkoa.
  - Ei tarvitse tiedostopolkuja eikä laajempia avausoikeuksia.
  - Käyttäjä palaa samaan kohtaan.
- B. Ohjeen avaaminen järjestelmän selaimessa. Hylätty, koska:
  - ohjetiedosto pitäisi paketoida resursseihin, joiden polku vaihtelee käyttöjärjestelmittäin
  - avausoikeudet pitäisi laajentaa tiedostopolkuihin
  - Linuxin oletusselaimen tapa avata tiedostopolkuja vaihtelee jakeluittain.

### Ohjeen lähde

- Käyttöohje kirjoitetaan Markdownina tiedostoon `docs/kayttoohje.md`. Sen voi lukea myös GitHubissa.
- Sovellus ottaa tiedoston sisällön mukaan käännöksessä (Viten `?raw`-tuonti) ja muuntaa sen HTML:ksi `marked`-kirjastolla, jonka versio lukitaan tarkasti (käyttäjä hyväksynyt).
- Muunnos tehdään paikallisesti, joten verkkoa ei tarvita.

### Wikin julkaisu

- Wikin lähde on kansiossa `docs/wiki/`.
- Workflow `.github/workflows/wiki.yml` julkaisee sen wikiin:
  - kun mainiin yhdistetään muutos, joka koskee kansiota `docs/wiki/`
  - kun workflow käynnistetään käsin.
- Julkaisuvaiheessa ei käytetä ulkopuolisia actioneita.

## Käyttöohje

### Näkymä ja pääsy

- **Reitit:** `#/ohje` näyttää koko ohjeen. `#/ohje/<otsikon tunniste>` vierittää kyseiseen osioon.
- **Linkit ohjeeseen:**
  - Yläpalkissa on kaikissa näkymissä linkki **Käyttöohje** teemavalinnan ja Asetusten vieressä. Kapealla näytöllä näkyy pelkkä ikoni, jolla on `aria-label`.
  - Aloitusvalikossa on kolmas kortti **Käyttöohje**, jossa on yhden lauseen kuvaus.
  - Link Generatorin ja Bookkeeper's Helperin sivujen otsikkoalueella on linkki "Ohje", joka vie suoraan kyseisen työkalun osioon.
- **Ohjeen alku:**
  - Versio näkyy alussa, esimerkiksi "MobilePay Helper, versio 1.0.0". Versio luetaan `package.json`ista käännöksen aikana.
  - Alussa on sisällysluettelo, joka muodostetaan otsikoista.
- **Tulostus:** ohjeen voi tulostaa tai tallentaa PDF:ksi. Tulostustyyli piilottaa yläpalkin ja navigointilinkit.
- **Bookkeeper's Helperin tiedot säilyvät ohjeen ajan.**
  - Kun käyttäjä siirtyy Bookkeeper's Helperistä ohjeeseen ja takaisin, pudotetut tiedostot ja tulokset ovat yhä näkyvissä.
  - Siirtyminen mihin tahansa muuhun näkymään tyhjentää ne kuten ennenkin.
  - Pääsuunnitelman kohta "Tila ja yksityisyys" päivitetään vastaamaan tätä.

### Linkit ja kuvat, jotka toimivat sekä GitHubissa että sovelluksessa

- **Sisäiset linkit:**
  - Kirjoitetaan GitHubin tapaan `[teksti](#otsikon-tunniste)`, ja sovellus muuntaa ne muotoon `#/ohje/otsikon-tunniste`.
  - Otsikoiden tunnisteisiin käytetään samaa sääntöä kuin GitHub: pienet kirjaimet, välilyönnit viivoiksi, välimerkit pois, ä ja ö säilyvät.
- **Kuvakaappaukset:**
  - Kuvat ovat kansiossa `public/ohje/`.
  - Markdownissa niihin viitataan polulla `../public/ohje/<nimi>.png`, jolloin ne näkyvät GitHubissa. Sovellus muuntaa polun muotoon `ohje/<nimi>.png`.
- **Ulkoiset linkit** (esim. MobilePayn portaali) avautuvat järjestelmän selaimessa kuten sovelluksen muutkin linkit. Ulkoisten osoitteiden avausoikeus laajennetaan vain niihin osoitteisiin, joita ohje käyttää.

### Sisältö

Kieli on selkeä ja lyhyt. Ohje on yleinen, eikä siinä ole minkään yhdistyksen omia tietoja. Esimerkeissä käytetään keksittyjä myyntipaikkoja ja summia.

Ohjeen kaksi ensimmäistä osiota ovat käyttäjän pyytämät:

A. **Miksi tämä sovellus on olemassa?** Omin sanoin ja lyhyesti:
   - MobilePay tilittää jokaisen myyntipaikan myynnin pankkiin erikseen, tavallisesti päivittäin. Siksi pankin tiliotteella on kuukaudessa kymmeniä MobilePay-rivejä, eikä niistä näe, mitä myyntiä ne sisältävät.
   - Kirjanpidossa MobilePay-myynti kirjataan yleensä kuukausittain myyntipaikoittain MobilePayn raportin perusteella: myynti brutto, palkkiot ja pankkiin tullut netto. Siksi tiliotteen päivittäiset MobilePay-rivit pitää poistaa ennen tuontia, muuten raha kirjautuu kahteen kertaan.
   - Käsin tehtynä tämä tarkoittaa monta vaihetta: rivien poistamista, raporttien aikavälin sovittamista tiliotteeseen, summien laskemista, tapahtumamaksujen jakamista viitteittäin ja täsmäyttämistä. Työ on hidasta, ja siinä tulee helposti virheitä. Kuunvaihde ja vuodenvaihde ovat erityisen hankalia.
   - Kirjanpito-ohjelma ei osaa suodattaa rivejä tuonnissa eikä lukea MobilePayn raporttia kirjauksiksi.
   - Sovellus tekee työn mekaanisen osan:
     - poistaa MobilePay-rivit tiliotteelta
     - laskee tositerivit
     - jakaa myynnin viitteittäin
     - täsmäyttää jokaisen tilityksen
     - erottaa vuodenvaihteen myynnit.
     
     Kirjanpidollisia päätöksiä se ei tee, eikä se tallenna mitään kirjanpito-ohjelmaan.

B. **Käytä omalla harkinnalla.** Osio näytetään selvästi huomautuslaatikossa. Sovelluksessa se on oma tyylitelty laatikko, Markdownissa lainauslohko (`>`), jonka sovellus muuttaa huomautuslaatikoksi. Sisältö:
   - Sovelluksen käyttö on vapaaehtoista, ja kirjanpidon voi tehdä myös käsin. Ohjeessa on lyhyt osio **"Kirjanpito käsin"**, jossa vaiheet ovat lyhyesti: MobilePay-rivien poistaminen tiliotteelta, raportin rajaaminen, summien laskeminen myyntipaikoittain, viitejako, tositteen kirjaaminen ja täsmäyttäminen.
   - Sovelluksen oikeaa toimintaa ei voida taata, koska tiedostomuodot voivat muuttua ja sovelluksessa voi olla virheitä. Ohjelmisto toimitetaan sellaisenaan ilman takuuta, ja ohje linkittää lisenssiin (ks. Avoimet asiat).
   - Vastuu kirjanpidosta on aina kirjanpitäjällä. Tulokset kannattaa tarkistaa omalla osaamisella ennen kirjaamista, erityisesti ensimmäisillä käyttökerroilla ja silloin, kun MobilePayn tai pankin tiedostot ovat muuttuneet. Tarkistustapoja:
     - Käyttötilin saldo kirjanpidossa vastaa pankin saldoa kuun lopussa.
     - Tositteen summat vastaavat MobilePayn raporttia.
     - Tiliotteelta poistettujen rivien määrä ja summa vastaavat sovelluksen yhteenvetoa.
   - Jos tulos näyttää oudolta, sitä ei pidä kirjata. Kyseinen kuukausi tehdään käsin, ja ongelmasta ilmoitetaan repossa. Ohjeessa on linkki Issues-sivulle (https://github.com/jerealeksanteri/mobilepay-helper/issues), ja sen avausoikeus lisätään sovellukseen.

Niiden jälkeen tulevat muut osiot:

1. **Mikä MobilePay Helper on:** kaksi työkalua ja mihin kumpaakin käytetään.
2. **Ensimmäinen käynnistys ja asetukset:**
   - yhdistyksen tiedot, myyntipaikat, ulkoasu ja maksuohjepohja
   - Kirjanpito-osio ja milloin sitä muutetaan
   - asetusten vienti ja tuonti, myös rahastonhoitajan vaihdossa.
3. **Link Generator:**
   - maksulinkin tekeminen, vakioviite ja QR-koodi
   - maksuohje ja sen kopioiminen sähköpostiin
   - linkin tallentaminen ja avaaminen uudelleen.
4. **Bookkeeper's Helper, kuukauden työnkulku:**
   1. OP:n tiliotteen lataaminen CSV-muodossa raakatiedostona, ei Excelin kautta tallennettuna.
   2. MobilePayn raporttien lataaminen:
      - väljä aikaväli, mieluiten vuoden alusta
      - valinta Henkilökohtaiset tiedot
      - joko yksi yhteinen tiedosto tai myyntipaikoittaiset tiedostot.
   3. Tiedostojen pudottaminen ja tiedostolistan lukeminen.
   4. Tulosten lukeminen: yhteenveto, täsmäytys, summat myyntipaikoittain, viitejako ja hyvitykset.
   5. Puhdistetun tiliotteen lataaminen ja tuominen kirjanpito-ohjelmaan.
   6. Tositerivien kirjaaminen kirjanpito-ohjelmaan sekä tositteen liitteen lataaminen ja liittäminen.
   7. Mitä jää tehtäväksi itse:
      - tilit ja projektit
      - viitteettömien maksujen ja hyvitysten kohdistus
      - käyttötilin saldon tarkistus.
5. **Viestit ja niiden korjaaminen:**
   - Jokainen estoviesti, varoitus ja huomautus tekstinään, mitä se tarkoittaa ja miten tilanne korjataan.
   - Mukana vähintään:
     - vajaa tilitys
     - puuttuva raportti
     - summaero ja tarkistettava tilitys
     - puuttuva Viesti-sarake
     - tuntematon tiedosto
     - puuttuvat sarakkeet
     - vain yksi tiliote kerrallaan
     - saldoketjun katkos ja raporttien väliin jäävä aukko
     - rivien järjestystä ei voi päätellä
     - tunnistamaton maksaja
     - tuntematon rivityyppi
     - saldon korotus
     - tilittämättömät rivit
     - muiden kuukausien tilitykset
     - päällekkäiset rivit
     - eri muotoiset raportit (liite)
     - lukukelvoton tiedosto.
   - Lista kootaan sovelluksen koodista, ja testi varmistaa kattavuuden (ks. Ajan tasalla pysyminen).
6. **Tammikuu, edellisen vuoden myynnit eli siirtosaamiset:** mitä osio näyttää ja miten se kirjataan.
7. **Tietosuoja:**
   - mitä tietoja sovellus käsittelee: tiliote, raportit, maksajien nimet ja viestit
   - mitä se tallentaa: vain asetukset omalle koneelle
   - mitä se ei tallenna: tiedostoja, tuloksia eikä henkilötietoja; verkkoyhteyksiä ei ole
   - tositteen liite sisältää henkilötietoja ja tallentuu vain käyttäjän pyynnöstä.
8. **Usein kysyttyä ja vianmääritys,** esimerkiksi:
   - sovellus ei aukea macOS:llä (karanteeni)
   - Windowsin SmartScreen
   - linkki ei aukea
   - tiliotteen merkistö näyttää oudolta
   - summat eivät täsmää
   - raportti on avattu ja tallennettu Excelissä
   - sarakkeiden nimet ovat muuttuneet.

### Kuvakaappaukset

- Kuvissa käytetään vain keksittyä aineistoa. Repoon lisätään skripti `scripts/help-fixtures.ts`, joka tuottaa keksityn tiliotteen ja raportit testiaineiston tuottajalla. Näin kuvat voidaan ottaa uudelleen.
- Kuvia on noin 5–8, kaikki vaaleassa teemassa:
  - aloitusvalikko
  - asetukset
  - Link Generator
  - Bookkeeper's Helper tiedostojen pudottamisen jälkeen
  - yhteenveto
  - myyntipaikkakortti tositeriveineen
  - estetty lataus.
- Kuvat optimoidaan: PNG, leveys enintään 1280 px.

## Tekninen wiki

### Sivut

Kaikki sivut ovat englanniksi (käyttäjä hyväksynyt). Suomenkieliset alan termit kirjoitetaan sellaisinaan, ja niiden ensimmäinen esiintymä sivulla linkitetään Glossary-sivulle.

| Sivu | Sisältö |
|---|---|
| Home | Mitä sovellus on ja kenelle, linkit kaikille sivuille. Varoitus: "This wiki is generated from `docs/wiki/` in the repository. Edits made in the browser are overwritten on the next publish. Change the files in the repository instead." |
| Glossary | Suomenkieliset termit selityksineen, esimerkiksi tiliote, tilitys, tilitysviite, vakioviite, viite, siirtosaamiset, tosite, Tuonti-tosite, palkkio, hyvitys, saldon korotus, kirjauspäivä, myyntipaikka, lyhytnumero, Henkilökohtaiset tiedot, Kitsas ja OP. Muut sivut linkittävät tänne. |
| Architecture | Hakemistorakenne, laskennan (`src/domain`) ja näkymän (`src/ui`) erottelu, tiedon kulku tiedostoista `BookkeepingRun`-olioon, reititys, Tauri-kuori ja alustaerot (`platform.ts`). |
| File-Formats | OP:n tiliotteen ja MobilePayn tilitysraportin sarakkeet, merkistö, erottimet, lainausmerkit, päivämäärä- ja summamuodot sekä rivityypit. Lähteet: Vipps MobilePayn ohjeet (asiaa koskevat sivut linkkeinä), havainnot oikeista tiedostoista (ilman oikeaa dataa) ja Kitsaan ohjeet. |
| Recognition-Rules | MobilePay-rivien tunnistus tiliotteelta (viite, selitys ja maksaja), epäilyttävät rivit, tilitysviitteen rakenne ja oletuslauseke sekä viitteiden vertailu. |
| Settlements-and-Reconciliation | Saldoketju, tiedostojen yhdistäminen ja päällekkäisyys, suunnan päättely, tilitysjaksot, vajaa alku, täsmäytys Summa-sarakkeella, palkkiot vain Palkkiot vähennetty -riveiltä, viitejako, hyvitykset, tositerivit ja niiden tasapaino sekä vuodenvaihde ja siirtosaamiset rivi riviltä. |
| Download-Gate | Sovelluksen tärkein lupaus: poistettujen rivien summa = tositteiden pankkirivien summa. Estojen ehdot ja viestit sekä se, miksi summatarkistus toimii viimeisenä varmistuksena. |
| Byte-Exact-Outputs | Puhdistetun tiliotteen ja tositteen liitteen muodostus alkuperäisistä tavuista: tavualueet, BOM, rivinvaihdot, puuttuva viimeinen rivinvaihto ja otsikkorivien vertailu. |
| Settings | Kirjanpidon asetukset, oletusarvot ja validointi, asetustiedoston muoto (versiot 1 ja 2) sekä tallennusavaimet. |
| Testing | Testien ajaminen ja mitä ne kattavat, testiaineiston tuottaja sekä kuvakaappausten ottaminen uudelleen. |
| Build-and-Release | Kehitysympäristö, kääntäminen (web ja desktop), julkaisu tagilla, versiointi, julkaisuputki, allekirjoittamattomuus ja wikin julkaisun token. |
| When-Formats-Change | Mitä tehdä, kun MobilePayn tai OP:n tiedostomuoto muuttuu: ensin asetukset, sitten koodi. Miten uutta tiedostoa tutkitaan ilman henkilötietoja (rakenneskripti) ja mitkä testit päivitetään. |
| Development | Kehitystapa ja säännöt, myös nämä: **dokumentaatio (käyttöohje ja wiki) päivitetään samassa PR:ssä kuin toiminnallisuus**, uusi käyttäjälle näkyvä viesti lisätään sekä ohjeeseen että kattavuustestiin, repossa ei ole oikeaa dataa, commiteissa ei ole trailereita, PR-pohja. |
| _Sidebar | Navigointi kaikille sivuille. |

### Linkit ja kuvat

- **Sivujen nimet:** tiedostonimet ovat wikin sivunimiä (`File-Formats.md` → sivu File-Formats). Etusivun lähde on `docs/wiki/Home.md`.
- **Sivujen väliset linkit:**
  - Repossa linkit kirjoitetaan muotoon `[File formats](File-Formats.md)` tai `(File-Formats.md#section)`, ja ne toimivat repossa sellaisinaan.
  - Julkaisuvaihe poistaa suhteellisista linkeistä `.md`-päätteen, jolloin ne toimivat myös wikissä.
- **Linkit lähdekoodiin** ovat absoluuttisia GitHub-osoitteita (`https://github.com/jerealeksanteri/mobilepay-helper/blob/main/src/...`), koska suhteelliset polut eivät toimi wikissä.
- **Kuvat** ovat kansiossa `docs/wiki/images/`, ja niihin viitataan polulla `images/<nimi>.png`, joka toimii molemmissa.

### Julkaisu

- **Käynnistys:** `.github/workflows/wiki.yml` käynnistyy, kun mainiin tulee muutos kansioon `docs/wiki/`, sekä käsin (`workflow_dispatch`).
- **Oikeudet:**
  - Workflow'lla on oikeus `contents: write`, ja wikiin kirjoitetaan `GITHUB_TOKEN`illa.
  - Jos se ei riitä, workflow käyttää salaisuutta `WIKI_TOKEN`, joka on hienojakoinen token repon kirjoitusoikeudella. Build-and-Release-sivulla kerrotaan, miten se luodaan.
- **Vaiheet:**
  1. Haetaan repo ja wiki (`<repo>.wiki.git`).
  2. `docs/wiki/` synkronoidaan wikiin. Sivut, joita lähteessä ei enää ole, poistetaan, ja `.git` säilyy.
  3. Suhteellisista sivulinkeistä poistetaan `.md`-pääte.
  4. Muutokset commitoidaan nimellä `github-actions[bot]` ja pushataan. Jos muutoksia ei ole, mitään ei commitoida.
- Wiki on alustettu kerran käsin (tehty).
- Ensimmäinen julkaisu tarkistetaan yhdistämisen jälkeen: wikin sivut, linkit ja kuvat.

## README ja kehitysohjeet

- **README pysyy lyhyenä:**
  - mitä sovellus on
  - lataus ja ensikäynnistyksen varoitukset
  - linkit käyttöohjeeseen (`docs/kayttoohje.md`) ja wikiin.
  
  Tekninen sisältö siirtyy wikiin, ja README:n kehitysosio tiivistetään linkiksi Development-sivulle.
- **`.github/pull_request_template.md`:** lyhyt kuvaus ja tarkistuslista, jossa ovat kohdat "Käyttöohje ja wiki päivitetty (tai ei tarvetta)" ja "Ei oikeaa dataa".

## Ajan tasalla pysyminen

- **Kattavuustesti** (`src/docs.test.ts`):
  - Testi lukee tiedoston `docs/kayttoohje.md` ja tarkistaa, että ohjeessa mainitaan jokaisen käyttäjälle näkyvän esto-, varoitus- ja huomautusviestin tunnistettava ydinosa, esimerkiksi "alkaa kesken tilitysjakson", "jota ei löydy raporteista" tai "Raportista puuttuu Viesti-sarake".
  - Ydinosien lista on testissä. Development-sivulla kerrotaan, että uusi viesti lisätään sekä ohjeeseen että listaan.
- **Linkkitesti** tarkistaa, että:
  - ohjeen sisäiset linkit osoittavat olemassa oleviin otsikoihin
  - kuvaviittaukset osoittavat olemassa oleviin tiedostoihin
  - `docs/wiki/`-sivujen väliset linkit osoittavat olemassa oleviin sivuihin.
- **Oikean datan tarkistus:** sama testi varmistaa, ettei ohjeessa tai wikissä ole numeroita, jotka näyttävät oikeiden myyntipaikkojen lyhytnumeroilta. Sallittuja ovat vain keksityt numerot 12345, 23456 ja 34567.

## Ajoitus

Dokumentaatio kuvaa myös tositteen liitteen, joten toteutus aloitetaan vasta, kun `voucher-attachment`-haara on yhdistetty mainiin.

## Avoimet asiat

- ~~Lisenssi~~ ratkaistu: MIT, "Copyright (c) 2026 Jere Niemi" (`LICENSE`, lisätty liitehaaran yhteydessä). Käyttöohjeen "Käytä omalla harkinnalla" -osio ja README viittaavat siihen.
- Kirjoittaako `GITHUB_TOKEN` wikiin. Tämä varmistetaan ensimmäisellä julkaisulla, ja varasuunnitelma on `WIKI_TOKEN`.
