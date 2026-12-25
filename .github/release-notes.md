Viisi työkalua: Maksulinkit (maksulinkit, QR-koodit ja maksuohjeet), Vakioviitteet (kirjanpidon vakioviitteet ja niiden tapahtumat), Kirjanpito (OP-tiliote ja MobilePay-raportit Kitsas-tuontia varten), Maksuvalvonta (tapahtuman ilmoittautuneiden maksujen tarkistus) ja Perintä (lista ihmisistä, joiden maksua odotat).

## Päivitys versioon 2.2.2

- **Maksuvalvonta hyväksyy hintaluokan summaksi 0 €.** Jos tyhjä vastaus tarkoittaa, ettei siitä makseta, kirjoita sen summaksi 0.
- **Kirjanpidon Tulosta toimii myös Macissa.** Aiemmin painike ei tehnyt siellä mitään.

## Päivitys versioon 2.2.1

- **Päivitä ennen 12.1.2027.** MobilePay vaihtaa silloin raporttien sarakkeen `MSN/MobilePay-lyhytnumero` nimeksi `MSN/Vipps-numero`. Sovellus tunnistaa nyt molemmat nimet, eikä sinun tarvitse muuttaa asetuksia. Myös ennen muutosta ladatut raportit toimivat, ja voit käyttää vanhoja ja uusia raportteja yhtä aikaa. Tositteen liitettä ei kuitenkaan voi muodostaa, jos saman myyntipaikan rivit tulevat sekä vanhasta että uudesta raportista.
- **Kirjanpito kertoo, jos raportin rivityypit puuttuvat asetuksista.** Näin voi käydä esimerkiksi, kun lataat raportin englanniksi.

## Päivitys versioon 2.2.0

- **Sovelluksen saa nyt myös englanniksi.** Valitse kieli yläpalkista: **FI** on suomi ja **EN** englanti. Sovellus pysyy suomeksi, kunnes vaihdat kielen itse.
- **Myös käyttöohje on englanniksi.** Sovellus näyttää ohjeen valitsemallasi kielellä.
- **Tietosi eivät muutu,** eikä sinun tarvitse tehdä mitään. Kieli ei vaikuta viesteihin, jotka lähetät maksajille.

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

## In English

Kirstunvartija is an app for the treasurer of a Finnish association. It makes MobilePay payment links, checks who has paid, and turns the bank statement and the MobilePay reports into material for your bookkeeping.

**New in version 2.2.2:** Payment tracking accepts 0 € as the amount of an answer, for example when a blank answer means that nothing is paid for it. **Print** in Bookkeeping now also works on a Mac, where the button did nothing before.

**New in version 2.2.1:** MobilePay renames a report column on 12 January 2027. This version recognises both names, so update before that day. You do not need to change the settings. Old and new reports work together, but the voucher attachment cannot be made if the rows of one sales point come from both. Bookkeeping now also tells you if the row types of a report are missing from the settings.

**New in version 2.2.0:** the app and its user guide are now also in English. If the app opens in Finnish, choose **EN** in the top bar. The tools are called Payment links, Standard references, Bookkeeping, Payment tracking and Collection. Your data does not change, and neither do the messages you send to payers. If you download MobilePay reports in English, type the names of their columns and row types in the settings (see [Files in English](https://github.com/jerealeksanteri/kirstunvartija/blob/main/docs/user-guide.md#files-in-english)).

**Which file to download**

| System | File |
|---|---|
| **macOS** (Apple Silicon and Intel) | `.dmg` |
| **Windows** | `-setup.exe` (or `.msi`) |
| **Linux** | `.AppImage`, `.deb` (Debian/Ubuntu) or `.rpm` (Fedora) |

**Opening the app for the first time**

The app has not been signed with a paid developer certificate, so the system warns you the first time:

- **macOS:** open the app once, close the warning, and choose *System Settings → Privacy & Security → Open Anyway*. If macOS says that the app is damaged, run `xattr -cr "/Applications/Kirstunvartija.app"` in Terminal.
- **Windows:** in the SmartScreen window, choose *More info → Run anyway*.
- **Linux (AppImage):** make the file executable (`chmod +x`) and start it.

**Updating from MobilePay Helper (1.2.0 or older)?** Read [the instructions](https://github.com/jerealeksanteri/kirstunvartija/blob/main/docs/user-guide.md#updating-from-mobilepay-helper) before you remove the old app. When you remove it from Windows, **do not choose to delete the data of the app** (“Delete the application data”): the new version uses the same data.

All data is saved only on your own computer. The [user guide](https://github.com/jerealeksanteri/kirstunvartija/blob/main/docs/user-guide.md) explains every tool step by step. You can also open it in the app.
