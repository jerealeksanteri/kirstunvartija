Viisi työkalua: Maksulinkit (maksulinkit, QR-koodit ja maksuohjeet), Vakioviitteet (kirjanpidon vakioviitteet ja niiden tapahtumat), Kirjanpito (OP-tiliote ja MobilePay-raportit Kitsas-tuontia varten), Maksuvalvonta (tapahtuman ilmoittautuneiden maksujen tarkistus) ja Perintä (lista ihmisistä, joiden maksua odotat).

## Päivitys versioon 2.1.1

- **Uusi kuvake:** vanhan sinisen linkkikuvakkeen tilalla on arkku, joka vahtii itse itseään. Yläpalkissa se seuraa valitsemaasi korostusväriä. Muuta ei muutu, eikä sinun tarvitse tehdä mitään.

## Päivitys versioon 2.1.0

- **Uusi työkalu Perintä** muistaa, keneltä odotat maksua ja milloin otit yhteyttä. Siirrä maksamaton ilmoittautunut perintään Maksuvalvonnan tuloksista. Kun maksu on tullut, merkitse tapaus maksetuksi, niin se poistetaan yhteydenottoineen ja huomautuksineen. Jos merkitset henkilön samalla selvitetyksi Maksuvalvonnassa, hänen tunnisteensa (yleensä sähköposti, joskus Formsin vastausnumero tai nimi) säilyy, kunnes tapahtuma merkitään tarkistetuksi.
- **Aloitusvalikon työkalut ovat ryhmissä:** Kerää maksuja, Seuraa maksuja ja Tee kirjanpito.
- **Vanhempi versio ei enää avaa tietojasi,** kun olet avannut ne versiolla 2.1.0.
- **Avoimet perintätapaukset eivät siirry seuraavalle rahastonhoitajalle** *Vie tiedot* -tiedostossa. Selvitä ne ennen vaihtoa.

## Päivitys MobilePay Helperistä (1.2.0 tai vanhempi)

Sovelluksen nimi oli aiemmin MobilePay Helper. Uusi versio löytää vanhan sovelluksen asetukset, tallennetut linkit ja päätökset ja siirtää ne tietokantaan ensimmäisellä käynnistyksellä.

**Kun poistat vanhan sovelluksen Windowsista, älä valitse sovelluksen tietojen poistamista** (”Delete the application data”). Asetukset, linkit ja päätökset katoaisivat myös uudesta versiosta, eikä linkkejä ja päätöksiä saisi takaisin.

1. Avaa vanha sovellus ja vie asetukset varmuuden vuoksi tiedostoon: *Asetukset → Vie asetukset*. Tiedostossa ei ole tallennettuja linkkejä eikä päätöksiä. Sulje sitten vanha sovellus.
2. Asenna Kirstunvartija, avaa se ja tarkista, että asetukset ja tallennetut linkit näkyvät. Älä käytä vanhaa sovellusta enää.
3. Poista vanha MobilePay Helper, jos se on yhä koneella. Jätä ”Delete the application data” valitsematta.

## Päivitys versioon 2.0.0

Tiedot siirtyvät uuteen tietokantaan, kun avaat sovelluksen ensimmäisen kerran. Tarkista ne Vakioviitteissä. Jos samalla viitteellä oli linkkejä kahdelta vuodelta ja ainakin yhdellä niistä oli eräpäivä, niistä tuli yksi tapahtuma. Älä käytä enää vanhaa versiota: siinä tehdyt muutokset eivät siirry uuteen. Työpöytäsovellus näyttää nyt varmistuskysymykset, esimerkiksi ennen kuin poistat tapahtuman tallennetut päätökset tai merkitset tapahtuman tarkistetuksi. Aiemmissa versioissa nämä kysymykset eivät näkyneet. *Vie asetukset* ja *Tuo asetukset* ovat nyt **Vie tiedot** ja **Tuo tiedot**.

## Lataus

| Käyttöjärjestelmä | Tiedosto |
|---|---|
| **macOS** (Apple Silicon ja Intel) | `.dmg` |
| **Windows** | `-setup.exe` (tai `.msi`) |
| **Linux** | `.AppImage`, `.deb` (Debian/Ubuntu) tai `.rpm` (Fedora) |

## Ensimmäinen käynnistys

Sovellusta ei ole allekirjoitettu maksullisilla kehittäjävarmenteilla, joten käyttöjärjestelmä varoittaa ensimmäisellä kerralla:

- **macOS:** avaa sovellus kerran, sulje varoitus, ja valitse *Järjestelmäasetukset → Tietosuoja ja turvallisuus → Avaa silti*. Jos macOS sanoo sovelluksen olevan vahingoittunut, aja Päätteessä `xattr -cr "/Applications/Kirstunvartija.app"`.
- **Windows:** SmartScreen-ikkunassa valitse *Lisätietoja → Suorita silti*.
- **Linux (AppImage):** anna tiedostolle suoritusoikeus (`chmod +x`) ja käynnistä.

Kaikki tiedot tallentuvat vain omalle koneellesi.
