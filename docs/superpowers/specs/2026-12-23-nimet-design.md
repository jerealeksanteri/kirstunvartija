# Suomenkieliset nimet: Kirstunvartija

Päivitetty 23.12.2026. Tila: hyväksytty 23.12.2026.

## Tarkoitus

Sovelluksen ja työkalujen nimet vaihtuvat suomenkielisiksi. "The Taxman" on huono nimi maksujen valvonnalle, ja sovelluksessa on nykyään muutakin kuin MobilePay. Samalla sana *perintä* vapautuu tulevalle perintätyökalulle: maksujen valvonnan osoite on nyt `#/perinta`.

Tämä on oma pieni julkaisunsa (1.3.0) ennen [Vakioviitteet ja tietokanta](2026-12-23-vakioviitteet-tietokanta-design.md) -työtä.

## Nimet

| Nyt | Uusi | Osoite |
|---|---|---|
| MobilePay Helper | **Kirstunvartija** | – |
| Link Generator | **Maksulinkit** | `#/linkit` (ennallaan) |
| Bookkeeper's Helper | **Kirjanpito** | `#/kirjanpito` (ennallaan) |
| The Taxman | **Maksuvalvonta** | `#/perinta` → `#/maksuvalvonta` |

Vanhaa osoitetta ei ohjata uuteen, koska osoitteet näkyvät vain sovelluksen sisällä.

## Mikä muuttuu

- **Sovellus:** nimet valikossa, yläpalkissa, otsikoissa, viesteissä ja asetuksissa sekä `productName`, ikkunan otsikko ja asennuspaketin kuvaukset. Viestit taivutetaan käsin ("Lisää eräpäivä Maksulinkeissä").
- **Asetustiedoston nimi:** `kirstunvartija-asetukset-….json`. `.gitignore` estää sekä vanhan että uuden nimen. Vanhat tiedostot tuodaan kuten ennen.
- **Käyttöohje, wiki, README ja julkaisun kuvaus**, myös ankkurit (`#the-taxman` → `#maksuvalvonta`) ja niihin osoittavat linkit. Kuvakaappaukset, joissa nimi näkyy, otetaan uudelleen. Niiden tiedostonimet saavat jäädä.

## Mikä ei muutu

- **Tauri-tunniste `io.github.jerealeksanteri.mobilepay-helper`.** Tallennetut tiedot ovat sen nimisessä kansiossa.
- `localStorage`-avaimet, asetustiedoston kentät (myös `app` ja `taxman`), Cargo- ja npm-paketin nimet sekä GitHub-repon osoite.
- Koodin sisäiset nimet (`src/domain/taxman/`). Ne eivät näy käyttäjälle. Wikin sanastoon tulee rivi, jossa kerrotaan, että koodin *taxman* on Maksuvalvonta.
- Vanhat specit ja suunnitelmat.
- Laskenta ja tulosteet.

## Päivitys vanhasta versiosta

`productName` määrää asennuspaketin nimen, joten uusi versio voi asentua vanhan rinnalle. Molemmat käyttävät samaa tietokansiota.

| Järjestelmä | Mitä tehdään |
|---|---|
| Windows `.msi` | `bundle.windows.wix.upgradeCode` kiinnitetään nykyiseen arvoon `d3e3c2c8-4b8a-55b2-a3c8-19f74ab4a872` (Uuid v5 merkkijonosta `MobilePay Helper.exe.app.x64`), joten uusi korvaa vanhan |
| Windows `-setup.exe` | Vanha poistetaan käsin. Ohje alla |
| Linux `.deb` | `provides`, `conflicts` ja `replaces` vanhalle paketille |
| Linux `.rpm` | `provides`, `conflicts` ja `obsoletes` vanhalle paketille |
| macOS, AppImage | Vanha sovellus poistetaan käsin. Tiedot säilyvät |

Vanhan deb- ja rpm-paketin nimi (oletettavasti `mobile-pay-helper`) ja MSI:n `UpgradeCode` tarkistetaan julkaistusta versiosta 1.2.0.

**Riski:** Windowsin asennuksen poistossa on valinta, joka poistaa myös sovelluksen tiedot. Jos sen valitsee vanhaa versiota poistaessa, myös uuden version tiedot katoavat. Julkaisun kuvauksen alkuun ja käyttöohjeeseen tulee siksi ohje:

> Vie ensin asetukset tiedostoon. Kun poistat vanhan MobilePay Helperin Windowsista, **älä valitse sovelluksen tietojen poistamista**. Uusi versio käyttää samoja tietoja.

## Vaihtoehdot

- **A. Valittu:** näkyvät nimet vaihtuvat, tekninen tunniste ja avaimet säilyvät. Tiedot säilyvät ilman siirtoa.
- B. Myös tunniste vaihtuu. Hylätty: tallennetut tiedot jäisivät vanhaan kansioon, ja ne pitäisi siirtää erikseen jokaisessa järjestelmässä.
- C. Vain työkalujen nimet vaihtuvat. Hylätty: sovelluksen nimi jäisi englanniksi ja viittaisi vain MobilePayhin.

## Valmis, kun

- vanhoja nimiä ei ole käyttöliittymässä, käyttöohjeessa, wikissä eikä READMEssä muualla kuin päivitysohjeessa ja sanastossa. `docs.test.ts` tarkistaa tämän käyttöohjeesta;
- kaikki testit, tyyppitarkistus ja koonti menevät läpi, eikä `src/domain/bookkeeping/`-kansion laskenta muutu;
- versio 1.2.0 on päivitetty uuteen macOS:llä ja Windowsissa niin, että asetukset ja tallennetut linkit näkyvät uudessa versiossa.
