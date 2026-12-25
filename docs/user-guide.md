# Kirstunvartija – user guide

[Suomeksi](https://github.com/jerealeksanteri/kirstunvartija/blob/main/docs/kayttoohje.md)

This guide is for the treasurer of an association. You do not need to have opened the app before. The pictures and examples use invented details: the association Esimerkkiyhdistys ry and the sales points 12345 Events, 23456 Kiosk and 34567 Membership fees. The letters *ry* after a name mean “registered association”.

**Dates and amounts are in the Finnish form.** The app shows a date as `1.12.2026` (1 December 2026) and an amount as `15,00 €`. Type amounts with a comma, for example `12,50`.

**Some words stay in Finnish.** The files from the bank and MobilePay usually have Finnish words, and your accounting software may have them too. This guide gives the Finnish word and explains it when you first need it.

## Why does this app exist?

MobilePay pays the sales of each sales point into the bank separately, usually every day. One such payment is called a settlement (*tilitys*). So the bank statement (*tiliote*) has dozens of MobilePay rows every month. The rows do not show which sales they contain.

In bookkeeping, MobilePay sales are usually booked once a month for each sales point, from MobilePay’s report. You book the gross sales, the fees, and the net amount that reached the bank. That is why the daily MobilePay rows must be removed from the bank statement before you import the statement into the bookkeeping. Otherwise the same money is booked twice.

By hand this takes many steps: removing the rows, matching the period of the reports to the bank statement, adding up the amounts, dividing the sales by reference, and reconciling. Reconciling means checking that the figures agree. The work is slow, and mistakes are easy to make. The turn of the month and the turn of the year are especially difficult.

Accounting software cannot filter out the rows during the import, and it cannot turn MobilePay’s report into bookkeeping entries. The app does the mechanical part of the work. It:

- removes the MobilePay rows from the bank statement
- calculates the voucher lines
- divides the sales by reference
- reconciles every settlement
- separates the sales of the previous year at the turn of the year.

A voucher (*tosite*) is one numbered entry in the books. Its lines say which amount goes to which account.

The app does not make bookkeeping decisions, and it does not save anything in your accounting software.

## Use your own judgement

> **Using the app is voluntary.** You can also do the bookkeeping by hand. The steps are described briefly in [Bookkeeping by hand](#bookkeeping-by-hand).
>
> **Correct operation cannot be guaranteed.** The file formats of MobilePay and the bank can change, and the app can have bugs. The software is provided as it is, without warranty. See the [licence (MIT)](https://github.com/jerealeksanteri/kirstunvartija/blob/main/LICENSE).
>
> **The person who keeps the books is always responsible for them.** Check the results with your own knowledge before you book them. Do this especially the first few times you use the app, and when the files of MobilePay or the bank have changed. Ways to check:
>
> - The balance of the bank account in the books is the same as the bank’s balance at the end of the month.
> - The amounts on the voucher are the same as in MobilePay’s report.
> - The number and the total of the rows removed from the bank statement are the same as in the app’s summary.
>
> **If a result looks strange, do not book it.** Do that month by hand and report the problem on the [Issues page](https://github.com/jerealeksanteri/kirstunvartija/issues). Do not attach real files, names or account numbers to the report.

## What Kirstunvartija is

Kirstunvartija has five tools. They share the same settings.

- **[Payment links](#payment-links)** is the tool for making a MobilePay payment link, a QR code and payment instructions, for example for the people who have registered for an event. Use it whenever you ask for payments.
- **[Standard references](#standard-references)** is a list of the standard references in your bookkeeping and their events. A standard reference is a number that you use again and again, so that you can see what a payment is for. Payment links and Payment tracking use the list. Add an event to it before you ask for payments.
- **[Bookkeeping](#bookkeeping)** turns the month’s bank statement from OP (a Finnish bank) and the MobilePay reports into material that suits your bookkeeping. Use it once a month, when you do the bookkeeping.
- **[Payment tracking](#payment-tracking)** compares the registrants of an event with the MobilePay payments and bank transfers. It tells you who has paid and who you need to collect a payment from. Use it when the due date of an event has passed.
- **[Collection](#collection)** is your list of people whose payment you are waiting for. It shows when you have contacted each of them. Use it when somebody has not paid by the due date.

The app opens in the start menu. There the tools are in groups according to what they are used for:

- **Request payments:** Standard references and Payment links
- **Follow payments:** Payment tracking and Collection
- **Do the bookkeeping:** Bookkeeping.

At the bottom is User guide. The Collection card shows how many cases are open, for example “2 open”. If there are no open cases, no number is shown.

![The start menu, with the tools in the groups Request payments, Follow payments and Do the bookkeeping](../public/ohje/en/aloitusvalikko.png)

The top bar always has:

- the name of the app, which takes you back to the start menu
- the language choice: **FI** is Finnish and **EN** is English (see [Language](#language))
- the theme choice: match the system, light or dark
- **User guide**, which opens this guide
- **Settings**.

The page of each tool also has the link **Guide**, which takes you straight to the chapter about that tool. When you go from Bookkeeping or Payment tracking to the guide and back, the files you dropped and the results are still there. The files of Payment tracking also stay when you visit Collection.

## First start and settings

When you open the app for the first time, you see the Welcome page. Fill in the details of the association and its sales points, and choose **Start using the app**. Later you find the same details under **Settings** in the top bar. Save your changes with **Save settings**.

If the previous treasurer has exported the data to a file, choose **Import data** on the Welcome page. When you then choose **Start using the app**, everything is ready.

![The Settings page, with the details of the association and three sales points](../public/ohje/en/asetukset.png)

### Language

The app is in Finnish and in English. When you open it for the first time, it is in Finnish if the language of your computer is Finnish, and otherwise in English. If you have used an earlier version on this computer, the app stays in Finnish.

Change the language in the top bar: **FI** is Finnish and **EN** is English. The same page opens again in the language you chose. The user guide opens from the beginning. Saved data is kept.

**Changing the language forgets the files** that you have added to Bookkeeping or Payment tracking, and the details in a form that you have not saved yet. The app asks first. If you choose **Cancel**, the language does not change and everything stays as it was.

The choice applies only to this computer. It does not change the messages that you send to payers.

### Association, sales points and appearance

- **Association:** the name of the association, its account number as an IBAN, and the BIC (the code of the bank; optional, needed for payments from abroad). The payment instructions show these as the bank transfer details. The app checks the check digits of the account number.
- **MobilePay sales points:** a name and a short number (5–6 digits) for each sales point (*myyntipaikka*). A sales point is one place or purpose that MobilePay collects payments for, for example a kiosk. MobilePay’s own English pages call it a *sales unit*. You find the short numbers in the MobilePay business portal (*yritysportaali*). Add a row with **Add sales point** and delete a row with the bin icon. The names are also shown in the Bookkeeping tool.
- **Appearance:** the accent colour shows in buttons and in the payment button of the payment instructions. You switch between light and dark in the top bar.

### Payment instruction template

The payment instruction template is optional. The default template is in Finnish and English, and it is enough for most associations. Open the section if you want to change the text of the payment instructions.

- Add fields, such as Event, Amount or Payment button, with the buttons at the top of the section.
- The ways to format the text are listed below the text box. For example, `# Heading` makes a heading, and `[ … ]` shows a text only if the fields inside it have a value.
- The preview shows the template with an example payment.
- **Restore default template** brings back the original text.

The button **Edit template** on the Payment links page opens this section directly.

A field is a Finnish word in curly brackets. The app puts the details of the payment in its place. Do not translate the word, because the app knows only the Finnish one:

| Field | What the app puts there |
|---|---|
| `{tapahtuma}` | the name of the event, or the name you typed for a payment without an event |
| `{summa}` | the amount |
| `{erapaiva}` | the due date |
| `{viite}` | the reference |
| `{painike: Pay with MobilePay}` | a button that opens the payment link; the text after the colon is the text of the button |
| `{linkki}` | the payment link |
| `{saaja}` | the recipient, which is the name of your association |
| `{tilinumero}` | the account number |
| `{bic}` | the BIC |
| `{nimi}` | the name of the registrant; only for the reminder and collection templates (see [The Payment tracking section](#the-payment-tracking-section)), and empty in a message that is the same for everybody (see below) |

The button **Payment button** adds the field with a Finnish text, `{painike: Maksa MobilePaylla}`, which means “Pay with MobilePay”. You can change the text after the colon.

If a field has no value, the app leaves out the whole line that the field is on. If the field is inside `[ … ]`, only the part inside the brackets is left out. For example, `Hi[ {nimi}],` becomes “Hi,” when there is no name. Without the brackets, `Hi {nimi},` would disappear completely.

The reminder and collection templates have buttons for the same fields, except the payment button.

### The Bookkeeping section

The Bookkeeping section has the rules that the Bookkeeping tool uses to recognise MobilePay rows, and the names of the columns in the files. The section is optional, and it is closed at first. The default values suit OP’s bank statement and MobilePay’s report as they are now.

If you download the files in English, see [Files in English](#files-in-english). Otherwise change this section only if the files of MobilePay or OP change. Signs of a change:

- the file list says “Unknown file” and lists the missing columns
- a MobilePay row on the bank statement is not recognised, because MobilePay has changed its name
- the report has a new row type.

The fields of the section:

- **Payer names (one per line):** the names that MobilePay’s settlements have on the bank statement, one name on each line.
- **Explanation on the bank statement:** the explanation (*selitys*) that a settlement row has on the bank statement.
- **Settlement reference pattern:** the rule that recognises the reference of a settlement row. Do not change this unless you know exactly what you are doing.
- **Remove spaces** and **Remove leading zeros:** how references are compared.
- **Row types (MobilePay report):** the names of the row types in MobilePay’s report.
- **OP bank statement** and **MobilePay report:** the names of the columns, exactly as they are on the first line of the file.

**Restore defaults** brings back the original values. Save after that.

### The Payment tracking section

The Payment tracking section has the settings of [Payment tracking](#payment-tracking). The section is optional, and it is closed at first. The defaults suit most associations.

- **Sales point for event sales:** the sales point that the payments for events come to. Choose it from the list of sales points. The default is the first sales point with “tapahtum” in its name (from *tapahtuma*, event). If there is none, it is the first one with “event” in its name, and otherwise the first one in the list. Payment tracking compares MobilePay payments without a reference only with the payments of this sales point.
- **MobilePay column: customer name** and **MobilePay column: payment ID:** the columns of MobilePay’s report that Payment tracking reads in addition to the columns of the Bookkeeping tool. The defaults are `Asiakkaan nimi` and `PSP-viite`. Change them only if MobilePay renames the columns or [your report is in English](#files-in-english).
- **Reminder template** and **Collection template:** the messages that Payment tracking and Collection fill in with the details of the event (see [step 7](#7-copy-the-emails-and-messages) and [Sending a message](#sending-a-message-and-recording-the-contact)). Add fields with the buttons above the text box.
- **Column mapping templates:** the templates that you have saved in Payment tracking from the column mapping of the registrations (see [step 4](#4-map-the-columns-of-the-registrations)). Delete a template you do not need with **Delete**. If there are no templates, the section says “No saved templates.”

**Restore defaults** brings back the default sales point, columns and message templates. The column mapping templates are kept. Save after that.

If you delete or change the sales point for event sales in the list of sales points, the section opens and shows a notice. See [Payment tracking settings](#payment-tracking-settings).

### Files in English

If you use MobilePay or OP in English, the columns of the files can have English names. The app looks for the Finnish names until you change them in the settings. The app’s own language does not affect this.

The easiest way is to download the files in Finnish. Then you do not need to change the settings. If you download MobilePay’s report in English, do this:

1. Open a copy of the report in a text editor (not in Excel) and look at the first line. It has the names of the columns. The names of the row types are further down, in the type column of the rows.
2. Open Settings → Bookkeeping. Type the names of the row types under **Row types (MobilePay report)** and the names of the columns under **MobilePay report**. If you leave the row types in Finnish, the app reads the report, but it does not find the settlements in it. The file list then names the row types that are missing from the settings (see [No settlements were found in the report](#no-settlements-were-found-in-the-report)).
3. Open Settings → Payment tracking. Type the names in the fields **MobilePay column: customer name** and **MobilePay column: payment ID**.
4. Choose **Save settings** and go back to the tool. Drop the bank statement and the report again (in Payment tracking also the registrations), because the app forgets the files when you go to the settings.

Type each name exactly as it is in the file. This table can help you:

| Setting | In Finnish | In English |
|---|---|---|
| Sales point | `Myyntipaikka` | `Sales unit` |
| Short number (downloaded before 12.1.2027) | `MSN/MobilePay-lyhytnumero` | `MSN/MobilePay number` |
| Short number (downloaded from 12.1.2027) | `MSN/Vipps-numero` | `MSN/Vipps number` |
| Booking date | `Kirjauspäivä` | `Booking date` |
| Type | `Tyyppi` | `Type` |
| Amount | `Summa` | `Amount` |
| Balance | `Saldo` | `Balance` |
| Message | `Viesti` | `Message` |
| Settlement reference | `Tilaustunnus/Viite` | `Order ID/Reference` |
| Scheduled payout date | `Suunniteltu maksupäivä` | `Scheduled payout date` |
| Row type: payment | `Toteutunut` | `Capture` |
| Row type: refund | `Hyvitys` | `Refund` |
| Row type: fees | `Palkkiot vähennetty` | `Fees retained` |
| Row type: settlement | `Maksu suunniteltu` | `Payout scheduled` |
| Row type: balance top-up | `Laskutettu saldon korotus` | `Invoiced top-up` |
| Row type: credit note | `Hyvityslasku` | `Credit note` |
| Row type: correction | `Korjaus` | `Correction` |
| MobilePay column: customer name | `Asiakkaan nimi` | `Customer name` |
| MobilePay column: payment ID | `PSP-viite` | `PSP reference` |

**Always compare the names with your own file.** The English names in the table are from MobilePay’s own documentation (`developer.vippsmobilepay.com`, page *Settlements*). They have not been checked against a real report. The short number column has two names, because MobilePay changes it on 12.1.2027. The app recognises both, so type either of the names in the same language in the settings. If the file has a different name from the table, use the name in the file.

**The personal details** are called *Personal information* in MobilePay’s English download window and *Henkilökohtaiset tiedot* in the Finnish one. Always choose this option.

**OP’s English names are not known.** It has also not been confirmed whether the bank statement changes when you use OP in English. If the app does not recognise the bank statement, look at the names of the columns on the first line of the file and type them under Settings → Bookkeeping → **OP bank statement**. Check the field **Explanation on the bank statement** too. It has `VIITESIIRTO` (a bank transfer with a reference), and the explanation can be different on a bank statement in English.

**The settings have one language at a time.** You cannot use a Finnish report and an English report together. Download all the reports of the month in the same language.

**When you want the Finnish names back,** type them from the table in the same fields, or choose **Restore defaults** at the end of the section. Save after that. The button restores other things in the section too:

- **In the Bookkeeping section** it restores every field of the section, so also the payer names, the explanation on the bank statement, the settlement reference pattern and OP’s columns.
- **In the Payment tracking section** it also restores the sales point for event sales, the reminder template and the collection template. If you have edited the message templates, it is better to type these two names by hand.

### Exporting and importing data

The data is saved only on this computer. The section **Backup** in the settings has two buttons:

- **Export data** saves the settings, standard references, events and payment links in one file (for example `kirstunvartija-tiedot-esimerkkiyhdistys-ry.json`).
- **Import data** reads such a file into the form. Check the settings and choose **Save settings**. Only then do the settings change, and only then are the standard references, events and links of the file added. If you leave the page without saving, nothing is imported.

**When the treasurer changes,** export the data to a file and give the file to your successor. Your successor imports it on their own computer. Do the same if you change computers.

**Open collection cases do not move in the file.** If there are any, their number is shown below the buttons. Deal with them before the treasurer changes (see [When the treasurer changes](#when-the-treasurer-changes)).

An event that you have checked is also checked for your successor, but the information about its [payments that have already been used](#how-payment-tracking-works-out-who-paid) does not move. So near the turn of the year your successor should look for themselves whether a late payment from the previous year has been matched to a new event. Or you can give your successor a copy of the whole database. The copy also has the unfinished decisions and the collection cases, which contain people’s names.

The import does not change or delete standard references, events or links that are already on the computer. So you can import the same file again. An event is the same event if it has the same standard reference and the same start date. Then the new links of the file are added to the event that is already on the computer.

**The names of the columns and row types come with the file.** If the previous treasurer used MobilePay or OP in a different language from you, change the names in the settings after the import (see [Files in English](#files-in-english)).

The file also has the settings of Payment tracking, the message templates and the column mapping templates, and the names you have written for standard references, events and links. It does not have the decisions of Payment tracking, the IDs of used payments, the column mappings of registrations, or the cases of Collection. The theme and the language do not move either. If you want to move absolutely everything, copy the whole database (see [Backup and restoring it](#backup-and-restoring-it)).

You can also import settings files from earlier versions. They have only the settings.

## Payment links

In Payment links (*Maksulinkit* in Finnish) you make a MobilePay payment link, a QR code and payment instructions. Open Payment links from the start menu.

![The Payment links page, with a finished payment link and QR code](../public/ohje/en/link-generator.png)

### Making a payment link

Fill in the section **Payment details**:

1. **Sales point:** choose the sales point (*myyntipaikka*) that the payments go to. If the sales point is not in the list, choose **Other number…** and type the short number.
2. **Payment for:** choose what the payment is for. Usually you choose an event. The name, the due date and the standard reference then come from the event, and you see the reference and the dates below the list.
3. **Amount** in euros, for example 15 or 12,50.
4. **Lock the message:** when the box is ticked, the payer cannot change the reference. The lock does not cover the amount.

If the event is not in the list yet, choose **New**. In the same window you can also add a new standard reference. When you save, the new event is already chosen, and the other details in the form are kept. The fields are explained in [Adding a standard reference and an event](#adding-a-standard-reference-and-an-event).

**What to choose in Payment for:**

| Choice | When |
|---|---|
| An event | You are collecting payments for an event. Only payments made this way can be checked in Payment tracking. |
| Without an event | The payment has a standard reference, but you do not compare the payments with registrants, for example membership fees. The choice is in the list only when the standard reference has no events. |
| Without a standard reference | The payment has no standard reference. Use this only if there is no reference. |

When you choose something without an event, the form gets the fields **Name** and **Due date** (optional). The name is shown in the payment instructions and in the list of saved links.

The list has only open events. Checked events and archived standard references are shown only when you open a link that belongs to them in the form, or when you choose **Make payment link** beside the event in Standard references.

**Use a standard reference whenever you can.** The reference travels as the message of the payment into MobilePay’s report, and the Bookkeeping tool uses it to divide the sales between events. Payments without a reference stay on the row “Sales without a reference”, and you allocate them yourself. If none of the payments of a sales point has a reference, all of its sales are on one row, “Sales”.

**If you are going to check the payments of the event in Payment tracking,** give the event a due date and save the link. Payment tracking gets the prices from the saved links. If the event has two prices (for example members and others), make a separate link for each price, both for the same event.

When the details are complete, **Summary** shows the status Ready, the payment link and the QR code. The buttons:

- **Copy link** copies the link to the clipboard.
- **Test link** opens the link in the browser. Check that the amount and the message are correct.
- **Download QR** saves the QR code as an image (PNG), for example for a poster.
- **Save** adds the link to the list of saved links.

**Clear** empties the form.

### Payment instructions and copying them into an email

The section **Payment instructions for registrants** shows the finished payment instructions. They have a payment button for MobilePay and the details for a bank transfer. The default template is in Finnish and English.

1. Choose **Copy instructions**.
2. Paste the instructions into an email. The formatting, the payment button and the bank details are kept.

Choose **Text** to see the same instructions as plain text, for example for a messaging app. **Edit template** takes you to the settings of the [payment instruction template](#payment-instruction-template).

### Saving a link and opening it again

The saved links are at the bottom of the page under **Saved links**. The list is kept only on this computer.

In the list, the name of an event’s link and its **Start**, **Due date** and **Status** come from the event. If you change the event in Standard references, the list changes too. The status is **Checked** when the event has been marked as checked in Payment tracking. Otherwise the status is empty.

A link moved from an earlier version can have a second name in small print below its name. It is the old name of the link, if that was different from the name of the event.

When you save the same link again for the same event or reference, it moves to the top of the list. It is not added a second time.

Each row has three buttons:

- **Copy link**
- **Open in the form**: fills in the form with the details of the link, so that you can make a similar link again or change it
- **Delete**. If you deleted a link by accident, choose **Undo** in the notification. Deleting a link does not delete the event or its decisions.

## Standard references

In Standard references (*Vakioviitteet* in Finnish) you keep a list of the standard references in your bookkeeping and of the events you collect payments for. Open Standard references from the start menu.

![The Standard references page, with the events listed below their standard references](../public/ohje/en/vakioviitteet.png)

- **A standard reference** (*vakioviite*) is a number given by your accounting software (for example Kitsas, a Finnish program for associations). It travels as the message of the payment and tells what the payment is for. The app does not make up references. You create them in your accounting software.
- **An event** is one occasion that you collect payments for, for example Christmas party 2027. It has a name, a start date and a due date, and it belongs to one standard reference.

The standard references are in number order. Below each one are its events, the newest first. Beside an event you see the dates, the number of links and the status **Open** or **Checked**. You cannot change the status here, only in [Payment tracking](#payment-tracking).

A standard reference can also have no events, for example for membership fees. Then you make the payment links directly for the standard reference, and beside it you see for example “No events · 2 links”.

### Adding a standard reference and an event

1. Choose **New standard reference**. Type the number from your accounting software and give it a name, for example Christmas party. The app checks the check digit. That is the last digit of the number, and it reveals typing mistakes.
2. Choose **New event** beside the standard reference. Give the name, the start date and the due date. The start date is the day you send the payment instructions. The due date is optional, but without it you cannot check the event in Payment tracking.
3. Choose **Make payment link** beside the event. Payment links opens, and the event is already chosen. If you were in the middle of filling in the form, its other details are kept.

If the standard reference already has links without an event, you can attach them to its first event with a box, for example **Attach the reference’s 2 links to this event**. If you do not attach them, you see for example “Also 2 links without an event.” beside the standard reference.

### The same standard reference next year

You can use the same standard reference every year. Add a new event to it then. Do not change the old one. This keeps last year’s prices, links and status.

The start date tells which event a payment belongs to. So give as the start date the day you send the new links. Payments that arrive before it still belong to the previous event. Two events of the same standard reference cannot start on the same day.

Check the previous event in Payment tracking before the new one. See [The same standard reference in several years](#the-same-standard-reference-in-several-years).

### Making changes

- **An event:** choose **Edit** beside the event. You can change the name and the dates even when the event is checked. If the event was moved from an old version without a start date, the app asks for it now. You cannot change the standard reference when the event has links.
- **A standard reference:** choose **Edit** beside the standard reference. You can always change the name. You can change the number only when the standard reference has no events and no links.

Payment links that you have already sent do not change when you change a name or a date.

### Archiving

Archive a standard reference that you no longer use: choose **Edit** and then **Archive**. It moves to the section **Archived** at the bottom of the page, and it is no longer shown when you choose what a payment link is for. Payment tracking still recognises its payments.

To use the standard reference again, open the section **Archived** and choose **Edit** and then **Restore**.

### Deleting

- **An event:** choose **Delete** beside the event. This also deletes the event’s links, its decisions in Payment tracking, the IDs of its used payments, its collection cases and the column mapping of its registrations. The app tells you the numbers and asks you to confirm first. The deletion cannot be undone.
- **A standard reference:** choose **Edit** and then **Delete**. You can delete only a standard reference that has no events and no links. You can archive the others.

Deleting an event does not cancel the links you have already sent. People can still pay with them.

## Bookkeeping

The Bookkeeping tool (*Kirjanpito* in Finnish) does the mechanical part of the month’s MobilePay bookkeeping. You need two things:

- the month’s **bank statement from OP** as a CSV file (*tiliote*, the list of transactions on the account)
- the **MobilePay reports** as CSV files.

A CSV file is a plain text file with one row on each line. From these files the app makes:

- a bank statement without the MobilePay settlements, ready to be imported into your accounting software
- the voucher lines for each sales point (*myyntipaikka*), which you book by hand
- the voucher attachment for each sales point
- a reconciliation of every settlement. A settlement (*tilitys*) is one payment from MobilePay to your bank account.

The files are not saved. The app forgets them when you leave Bookkeeping (visiting the guide does not clear them).

Below is the work of one month, step by step.

### 1. Download the bank statement from OP

1. Log in to OP’s online bank and open the transactions (*tapahtumat*) of the association’s bank account.
2. Choose the whole month as the period.
3. Download the transactions as a CSV file.

**Do not open the file in Excel and save it.** Excel changes dates, amounts and references. Use the file as it is, as the raw file. If you want to look at it, open a copy and do not save it.

### 2. Download the reports from MobilePay

1. Log in to the MobilePay business portal (*yritysportaali*) and download the settlement report (*tilitysraportti*) of the sales points in CSV format.
2. **Choose a wide period**, preferably from the beginning of the year to today. The report must start before the first settlement of the month, because the settlement at the beginning of the month includes sales from the last days of the previous month. A period that is too wide does no harm: the other settlements are shown only for information. In January, choose a start in the previous year, for example the beginning of December.
3. **Choose Personal information (*Henkilökohtaiset tiedot*) for the download.** Otherwise the report has no Message column (*Viesti*), which is where the standard reference is, and the sales cannot be divided by reference.
4. Download either **one shared file** with all the sales points, or **one file for each sales point**. Both work, and you can also mix them.

Do not open and save these files in Excel either.

### 3. Drop the files into the app

Open Bookkeeping from the start menu. Drop the bank statement and the reports in the box **Drop the CSV files here**, or choose them with the button **Choose files**. You can add the files one at a time or all at once.

![The file list, with a bank statement and a report that have been read](../public/ohje/en/kirjanpito-tiedostot.png)

The app recognises the type of a file from its columns, not from its name. For each file, the file list shows:

- **Read** (green): the file is in use. After it you see the type of the file, the number of rows and the period of the booking dates, and for reports also the sales points.
- **Not used** (red): the file is not used. The reason is shown below the file. See [Messages and how to fix them](#messages-and-how-to-fix-them).

There can be one bank statement at a time. Remove a file with the bin icon. **Clear** removes all the files. The results are calculated again every time you add or remove a file.

### 4. Read the results

The results are shown below the file list. Read them from top to bottom.

![The summary, where all the settlements match](../public/ohje/en/kirjanpito-yhteenveto.png)

**Summary** tells you what the app did:

- **Transactions on the statement:** the first and the last booking date on the bank statement. It often starts some days after the first day of the month. That is normal.
- **Rows in total**, **To be removed (MobilePay)** and **Left on the statement**.
- The statuses of the settlements, for example “10 match”. All of them should match.
- **Please note** (grey box): information that needs no action. For example, “2 settlements from other months, no effect.” is normal when the period of the report is wide.
- **Check before booking** (yellow box): things to look at when you book. The refund in the picture and the two rows that “have not been settled yet” are normal. A refund is booked on its own line, and the rows that have not been settled will be on the next month’s bank statement.
- **The cleaned statement and the voucher lines cannot be downloaded** (red box) is shown only when something blocks the download. The box tells you the reason and how to fix it.
- **Print** prints the summary and the results. The printout does not show the names or messages of the payers.

Every message is explained in [Messages and how to fix them](#messages-and-how-to-fix-them).

**Reconciliation** is a table of every MobilePay row on the bank statement. It shows OP’s booking date, the sales point, the settlement period, the amount on the bank statement, the amount in the report, the difference and the status. The statuses are explained in [Statuses of the reconciliation](#statuses-of-the-reconciliation). Below the table there can also be the settlements from other months (a list that you can open), the rows that have not been settled yet, and the unrecognised rows.

**Totals by sales point** has a card for each sales point that has settlements on this bank statement:

![The card of the kiosk: totals and voucher lines](../public/ohje/en/kirjanpito-myyntipaikka.png)

- **Gross sales**, **Refunds**, **Fees**, any other rows, **Net** and **Settlements**. Gross sales are the sales before the fees. Net is the money that reached the bank.
- **Voucher lines**, from which you book the voucher (see [step 6](#6-book-the-vouchers-and-attach-the-attachments)).
- **Sales by reference**, if at least one payment has a valid standard reference: the gross sales and the number of payments for each reference, and the row **Without a reference**. Choose **Without a reference – show payments** to see those payments with their dates and messages.
- **Refunds**: each refund with its date and message.
- **Download voucher attachment**.

There is a copy button beside every figure. It copies the figure in the form `1234,50`, which you can paste into your accounting software.

At the end of the page is a line that compares the totals, for example “Net for the month 1 520,40 € = 1 520,40 €. Total of the MobilePay rows on the bank statement: 1 520,40 €.” The figures are always the same when the download is allowed.

### 5. Download the cleaned statement and import it into the bookkeeping

1. Choose **Download cleaned statement** in the summary. Below the button you see how many MobilePay rows were removed and how many rows were left.
2. The name of the file is the original name with the ending `-ilman-mobilepay.csv` (*ilman* means “without”), for example `tiliote-ilman-mobilepay.csv`. Choose where to save it.
3. Import the file into your accounting software (for example Kitsas) in the same way as an ordinary bank statement.

The other rows of the cleaned statement are exactly the same as in the original. Only the MobilePay settlements have been removed.

### 6. Book the vouchers and attach the attachments

Book one voucher (*tosite*) in your accounting software from the card of each sales point. In Kitsas, use for example the voucher type *Tuonti* (import) or *Muistiotosite* (a voucher that you write yourself). Book the voucher lines as they are. Every line is either a debit (*debet*) or a credit (*kredit*). These are the two sides of a voucher, and their totals must be the same.

| Line | Side | What it is |
|---|---|---|
| Bank | debit | The net amount, which is the money that reached the bank. It is usually booked to the bank account. |
| MobilePay fees | debit | MobilePay’s fees. Book them to an expense account that the person who keeps the books chooses, for example service charges. |
| Sales, reference `<reference>` | credit | The gross sales of the standard reference. The reference tells you which event or account the sales belong to. |
| Sales without a reference | credit | Payments that have no valid standard reference. The line is there only when the sales of the sales point are divided by reference. Allocate them yourself. |
| Sales | credit | All the gross sales, when the sales of the sales point are not divided by reference. |
| Refund `<date>` | debit | A payment returned to a customer. It has the note “choose the account in Kitsas”: book it to the same account and the same project as the original sale. |
| another row type | debit or credit | For example a balance top-up (*Laskutettu saldon korotus*), a credit note (*Hyvityslasku*) or a correction (*Korjaus*). It has the note “choose the account in Kitsas”: choose the account yourself. |

Refunds and other row types have the same names as in the report. If your report is in Finnish, the refund line is called *Hyvitys*.

Below the voucher lines you see **Total (debit = credit)**. The voucher always balances.

**Type the lines in the language of your association’s books.** The auditor and the next treasurer read them too. If the books are in Finnish, you can use these words:

| In the app | In Finnish |
|---|---|
| Bank | Pankki |
| MobilePay fees | MobilePay-palkkiot |
| Sales, reference 1834 | Myynti, viite 1834 |
| Sales without a reference | Myynti ilman viitettä |
| Sales | Myynti |
| Refund | Hyvitys |

Choose the date and the accounts of the voucher according to the practice of your association. The app does not know your chart of accounts, which is the list of all the accounts in the books.

**Voucher attachment:** choose **Download voucher attachment** on the card and attach the file to the voucher. The attachment has a name like `MobilePay_12345_2026-12-02_2026-12-28.csv`. It has the original rows of MobilePay’s report for exactly the settlements that are on this bank statement. The totals of the attachment match the voucher lines. The attachment contains payers’ names, so keep it only as an attachment in the bookkeeping.

### 7. What is left for you to do

The app does not do these:

- **Accounts and projects:** you choose them in your accounting software. A project (*projekti* or *kohde*) gathers the income and costs of one event.
- **Payments without a reference, and refunds:** look in the lists on the card to see which event they belong to, and book them accordingly.
- **Checking the balance of the bank account:** when the bank statement and the vouchers have been booked, the balance of the bank account in the books must be the same as the bank’s balance at the end of the month.

### Bookkeeping by hand

This is how you do a month without the app. Do this also when the app’s result looks strange.

1. **Remove the MobilePay rows from the bank statement.** Open a copy of the bank statement in a spreadsheet program and delete the rows whose payer (*Saaja/Maksaja*) is Vipps MobilePay and whose explanation (*Selitys*) is *viitesiirto*, a bank transfer with a reference. Work out the number and the total of the rows you deleted.
2. **Limit the report.** In MobilePay’s report, find the settlements that are on the bank statement (row type *Payout scheduled*, in Finnish *Maksu suunniteltu*). A settlement includes all the rows of the sales point after the previous settlement.
3. **Calculate the totals for each sales point:** gross sales (*Capture*, in Finnish *Toteutunut*), refunds (*Refund*, *Hyvitys*), fees (*Fees retained*, *Palkkiot vähennetty*) and net.
4. **Divide the sales by reference** according to the standard reference in the Message column (*Viesti*) of the payments.
5. **Book a voucher** for each sales point: bank debit, fees debit, sales credit.
6. **Reconcile:** the total of the bank lines of the vouchers = the total of the rows deleted from the bank statement. Finally, the balance of the bank account = the bank’s balance at the end of the month.

## Payment tracking

Payment tracking (*Maksuvalvonta* in Finnish) checks which of the people who registered for an event have paid. This guide calls these people registrants. The tool compares the registrations from Microsoft Forms with the MobilePay payments and with the bank transfers that have arrived in the OP account. For each event it tells you:

- who has paid
- who has not paid, with their email addresses ready to be copied
- which payments you need to confirm
- who has paid without registering
- whose payment is too small or too large.

You need:

- **an event** that has a due date in Standard references and at least one saved payment link
- **the MobilePay report** as a CSV file
- **the OP bank statement** (*tiliote*) as a CSV file (optional, but bank transfers are not checked without it)
- the **registrations** of the event from Forms as an Excel file (.xlsx) or a CSV file.

**Payment tracking does not guess.** It matches a payment to a registrant by itself only when the payment has the reference of the event and the name of the payer matches one registrant and nobody else. Everything else is shown as a suggestion or in a list, and you decide.

The files are not saved. The app forgets them when you leave Payment tracking. Opening the user guide or [Collection](#collection) does not clear them. The app remembers only the decisions you made by hand, the column mapping of the registrations, the IDs of some used payments (without names), and the people you move to Collection. The decisions are deleted when you mark the event as checked. The people moved to Collection stay until you close their cases. See [Privacy](#privacy).

Below is the work step by step.

### The events come from Standard references

The list in Payment tracking is the same as the events on the page [Standard references](#standard-references):

- **the name, the start date and the due date** are the ones you gave the event
- **the prices** are the amounts of the event’s saved links, for example 15,00 € / 20,00 €.

If something is wrong, correct it in Standard references or Payment links. Links that have no event are not shown in the list.

### The same standard reference in several years

The same standard reference can have an event every year. The payment shows only the reference, so the app works out the event from the date of the payment: the payment belongs to the event during whose period it arrived. The period of an event starts on its start date and ends when the next event of the same standard reference starts.

Example: Christmas party 2026 starts on 1.11.2026 and Christmas party 2027 starts on 1.11.2027. A payment that arrives in October 2027 belongs to the 2026 event, and a payment that arrives in November 2027 belongs to the 2027 event.

Even so, somebody may pay for last year’s ticket late, when the new event has already started. So the app does not match a payment by itself if it can belong somewhere else. It makes a suggestion and tells you the reason:

- “The same reference has an open event, …”: the earlier event has not been checked yet, so the payment can be a late payment for it.
- “The payment came during the period of the event ….”: the date of the payment fits another event, but the name of the payer fits this one.
- “The payment is already linked to the event ….”: you have already decided about the payment in another event.
- “The payment came to a sales point that is not in the links of the event ….”: the payer may have used the link of another event.
- “The reference also has links without an event. …”: the payment may have come from a link that does not belong to any event.

What to do in each situation is explained in [Results and amounts](#results-and-amounts).

**How to manage with the least work:**

- Check the oldest event first and mark it as checked. After that it no longer prevents the app from matching the next year’s payments.
- If you are not going to check an old event, choose **Close without checking** beside it.
- Choose for the same check all the open events of the same standard reference whose due date has passed.

### 1. Choose the events

Open Payment tracking from the start menu. In the section **1. Choose the events** the events are in two groups:

- **Unchecked:** by due date, the oldest first. Beside each event you see the name, the reference, the prices and the period from the start date to the due date. If the same standard reference has several events, the dates are after the name.
- **Checked:** the events that you have marked as checked. The group is closed at first. The button **Reopen** returns an event to the unchecked ones.

Tick the boxes of the events that you want to check. You can choose several events at the same time. You can choose only an event whose due date has passed and that has at least one payment link. Beside the others you see the reason, for example “The due date has not passed yet.”

**Close without checking** moves an event to the checked ones without going through the payments. You do not need files, links or a due date for it. Use it when you have checked the event somewhere else, or when you are not going to check it at all. The app asks you to confirm first, because the saved decisions of the event are deleted. If the results of the event are on the page, the question also tells you how many unpaid or underpaid registrants are not in Collection. See [step 8](#8-mark-the-event-as-checked).

![Payment tracking: two events chosen, and the download instructions](../public/ohje/en/taxman-valinta.png)

**Choose at the same time all the events whose due date has passed.** Then a payment that has the reference of the wrong event, or no reference at all, finds the right registrant. See [How Payment tracking works out who paid](#how-payment-tracking-works-out-who-paid).

### 2. Download the files

The section **2. Download the files** tells you which period to download the files for. The period starts on the earliest start date of the chosen events and ends today.

1. **MobilePay:** log in to the MobilePay business portal (*yritysportaali*) and download the report of the sales points (*myyntipaikka*) named in the instructions, in CSV format, for this period. **Choose Personal information (*Henkilökohtaiset tiedot*) for the download.** Otherwise the payer’s name and the message are missing from the report. The instructions name the sales point for event sales (see [The Payment tracking section](#the-payment-tracking-section)) and also every sales point that the standard references of the chosen events have links to, including the links of other years. Download the report of each one. Otherwise some of the payments may be missing.
2. **OP:** download the transactions (*tapahtumat*) of the account as a CSV file for the same period. The bank statement is optional, but bank transfers are not checked without it, and those who paid by bank transfer are shown as unpaid.
3. **Registrations:** open the form of the event in Microsoft Forms and download the responses as an Excel file (on the tab **Responses**, choose **Open in Excel**). Use the file as it is. A CSV file is fine too.

A longer period does no harm, so you can use the same reports and bank statements as in the Bookkeeping tool, if they cover the period. Do not open and save the files from MobilePay or OP in Excel.

At the end of the instructions it says: “Today’s payments may still be missing, and bank transfers usually appear in OP on the next banking day. If you are still waiting for payments, run the check again later.”

### 3. Drop the files

The section **3. Drop the files here** has two kinds of boxes for the files:

- **Drop the OP and MobilePay CSV files here:** the MobilePay reports and the OP bank statements. The app recognises the type of a file from its columns, in the same way as the Bookkeeping tool. Unlike in the Bookkeeping tool, there can be several bank statements and reports. Duplicate rows are counted only once.
- **`<event>`: Registrations:** each chosen event has its own box. Drop that event’s Forms export there (.xlsx or .csv). **Change file** replaces the file.

For each payment file, the file list shows **Read** or **Not used**, the type, the number of rows and the period of the booking dates. If you drop a file that is not an OP bank statement or a MobilePay report, it is shown in the list as Not used, and the reason is below it, for example “Unknown file”. A wrong registration file, for example an old .xls file, gets the message “The registration file could not be read.” If the rows of a file cover a clearly shorter time than the period, there is a note below the file. Remove a file with the bin icon. **Clear** removes all the files but keeps the chosen events and the decisions.

The results are calculated again every time you add or remove a file or change the column mapping.

### 4. Map the columns of the registrations

Mapping means telling the app what each column of the registration file contains. When you drop a registration file, a table of its columns appears below it. For each column you see the heading, the first three values and the **Role**. The role tells what the column contains:

| Role | What the column contains |
|---|---|
| Ignore | Information that is not needed, for example the start and completion time. |
| Email | The registrant’s email address. There can be several of these columns. The first one that is filled in is used, and the value “anonymous” is skipped. |
| Name, source 1–3 | The registrant’s name. You can combine several columns in the same source, for example the first names and the surname. Different sources are alternative names of the same person, for example the name used to sign in (source 1) and the name the person typed (source 2). The matching uses the one that fits best. The value “anonymous” (an anonymous response) is skipped, so the name is then the one the person typed. |
| Price category | An answer that the price of the ticket depends on, for example membership. |
| Payer’s name | A field where the registrant types the name of the payer, if somebody else pays for the ticket. |
| ID | The response number in Forms. It is used to identify the registrant if there is no email address. |

The app suggests the roles from the headings of the columns. It suggests Price category only for a column whose answers contain a price of the event and that has at most 12 different answers. The sign-in columns of Forms have “(sign-in)” after them. Check the suggestions and correct them if needed.

![Mapping the registrations: columns, roles, prices and preview](../public/ohje/en/taxman-mappays.png)

**Price category:** if the event has more than one price, give the role Price category to the column whose answer decides the price. Below it you get a row for each answer, where you type the amount. If there are several price category columns, their amounts are added together, for example a basic price and an optional extra. If the event has only one price, no price category is needed, and everybody is expected to pay that price.

- **Suggested amounts:** if the answer contains a price of the event (for example “Member (15 €)”), the app fills it in as the amount, and beside the amount it says **suggestion**. The suggestion is only a guess from the text of the answer.
- **Confirm amounts:** check the amounts and choose **Confirm amounts**. Before that, the payments of the event are not checked, and the card of the event says “Check the amounts of the price categories and confirm them. The payments are then checked.” Only the button confirms the amounts. When you type or change an amount, it is your own amount, and the suggestion mark on that row disappears, but the suggestions on the other rows still wait for you to confirm them. After you confirm, the suggestion marks disappear. When every answer has an amount, it says “Amounts confirmed.” below the prices. If an amount is missing, the note above the preview tells you. If you give a column the role Price category or take it away, you need to confirm the amounts again.
- **Blank answer:** a blank answer (the row “(blank)”) has no default amount. If, for example, leaving the optional extra blank means that nothing is paid for it, type 0 as the amount of the blank answer. Earlier versions of the app gave a blank answer 0 € automatically. A 0 € saved in that way is removed, so type 0 again if it is correct.
- **Missing amount:** if an answer has no amount, the amount of these registrants is not checked (Amount not checked), and above the preview there is the note “The price category “`<answer>`” has no amount.” The app never assumes that a missing amount is zero.

**Preview** shows the registrants with their names, email addresses and expected amounts (the first 50). Above it are any notes, for example about a registrant without a name. They are explained in [Registrations and column mapping](#registrations-and-column-mapping).

The payments are checked when at least one column has a name role and, if the event has more than one price, one column has the role Price category and the amounts of the price categories have been confirmed.

**The column mapping is saved for the event** when you change it. When you drop the file of the same event again later, the roles, the amounts and the confirmation are ready. If the file has new columns, the app suggests roles for them. Of the answers in a price category, only those with an amount are saved, so other answers (for example names in a column chosen by mistake) are not kept.

**Save as a template:** if you use the same form for other events too, type a name in **Template name** and choose **Save**. The template has only the headings and roles of the columns. It has no amounts and no answers, because the prices vary between events. When you drop the form of a new event that has all the columns of the template, the app uses the template and tells you so. The templates are in the settings, and they are included when you export the data to a file.

### 5. Read the results

When a payment file and the registrations of the event have been added and the roles have been chosen, each chosen event gets its own card. Above the cards are the notes about the whole run, for example if the OP bank statement is missing, and a warning if the same payment has been decided in several events (see [step 6](#6-make-the-decisions)).

![The card of an event: the summary, the suggestions and the unpaid registrants, one of whom is already in Collection](../public/ohje/en/taxman-tulokset.png)

**The summary** is at the top of the card:

- **Expected:** the total of the registrants’ expected amounts, and the number of registrants. Registrants marked as resolved are not included in the total.
- **Received:** the total of the payments matched to registrants, plus the total of the payments in the list Paid without registering when the payment has the reference of this event. If the same standard reference has several events, a payment is counted only in the event during whose period it arrived, unless you link it to another event yourself.
  Received is divided into the rows **MobilePay with a reference**, **MobilePay without a reference** and **Bank transfers**, with the number of payments. MobilePay without a reference means payments that do not have the reference of this event.
  Below them you see, when needed, the payments that are not included in the amount received: “Also with the references of several events, `<number>` payments: `<amount>` €” and “Also marked as resolved, `<number>` payments: `<amount>` €”.
- Collection cases that you should check: “`<number>` people who have paid still have an open collection case.”, “`<number>` people who have paid may have an open collection case. Check in Collection.” and “`<number>` collection cases are not found in the registrations. Check them in Collection.” These rows are shown only when needed.
- The numbers: paid, to confirm, unpaid, without registering and amounts that differ.

**Received does not include** these (the number and total of the last two are shown on the rows that start with Also):

- **suggestions that you have not accepted yet**
- **payments that have the references of more than one event.** They are shown in the list Paid without registering of each of those events, but they are not counted in the amount received of any event, so that the same money is not shown twice
- **payments marked as resolved.** They are shown in the list Resolved. If you have marked a registrant as resolved, the payments matched to that person are counted, however.

Take these into account when you compare the amount received with the sales of the event’s project in the bookkeeping. The card also says: “In “Sales by reference” in Bookkeeping, MobilePay payments whose message has more than the reference are on the row “Without a reference”.” Payment tracking finds the reference also in a message that has other text (for example “1834 Matti Meikäläinen”). The Bookkeeping tool, on the other hand, counts a sale for a reference only when the whole message is the reference. So the total of the same reference can be smaller in Sales by reference in the Bookkeeping tool. The difference is in the books on the line Sales without a reference.

There is a copy button beside every amount. It copies the figure in the form `1234,50`.

Below the summary are the lists:

| List | What it contains |
|---|---|
| Suggestions to confirm | Payments that the app suggests for somebody but does not match by itself: the level (column **Match**: Certain or Likely; the weak ones are in their own group, Weak suggestions), the payer, the suggested registrant, the message, the amount, the date, the channel and the reason. |
| Rejected suggestions | Payments whose suggestion you rejected in this event and that are not in the other lists of the card or in the list of payments without a reference, for example because they are a suggestion in another event. |
| Unpaid | Registrants with no payment matched to them: the name, the email address and the expected amount. |
| Paid without registering | Payments that have the reference of the event, but the payer’s name does not match any registrant, for example a ticket that was sold on. |
| Amounts that differ | Registrants whose payments do not match the expected amount: Underpaid, Paid twice, Several tickets?, Overpaid or Amount not checked. |
| Resolved | The payments and registrants that you have marked as resolved, with their notes. |
| Paid | Registrants whose payments match the expected amount. The list is closed at first. Beside each payment it says whether it was matched automatically or by decision. Beside an automatic payment is **Not for this person**. |

**The row of a person who is in Collection** has a mark and the link **Open in Collection**, which takes you to that person’s case in [Collection](#collection):

- **“In Collection · 15,00 € · last contact 12.1.2027”** or **“In Collection · 15,00 € · no contact”:** the amount of the case and the last contact.
- **“In Collection 15,00 € · now missing 10,00 €”:** the missing amount is different from the amount of the case, for example because part of it has been paid. **Update amount in Collection** changes the case to the amount that is missing now. The app does not change it by itself, because you may have made the amount smaller, for example because of a cash payment.
- **“The collection case is still open.”:** the person has paid or has been marked as resolved, or the person’s payment needs to be checked for another reason. Close the case in Collection if you are no longer waiting for the payment.

If a registrant has an email address, the app connects a case to that person only when the name is the same too. If this is not certain, the row says “The same email address has an open collection case. Check it in Collection.” This can happen when two people have the same email address, or when a name has been corrected in the registration file after the move. See [Results and amounts](#results-and-amounts).

If a registrant has no email address, the case is connected by the response number in Forms, and correcting the name does no harm. If there is no response number either, the app recognises the person only by name. When the name is corrected, the app no longer finds the case: the card says “1 collection case is not found in the registrations. Check it in Collection.”, and the row has **Move to Collection** again. **Then look in Collection to see whether the person already has a case, before you move that person or the whole list.** Otherwise the person gets a second case for the same payment.

Below the cards there can also be the list **Payments without a reference that match no registrant**. It has the payments that have none of the standard references in your list and for which the app did not find a registrant in any of the chosen events:

- the MobilePay payments of the sales point for event sales, from the period of the events
- the bank transfers whose amount is the price of one of the chosen events, or a multiple of it, and that were made during the period of that event.

The column **Channel** says MobilePay or Bank transfer. You can link a payment from either channel to a registrant, or mark it as resolved, in the same way.

### How Payment tracking works out who paid

**The reference.** The app looks for a standard reference in the message of a MobilePay payment, and in the reference and the message of a bank transfer. The message can have other text too: “1834”, “18 34”, “1834 Matti Meikäläinen” and “Pikkujoulut 1834” all find the reference 1834 (*Pikkujoulut* means Christmas party). Only numbers that are in the list [Standard references](#standard-references) count as a reference, including the archived ones. So, for example, a phone number or an amount does not look like a reference.

**The name.** The app compares the registrant’s name separately with the payer’s name and with the name in the message of the payment, and the better match decides. If the column mapping has a Payer’s name column, it is compared with the payer’s name. Capital and small letters, the letters ä and ö, the order of the words and extra words in the payer’s name do not matter: “Matti Meikäläinen”, “MEIKÄLÄINEN MATTI” and “Matti Olavi Meikalainen” are the same name. Each match has a level:

| Level | When |
|---|---|
| Certain | The registrant’s name has at least two words, and every one of them is found in the payer’s name. |
| Likely | All the words except one are found, and that one differs by one letter or has been shortened (for example Jere and Jeremias). |
| Weak | Only part of the name matches, for example the surname. |

**The app matches a payment by itself** only when all of these are true:

- the payment has the reference of this event and no other standard references
- the payment cannot belong to another event or link of the same standard reference (see [The same standard reference in several years](#the-same-standard-reference-in-several-years))
- you have not already linked the payment to an event that you did not choose now, or marked it as resolved there
- the level is Certain
- only one registrant is at the level Certain, when those who have already paid their whole amount are left out. If everybody at the best level has already paid the full amount, a single match is still made automatically, and it is shown in Amounts that differ with the status Paid twice.
- the payment is not a refund
- you have not rejected the suggestion for this payment in this event.

Everything else is **a suggestion**, which you accept or reject:

- Likely and Weak are always suggestions.
- If two registrants match equally well (for example brothers or sisters), the suggestion has both of them and the reason “Two equally good options.” If the amount of the payment fits only one of the missing amounts, the suggestion has only that person, but you still need to accept it.
- When you have rejected the suggestion for a payment, the app no longer matches that payment by itself in that event.

**Payments without a reference** are always suggestions:

- **MobilePay:** a payment without a reference to the sales point for event sales is compared with those registrants of the chosen events who have not yet paid their whole amount and have not been marked as resolved. The payment is included only if it was made between the start date of the event and today. If no suitable registrant is found, the payment is in the list Payments without a reference that match no registrant. If the payment fits a registrant in more than one event, it is shown as a suggestion in all of them. When you accept it in one, it disappears from the others.
- **Bank transfer:** a bank transfer without a reference is included only if its amount is the price of the event or a multiple of it, and it was made between the start date of the event and today. If the payer’s name matches a registrant, it is a suggestion. Otherwise it is in the list Payments without a reference that match no registrant. Other bank transfers are not shown, because many other payments come to the account too.

**The wrong reference.** Say that a payment has the reference of event A, but the payer’s name does not match any registrant of A. If the name matches a registrant of event B, chosen at the same time (at least Likely), the payment is suggested for B with the reason “The payment has the reference of the event A.” If you reject the suggestion, the payment returns to A’s list Paid without registering.

**Events that were not chosen.** MobilePay payments that belong to an event you did not choose are skipped. Their number is shown above the results. An exception: if you have chosen an earlier event of the same standard reference, and the payer’s name fits somebody there who has not paid yet, the payment is shown there as a suggestion.

**Payments decided in another event.** If you have already linked a payment to an event that you did not choose now, or marked it as resolved there, the app does not match it anywhere else by itself. If the payer matches a registrant of a chosen event, the payment is a suggestion with the reason “The payment is already linked to the event ….”. Otherwise the payment is not counted in the amount received of the chosen event, but it is included in the number of payments for events that were not chosen. There are two exceptions: a payment without a reference stays in the list of payments without a reference, and a payment with the references of more than one event is still shown in the events of its other references. If you link such a payment again, the earlier decision is removed.

The same applies to a payment that you have linked to another chosen event, if the registrations of that event have not been added yet or the payer is not in them: the payment is only a suggestion that tells you about the earlier decision.

**Missing registrations.** If the same standard reference has several events, and the registrations of a chosen event are missing or not ready, its payments cannot be compared. Their number is also shown above the results. Finish the column mapping before you send reminders.

**Payments that have already been used.** When you link to an event a payment that arrived during another event, that has no reference, or that has the wrong reference, the app remembers the payment even after you have marked the event as checked. This way the same payment is not counted again in another event. Above the results you see how many payments like this were left out and in which events they have been used.

**The amount.** The total of the payments matched to a registrant is compared with the expected amount. One registrant can have several payments. If the expected amount is 0 €, the registrant is shown as paid. Differences are shown in the list Amounts that differ ([Results and amounts](#results-and-amounts)). Refunds are not matched automatically. If you link a refund to a registrant, it reduces the amount paid.

### 6. Make the decisions

Go through the lists from top to bottom:

| Button | Where | What happens |
|---|---|---|
| Accept | Suggestions to confirm | The payment is matched to the suggested registrant. If there are several options, choose the right one with the button **Accept: `<name>`**. |
| Reject | Suggestions to confirm | The suggestion is rejected. A payment with the reference of the event returns to the list Paid without registering, and a payment without a reference (MobilePay or bank transfer) returns to the list of payments without a reference, unless it is suggested in another event. A payment that arrived during another event returns to the payments of that event. If the payment is not in the other lists of this card or in the list of payments without a reference, it is shown in the list Rejected suggestions. |
| Link to a registrant… | Paid without registering, and the list of payments without a reference | Choose a registrant and **Link**. The payment is matched to that person, for example when somebody has paid for another registrant’s ticket. The menu has the registrants of all the chosen events, event by event, so you can also link the payment to a registrant of another event. The decision is saved in the decisions of that event. |
| Mark as resolved… (payment) | Paid without registering, and the list of payments without a reference | Type a note and choose **Save** (or press Enter). The payment moves to the list Resolved. |
| Mark as resolved… (registrant) | Unpaid and Amounts that differ | Type a note, for example “paid together with Matti”. The registrant is removed from the unpaid ones and from the email list, and the amount expected from that person is not counted. Payments without a reference are no longer suggested for that person. |
| Not for this person | Paid and Amounts that differ (a payment matched automatically) | The app no longer matches the payment by itself in this event. The payment becomes a suggestion for another registrant or, if there are no others, moves to the list Paid without registering or Rejected suggestions. The payment is removed from the registrant’s payments. You can undo this with the button **Undo** beside “Rejected suggestion”. |
| Undo | Paid and Amounts that differ (a payment matched by decision), Resolved, and the mark “Rejected suggestion” of a rejected suggestion | Undoes the decision. |

Each decision is saved at once, and the results are calculated again. So you can stop in the middle of a check and continue later: drop the files again, and the decisions are still in force. A decision is about a certain payment and a certain registrant, so it stays in force even if you download the files for a different period.

**Group payment:** if one person has paid for several tickets, match the payment to that person and mark the others as resolved with a note. Beside the payer it then says “Several tickets?”, which is correct.

**Delete saved decisions** at the top of the card deletes all the decisions of the event after you confirm. **Clear** does not delete decisions.

**The same payment in two events:** a payment can belong to only one event. When you link a payment or mark it as resolved, the app removes the earlier link or resolved mark of the same payment from other events. If the saved decisions still have the same payment in more than one event, there is a warning above the cards: “The same payment has been decided in several events (`<events>`). It is counted in the event `<event>`. Delete the extra decision.” The warning also shows the payer, the amount, the date and the channel.

- If the payment belongs to the event it is counted in, choose the button **Delete extra decision** in the warning. The app first asks “Delete the decision about the payment in the following events: `<events>`? The payment is then counted only in the event `<event>`.” If one of those events is not chosen, the question ends with “The event `<event>` is not chosen, so you cannot see its decision now.” When you choose OK, the decisions about the same payment are deleted from the other events, including those that are not chosen. If you are not sure, cancel, choose that event too, and look at the situation again.
- If the payment belongs to another event, choose **Undo** beside the payment in the event it is counted in now. The decision in the other event then takes effect.

### 7. Copy the emails and messages

Above the list Unpaid are these buttons:

- **Copy emails (BCC):** copies the email addresses of the unpaid registrants, separated by semicolons. Paste them in the BCC field of your email, so that the recipients do not see each other’s addresses. If somebody has no email address, it says below the button who that is.
- **Copy reminder message** and **Copy collection message:** copy the message template filled in with the details of the event: the event, the price, the due date, the reference, the recipient and the account number, and if the event has one price, also the MobilePay link. The message is the same for everybody, so it has no name.
- **Message in the rows: Reminder / Collection** chooses which message the button **Copy message** on the rows copies. The message on a row also has the registrant’s name and the amount that is missing from that person.

The list Amounts that differ has a similar button, **Copy emails of those who paid too little (BCC)**, and the row of an underpaid registrant has **Copy message**. If nobody is unpaid but somebody has paid too little, the buttons for the reminder and collection messages are in this list.

**Copy list** in the list Paid without registering copies the name, amount, date, channel and message separated by tabs, so you can paste them straight into a spreadsheet.

If the OP bank statement has not been added, the app asks before it copies the email addresses of the unpaid registrants, because those who paid by bank transfer are then on the list.

You can edit the message templates in the settings ([The Payment tracking section](#the-payment-tracking-section)). The default templates are in Finnish and English. The reminder asks the person to pay, or to tell you if they have already paid. The collection message points out that by registering, the person agreed to pay for the ticket in any case.

The app does not send messages. Send them from your own email.

**Move to Collection the people whose payment you are still waiting for.** [Collection](#collection) remembers them when the files have been closed and the event has been checked:

- **Move to Collection** on a row moves one unpaid or underpaid registrant.
- **Move all to Collection** in the list Unpaid and **Move those who paid too little to Collection** in Amounts that differ move the whole list. Those who are already in Collection are skipped, and so are the rows that say “The same email address has an open collection case. Check it in Collection.”

The amount of the case is what is missing from the person now. If the expected amount is not known, the person cannot be moved until you give the amount in the column mapping. If the OP bank statement or the MobilePay report is missing, or the event has suggestions to confirm, the app asks first, because somebody on the list may have paid already.

A person who has been moved stays in their list and is still included in the emails and messages that you copy. Visiting Collection does not clear the files.

### 8. Mark the event as checked

When all the payments have been dealt with, choose **Mark as checked** at the top of the card. The app asks: “Mark `<event>` as checked? The event’s saved decisions (`<number>`) are deleted.”

If somebody would be forgotten, the question also ends with: “`<number>` unpaid or underpaid registrants are not in Collection. Their details are not kept.” If you are still waiting for their payments, cancel and [move them to Collection](#7-copy-the-emails-and-messages). The number also includes those whose row tells you to check in Collection.

When you confirm:

- the status of the event becomes Checked, and this is also shown in Standard references and in the list of saved links
- all the decisions of the event are deleted, including rejections and notes, so that the personal data in them does not stay on the computer
- the event moves to the group Checked, and it is no longer in the list Payment for in Payment links. If you still need a link for it, choose **Make payment link** in Standard references.

**What the app remembers after the check:**

- **Collection cases.** They stay until you close them in [Collection](#collection), also when you close the event without checking or reopen it.
- **The column mapping.** It has no personal data.
- **The IDs of payments linked from elsewhere.** If you linked to the event, or marked as resolved, a payment that arrived during another event or that did not have only the reference of this event, the app keeps the ID of the payment. Names are not kept. This way, for example, a late payment for last year’s ticket is not used again in this year’s event.

**Close without checking** does the same things without the results. Then the app does not know which payments were from elsewhere, so it keeps the IDs of all the payments that you have linked or marked as resolved.

Mark the event as checked only when you are no longer waiting for payments.

**Reopen** is in the group Checked. It returns the event to the unchecked ones, and the column mapping is still there. **The decisions do not come back.** Make them again if you need them. At the same time the app forgets the IDs it kept for the event, so the same payments can again be suggested for other events. If there are IDs, the app asks you to confirm first.

## Collection

Collection (*Perintä* in Finnish) is your own list of people whose payment you are waiting for. It shows who you have contacted and when, without files and without choosing an event. When the payment has come, you close the case, and its details are deleted. An identifier of the person can stay in Payment tracking, if you choose so (see [When the payment has come](#when-the-payment-has-come)).

One **collection case** is one person, one event and one missing amount. If the same person owes money for two events, there are two cases. Only the people you move there yourself from the results of Payment tracking are on the list. A case stays even when the event is marked as checked.

![The Collection page: one case is waiting for payment, and one person has not been contacted yet](../public/ohje/en/perinta.png)

At the top of the page are the number and the total of the open cases. The cases are in two groups:

- **Waiting for payment:** you have been in contact. The first one is the case whose last contact is the oldest.
- **No contact:** no contact has been recorded yet. The order is by the due date of the event and by name.

Cases with the same email address are one after the other in their group. If they are in different groups, the row says “Also open: `<event>`”.

When you come to the page in the middle of a check in Payment tracking, the files you dropped are kept. Go back to them with the link **Back to Payment tracking**. Visiting the start menu clears them.

### Sending a message and recording the contact

1. Choose **Reminder** or **Collection** from the menu on the row, and then **Copy message**. The message is made from the [message template in the settings](#the-payment-tracking-section) with the person’s name and the amount of the case. Reminder is chosen at first, until you have recorded a reminder or a collection message, and after that Collection. The MobilePay link is included only when the event has one price and the amount of the case is the same.
2. Send the message from your own email. The app does not send anything.
3. Choose **Record contact…**, check the date, choose the type and **Save**. The type is Reminder, Collection or Other, for example a phone call.

**Copying a message does not record a contact,** because the app does not know whether you sent the message.

**Several people at once:** choose the people with the tick boxes on the rows or with **Select all**. **Copy emails (BCC)** at the top of the page copies their addresses for the BCC field of your email, and **Record contact…** records the same contact for all of them. The app forgets the selection when you leave the page.

**A wrong contact:** click the line that lists the contacts, and choose **Delete** beside the wrong one.

### Changing the amount and the note

**Edit** changes the amount and the note of a case. If the person has paid part of it, make the amount smaller, and the case stays open. In the note you can write, for example, “promised to pay on Friday” or a contact detail that is missing.

### When the payment has come

Find the payment in MobilePay or OP. You can copy the name, the amount and the reference with the button beside them. The app does not look for the payment, and it does not close the case for you.

- **Mark as paid:** the payment has come.
- **Waive:** you are no longer waiting for the payment. To waive means to give up the claim.

Both ask you to confirm first, and then delete the case, its contacts and its note. **The deletion cannot be undone.**

If the event has not been checked yet and its registration file is open in Payment tracking, the confirmation has the choice **Also mark as resolved in Payment tracking**:

- **Choose it** when the payment is not in the files, for example when the person paid in cash or when you waive the payment. Otherwise the person is on the list of unpaid registrants again in the next check. When you waive, the box is already ticked.
- **Leave it out** when the payment came with MobilePay or by bank transfer. Payment tracking usually finds it in the next files.

The mark is shown in the list Resolved in Payment tracking, and you can undo it there. It keeps an identifier of the person until you mark the event as checked. The identifier is usually the email address. If there is no email address, it is the response number in Forms or the name.

**When is the choice not shown?** The mark goes to the registrant that the case belongs to in the open file. So the choice is missing if

- the registration file is not open, or its columns or prices are not ready yet
- it is not certain that the case belongs to any registrant in the file
- the event has already been checked
- the person has already been marked as resolved.

If you need the choice, first add the registration file and the payment files of the event in Payment tracking, and go from there to the case with the link **Open in Collection**. The files are forgotten if you go through the start menu. You can also close the case without the choice and mark the person later in Payment tracking with the button **Mark as resolved…**.

If rows of the registration file are deleted or put in a different order after you made the mark, the mark can move to another person who has the same email address. If several registrants have the same email address, the row in the list Resolved says “Several registrants have the same email address. Check that the mark belongs to this person.” Then check that the note “Paid (Collection)” or “Waived” is on the row of the right person. If it is on the wrong row, choose **Undo**.

### When the treasurer changes

Collection cases do not move to the next treasurer in the file that Export data saves. Deal with them or waive them before the change.

If you only change computers and there are open cases, copy the whole database. Then the cases move too (see [Backup and restoring it](#backup-and-restoring-it)).

## Messages and how to fix them

Here are all the messages of the app. The text in quotation marks is exactly what the app shows. Parts such as `<sales point>` vary. When a number is 1, the wording is a little different, for example “1 duplicate row skipped.” In most messages you see the sales point (*myyntipaikka*) as a name and a number, for example “Events (12345)”, when the name is known. Some messages and the reconciliation table show only the number, and the message “have not been settled yet” shows only the name.

There are three kinds of messages:

- **Blocks** (red): you cannot download the cleaned statement, the voucher lines or the attachments until you fix the cause.
- **Warnings** (yellow): the download works, but check the matter before you book.
- **Notes** (grey): information that needs no action.

Blocks concern only the Bookkeeping tool. The messages of Payment tracking are in [Messages in Payment tracking](#messages-in-payment-tracking).

### Messages in the file list

Most of these are shown in the file list, below the file. If the status of the file is Not used, the file is not used.

#### Unknown file

**The app shows:** “Unknown file. An OP bank statement or a MobilePay report was expected. Missing columns: `<columns>`. At first the app looks for the Finnish column names. For a MobilePay report in English, change the names under MobilePay report in Settings → Bookkeeping.” After it is the link “Check the column names in the settings.”

**What it means:** the first line of the file does not have the columns from which the app recognises a bank statement or a report. At first the app knows only the Finnish names of the columns. If you have typed other names in the settings, it looks for those. The missing columns in the message can be those of OP’s bank statement even when the file is a MobilePay report, because the app cannot tell which file it is. Do not change the names under **OP bank statement** because of a MobilePay report. Otherwise the bank statement is not recognised either.

**What to do:**

- Check that you dropped the right file and that it is a CSV file, not an Excel or PDF file.
- If the file has been opened and saved in Excel, download it again from the bank or MobilePay.
- If you downloaded the file in English, see [Files in English](#files-in-english).
- If MobilePay or OP has changed the names of the columns, correct the names in Settings → Bookkeeping. See [The column names have changed](#the-column-names-have-changed).

#### The report has no Message column

**The app shows:** “The report has no Viesti column, so the payments cannot be divided between the standard references. Download the report again from the MobilePay portal and choose Personal information (Henkilökohtaiset tiedot) for the download. If the column has another name in your report, change the name in the settings.” The name of the column is the one in your settings. *Viesti* means message. If you have changed the settings for reports in English, it says Message.

**What it means:** the report was downloaded without the personal information. Then it does not have the messages of the payments, which are the standard references. The message is also shown if the report does have the column, but its name is not the one in the settings.

**What to do:** download the report again from the MobilePay business portal (*yritysportaali*) and choose **Personal information** (*Henkilökohtaiset tiedot*) for the download. Remove the old file from the list and drop the new one. If the report has the column under another name, correct the name in Settings → Bookkeeping (see [Files in English](#files-in-english)).

#### No settlements were found in the report

**The app shows:** “No settlements were found in the report. Row type missing from the settings: `<row types>`. If the report is in English or MobilePay has renamed a row type, enter the names in Settings → Bookkeeping → Row types (MobilePay report).” After it is the link “Check the row types in the settings.” The status of the file is Read.

**What it means:** the app has read the report, but the report has no row that the app recognises as a settlement. The report also has row types that are not in the settings. The message lists them. Probably one of them is the settlement. Until you correct this, the settlements on the bank statement have the status “Not in the reports”, although the report is the right one.

**What to do:**

- Open Settings → Bookkeeping → Row types (MobilePay report) and type the names that the message lists in the right fields, first the row type for the settlement (`Payout scheduled` in English). The names are in the table in [Files in English](#files-in-english). Save the settings and drop the files again.
- Do not download the same report again in the same language. It does not help.
- If the report is so short that it has no settlements yet, the row type in the message can be a new one from MobilePay. In that case see [Unknown row type](#unknown-row-type).

#### A column is missing from the file

**The app shows:** “Column missing from the bank statement: `<column>`.” or “Column missing from the report: `<column>`.”

**What it means:** the file was recognised, but it does not have a column that the calculation needs.

**What to do:** download the file again. If the column has been renamed, correct the name in Settings → Bookkeeping.

#### A value cannot be read

**The app shows:** “The value “`<value>`” in the bank statement column “`<column>`” cannot be read as a date (line `<line>`).” The same message can be about a report (“… in the report column …”) and about an amount (“… cannot be read as an amount …”).

**What it means:** a line of the file has a date or an amount that is not in the expected form. Usually the file has been opened and saved in Excel, or it has been edited by hand.

**What to do:** download the file again from the bank or MobilePay, and do not save it in Excel.

#### Only one bank statement at a time

**The app shows:** “Only one bank statement at a time. Remove one of them.”

When you drop a second bank statement, the app first asks: “Replace the bank statement `<old file>` with the file `<new file>`?” If you accept, the new bank statement replaces the old one.

**What it means:** there are two bank statements in the list. The app handles the bank statement of one month at a time.

**What to do:** remove the extra bank statement with the bin icon.

#### The file could not be read

**The app shows:** “The file could not be read as a CSV file.” or, as a notification, “The file `<file>` could not be read.”

**What it means:** the file is not a CSV file, or it could not be read from the computer.

**What to do:** check that the file is a CSV file and that it opens. Download it again if needed.

#### Add the bank statement or the reports

**The app shows:** “Add the OP bank statement.” or “Add the MobilePay reports.”

**What it means:** the message is shown in the summary. The other type of file is still missing.

**What to do:** drop the missing file.

### Blocks: the files cannot be downloaded

When one of these is in force, the summary has a red box, **“The cleaned statement and the voucher lines cannot be downloaded:”**. The reason is below it. The button Download cleaned statement and the buttons for the attachments do not work, and the cards of the sales points say “The voucher lines cannot be downloaded. See the reason in the summary.” The reconciliation and the totals are still shown, so that you can find out the reason.

![A blocked download, when the report starts in the middle of a settlement period](../public/ohje/en/kirjanpito-estetty.png)

#### The report starts in the middle of a settlement period

**The app shows:** “The report for sales point `<sales point>` starts in the middle of a settlement period, so rows are missing from the settlement of `<date>`. The cleaned statement and the voucher lines cannot be downloaded until you download a report that starts on an earlier date.”

The same information is shown in the grey box “The report starts in the middle of a settlement period:”, as the status “`<number>` waiting for a longer report”, and in the reconciliation table as the status “Report starts mid-period”.

**What it means:** the period of the report starts too late. A settlement on the bank statement includes sales from days before the start of the report. This is not an error in the money.

**What to do:** download a report for the sales point that starts on an earlier date, for example from the beginning of the year. Drop it in the list. You can leave the old report in the list, because duplicate rows are counted only once.

#### A settlement is not in the reports

**The app shows:** “The bank statement has a settlement of `<date>` for sales point `<sales point>` that is not in the reports. Download a report for sales point `<sales point>` that covers this date.”

In the reconciliation table the status is “Not in the reports”, and in the summary “`<number>` without a report”. The table also shows the reference of the row. With it you can find the settlement in the MobilePay portal.

**What it means:** the bank statement has a MobilePay settlement that the app does not find in any of the reports. Either the report of the sales point is missing completely, or the period of the report does not cover the day of the settlement, or the report is in English but the row type for the settlement still has its Finnish name in the settings. In the last case the app has read the report, but it does not find any settlements in it, and the file list has the message “No settlements were found in the report” below the report.

**What to do:**

- If the report is missing or does not cover the day of the settlement, download a report for that sales point that covers the day, and drop it in the list.
- If the message “No settlements were found in the report” is below the report, downloading it again in the same language does not help. Correct the names of the row types in the settings, first the one for the settlement (`Payout scheduled` in English). See [No settlements were found in the report](#no-settlements-were-found-in-the-report) and [Files in English](#files-in-english).
- If the message “The balance does not add up …” is shown at the same time, fix that first. In that case the report has been read, but its rows could not be used.

#### The amount in the report does not match the bank statement

**The app shows:** “For sales point `<sales point>`, the amount of the settlement of `<date>` in the report (`<amount>` €) does not match the bank statement (`<amount>` €). Find out why before you download.”

In the reconciliation table the status is “Difference” or “To check”, and in the summary “`<number>` with a different amount” or “`<number>` to check”.

**What it means:**

- **Difference:** the amount of the settlement in the report is not the same as on the bank statement.
- **To check:** the amount of the settlement is the same as on the bank statement, but the rows of the report do not add up to the amount of the settlement.

Neither of these should happen with real files that have not been edited.

**What to do:**

- Download the report again from MobilePay, and do not open it in Excel.
- Compare the settlement in the MobilePay portal and on the bank’s statement.
- If you cannot find the reason for the difference, do not book the results of the app. Do the month [by hand](#bookkeeping-by-hand) and report the problem on the [Issues page](https://github.com/jerealeksanteri/kirstunvartija/issues).

#### The balance does not add up

**The app shows:** “The balance does not add up on line `<line>` (file `<file>`). The file has been edited or rows are missing.”

**What it means:** in MobilePay’s report, the balance on each row is the balance of the previous row plus the amount of the row. The app works out the settlements from this chain. The chain breaks on this row. The report has been edited, it has been filtered, or rows are missing from it.

**What to do:** download the report again without any filters. Do not delete rows, and do not save the file in Excel.

#### There is a gap between the reports

**The app shows:** “The balance does not add up between the files `<file>` and `<file>`. There is a gap between the reports.”

**What it means:** the reports of the same sales point do not continue from one another. Between their periods there are days whose rows are missing.

**What to do:** download one report that covers the whole period, or add a report for the missing time.

#### The order of the rows cannot be worked out

**The app shows:** “The order of the rows cannot be worked out (file `<file>`). Download the report again.”

**What it means:** the app cannot work out whether the report has the oldest or the newest row first. This happens rarely, usually with a very short report whose rows are all from the same day.

**What to do:** download the report again for a wider period.

#### The rows of the report could not be read

**The app shows:** the red box “The rows of the report could not be read:” and below it one of the balance messages above.

**What it means:** the report of one sales point has a balance error, but the sales point has no settlements on this bank statement. The download is still allowed.

**What to do:** correct the report if you need it later. It does not affect this month’s bookkeeping.

#### The total of the rows to be removed does not match the voucher lines

**The app shows:** “The total of the MobilePay rows to be removed from the bank statement (`<amount>` €) does not match the net total of the voucher lines (`<amount>` €). The cleaned statement and the voucher lines cannot be downloaded.”

**What it means:** this is the app’s last safety check. Every row that is removed from the bank statement must have its counterpart on the vouchers. The message is shown only if no other check noticed an error. It points to a bug in the app or to a changed file format.

**What to do:** do not book the results. Do the month [by hand](#bookkeeping-by-hand) and report the problem on the [Issues page](https://github.com/jerealeksanteri/kirstunvartija/issues).

### Warnings and notes

These do not prevent the download.

#### The bank statement covers more than one month

**The app shows:** “The bank statement covers more than one month. Check that the vouchers are booked in the right months.”

**What it means:** the bank statement has rows from more than one month.

**What to do:** if you meant to do one month, download the bank statement again for one month. Otherwise book the vouchers in the right months.

#### Settlements from other months

**The app shows:** “`<number>` settlements from other months, no effect.” Below the reconciliation is a list that you can open, “Settlements from other months (`<number>`), no effect”.

**What it means:** the reports have settlements that are not on this bank statement. They are not included in the totals. This is normal when the period of the report is wide.

**What to do:** nothing.

#### Duplicate rows

**The app shows:** “`<number>` duplicate rows skipped.”

**What it means:** the same rows are in more than one report, because the periods of the reports overlap. The app counts each row only once.

**What to do:** nothing.

#### Rows have not been settled yet

**The app shows:** “The rows of sales point `<sales point>` for `<date>` – `<date>` have not been settled yet.” Below the reconciliation is the heading “Not settled yet”.

**What it means:** the sales of the last days of the month are settled to the bank only in the next month. These rows are not included in the totals. They will be included next month.

**What to do:** nothing. If the message covers the whole period of the report and the settlements are “Not in the reports”, see [A settlement is not in the reports](#a-settlement-is-not-in-the-reports). In January, see also [January: sales of the previous year](#january-sales-of-the-previous-year).

#### Refunds in the reports

**The app shows:** “`<number>` refunds in the reports. Check that they are booked correctly.”

**What it means:** somebody has got their money back, for example for a cancelled ticket. Each refund is on its own line on the voucher.

**What to do:** book the refund to the same account and the same project as the original sale. The list Refunds on the card shows the message of the payment, from which you can work out the event.

#### Balance top-up

**The app shows:** in the summary “`<number>` settlements have a balance top-up. Book the invoice when it is paid.” and in the reconciliation table “The balance was negative, and MobilePay invoices `<amount>` € separately. Book the invoice when it is paid.”

**What it means:** the balance of the sales point went below zero, for example because of refunds. MobilePay invoices the difference separately. The report has a row *Invoiced top-up* (*Laskutettu saldon korotus*), and the voucher has its own line for it.

**What to do:** the person who keeps the books chooses the account for the line on the voucher, for example the account to which MobilePay’s invoice will be booked later. When you pay the invoice, book the payment so that it cancels out this line.

#### Unknown row type

**The app shows:** one of these:

- in the reconciliation table “The settlement has an unknown row type `<type>` (`<number>` rows, `<amount>` €).”
- in the summary the yellow box “Needs action:” and the row “Sales point `<sales point>`: unknown row type `<type>` (`<number>` rows, `<amount>` €)”
- “`<number>` rows of an unknown type in the reports. Find out what they are before booking.”
- on the voucher line “Unknown row type. Find out what it is before you book it.”

**What it means:** the report has a row type that the app does not know. Its amount is included in the reconciliation, because it affects the balance. On the voucher it is on its own line.

**What to do:**

- Find out from MobilePay’s instructions or portal what the row means, and choose an account for it.
- If MobilePay has only renamed a familiar type, correct the name in Settings → Bookkeeping → Row types (MobilePay report).

#### Unrecognised rows

**The app shows:** in the summary “1 row on the bank statement looks like a MobilePay settlement, but the payer is not MobilePay. It stays on the statement: `<date>` `<amount>` €.” or “`<number>` rows on the bank statement look like MobilePay settlements, but the payer is not MobilePay. They stay on the statement: `<rows>`.” Below the reconciliation, under the heading “Unrecognised rows”, it says “Looks like a MobilePay settlement, but the payer is `<payer>`. If MobilePay has changed its name, add the name in the settings.”

**What it means:** the reference of the row has the form of a MobilePay settlement reference, but the payer or the explanation is not the one in the settings. The row stays on the cleaned statement.

**What to do:**

- If the row is a MobilePay settlement and MobilePay has changed its name, add the new name in Settings → Bookkeeping → Payer names (one per line).
- If the row is not a MobilePay settlement, you do not need to do anything. Book it in the usual way.

### Statuses of the reconciliation

| Status | What it means | What to do |
|---|---|---|
| Matches | The amount is the same on the bank statement and in the report, and the rows of the report add up. | Nothing. |
| Difference | The amount in the report is not the same as on the bank statement. | See [The amount in the report does not match the bank statement](#the-amount-in-the-report-does-not-match-the-bank-statement). |
| To check | The rows of the report do not add up to the amount of the settlement. | See [The amount in the report does not match the bank statement](#the-amount-in-the-report-does-not-match-the-bank-statement). |
| Not in the reports | The settlement is not in any of the reports. | See [A settlement is not in the reports](#a-settlement-is-not-in-the-reports). |
| Report starts mid-period | The report starts in the middle of the settlement. | See [The report starts in the middle of a settlement period](#the-report-starts-in-the-middle-of-a-settlement-period). |

### Messages on the sales point card and downloads

| Message | What it means | What to do |
|---|---|---|
| “The voucher lines cannot be downloaded. See the reason in the summary.” | The download is blocked. | Read the reason in the red box of the summary. |
| “Cannot be downloaded. See the reason in the summary.” (the button for the attachment) | The download is blocked. | The same as above. |
| “The reports are in different formats. Download the sales point’s report as one file, and the attachment can be made.” | The rows of the sales point are in two reports that have different columns. This also happens if one report was downloaded before 12.1.2027 and the other one after it. The attachment cannot be put together from them. | Download the report of the sales point as one file for the whole period, and remove the old ones. |
| “The attachment contains payers’ names. Keep it as an attachment in the bookkeeping.” | The attachment contains personal data. | Keep the attachment only in the bookkeeping. Do not share it anywhere else. |
| “The file could not be saved. Try again.” | Saving the cleaned statement failed. | Try again and choose another place to save it. |
| “The attachment could not be saved.” | Saving the attachment failed. | Try again and choose another place to save it. |
| “Copying failed.” | The figure could not be copied to the clipboard. | Type the figure by hand. |

### Messages in the settings

| Message | What it means | What to do |
|---|---|---|
| “Check the fields marked in red.” | One of the fields has an error, and the settings were not saved. | Correct the red fields. The error can also be in the closed Bookkeeping section, and then the app opens it. |
| “Enter the name of the association.” | The name is missing. | Type the name of the association. |
| “Enter the account number as an IBAN.” | The account number is missing. | Type the account number, e.g. FI21 1234 5600 0007 85. |
| “The account number is not a valid IBAN. Check the digits.” | The check digits of the account number do not match. The number has probably been typed wrong. | Check the digits. |
| “A BIC has 8 or 11 characters, e.g. OKOYFIHH.” | The BIC has the wrong length. | Correct the BIC or leave the field empty. |
| “Enter a name for the sales point.” | The sales point has a number but no name. | Type a name or delete the row. |
| “A short number has 5–6 digits.” | The short number has the wrong length. | Check the number in the MobilePay business portal (*yritysportaali*). |
| “The same number is already in the list.” | The same short number is there twice. | Delete one of the rows. |
| “Enter at least one payer name.” | The payer names in the Bookkeeping section are empty. | Type a name or choose Restore defaults. |
| “Enter the explanation on the bank statement.” | The explanation on the bank statement is empty. | Type the explanation or choose Restore defaults. |
| “The expression is not valid.” | The settlement reference pattern has been typed wrong. | Choose Restore defaults. |
| “The expression has no (?&lt;myyntipaikka&gt;…) group.” | The settlement reference pattern does not have the part from which the sales point is read. | Choose Restore defaults. |
| “Enter the name of the row type.” | The name of the row type is empty. | Type the name or choose Restore defaults. |
| “Another row type already has this name.” | Two row types have the same name. | Correct one of the names. |
| “Enter the name of the column.” | The name of the column is empty. | Type the name or choose Restore defaults. |
| “Defaults restored. Save if you want to keep them.” | The defaults of the Bookkeeping section were restored. | Save the settings. |
| “Default template restored. Save if you want to keep it.” | The default payment instruction template was restored. | Save the settings. |
| “File read. The standard references, events and links are added when you save the settings.” | The settings of the file are in the form. Nothing has been saved yet. | Check the settings and save. |
| “Settings imported. Check and save them.” | A settings file from an earlier version was read into the form. It has only the settings. | Check the details and save. |
| “Save the imported data before exporting.” | You imported a file but have not saved it yet. No file was exported, because the imported standard references, events and links would be missing from it. | Save the settings and then choose **Export data** again. |
| “Added `<number>` standard references, `<number>` events and `<number>` links. `<number>` were already here.” | The settings were saved, and the new data in the file was added. What was already on the computer was kept as it was. | Check the events in Standard references. |
| “`<number>` invalid rows were left out.” | Some of the standard references, events or links in the file were faulty, for example a date that does not exist, a link to somewhere other than MobilePay, or a link whose address has a different number or amount from its details. If an event is faulty, its links are left out too. | Compare Standard references and the links with the previous treasurer’s data, and add the missing ones yourself. Do not edit the file by hand. |
| “The file is not a Kirstunvartija settings file.” | The file you chose was not made with the button Export data. | Choose a file whose name is e.g. `kirstunvartija-tiedot-….json` (in earlier versions `kirstunvartija-asetukset-….json` or `mobilepay-asetukset-….json`). |
| “The file was saved with a newer version. Update the app.” | The file was made with a newer version of the app, and this version cannot read it. Nothing was imported. | Install the latest version and import the file again. |
| “The data could not be saved to a file.” | Exporting the data failed. | Try again and choose another place to save it. |
| “1 open collection case is not included in the file. Deal with it before the treasurer changes.” or “`<number>` open collection cases are not included in the file. Deal with them before the treasurer changes.” | Shown below the **Export data** button when there are open cases in [Collection](#collection). | If you are handing over the job, close the cases in Collection. Otherwise no action is needed. |

The messages of the Payment tracking section are explained in [Payment tracking settings](#payment-tracking-settings).

### Messages at start-up and when saving

If the app cannot open your data, it shows a page instead of the menu. Besides the message, the page has the place of the database (File) and the cause of the error (Reason). Copy them if you ask for help. You cannot open the app’s own guide from that page, but the button **Open the user guide in the browser** opens the same guide on the web.

| Message | What it means | What to do |
|---|---|---|
| “The database could not be opened.” | The file that has your data could not be opened or read. Nothing was deleted. | Choose **Try again**. If that does not help, restart the computer and check that there is free space on the disk. If the message is still shown, the file may be damaged. See [The database is damaged or missing](#the-database-is-damaged-or-missing). |
| “The app is already open in another window.” | Only one app at a time can use the data. | Go to the other window, or close it and choose **Try again**. |
| “The data was saved with a newer version. Update the app.” | The data has been used with a newer version of the app, and this version cannot read it. This happens, for example, if you open version 2.0.0 after you have already used version 2.1.0. Nothing was deleted. | Install the latest version. |
| “The old data could not be moved. Nothing has been lost. Try again.” | When you open the new version for the first time, the app moves the settings, links and decisions of the earlier version to the database. The move was interrupted. The old data is as it was. | Choose **Try again**. |
| “The database cannot be found, although it has been on this computer.” | The file that had your data has been deleted or moved. | If you have a backup, close the app, copy the file to the place shown on the page and open the app again. If you moved the file yourself, move it back and choose **Try again**. **Restore the old settings and links** gets the data that was left from the earlier version. The button is shown only if there is such data. See [The database is damaged or missing](#the-database-is-damaged-or-missing). |
| “The app could not be started. Close the app and open it again.” | Your data was opened, but an error happened in the app before it was shown. | Close the app and open it again. If the message is shown again, install the latest version or report the error. |
| “Start from scratch? The app creates a new, empty database.” | The confirmation for the button **Start from scratch**. | Confirm only if the data cannot be recovered. You then enter the settings, standard references and links again. |
| “Open the user guide in the browser” | The button opens this guide in the browser at [The database is damaged or missing](#the-database-is-damaged-or-missing). It does not change your data or start anything. You need an internet connection. | If the browser does not open, copy the address shown below the button and paste it into the browser. |
| “The changes could not be saved. Do not close the app until saving succeeds.” | Your latest changes are only in the memory of the app. They are lost if you close the app. | Choose **Try again**. If that does not help, check that there is free space on the disk. The message disappears when everything has been saved. |
| “Change the language? The files you have added will be forgotten.” | A confirmation when you change the language and there are files in Bookkeeping or Payment tracking. | Cancel if you are in the middle of the work. If you change the language, add the files again after that. |
| “Change the language? Unsaved details in the form will be lost.” | A confirmation when you change the language and a form has details that have not been saved. The form can also be on another page: Payment links remembers the fields you have filled in, even if you visit other pages. | Cancel and save the details first if you need them. If you do not need the fields in Payment links, choose **Clear** there. |
| “The language cannot be changed until the changes have been saved.” | Saving your latest changes failed, and they would be lost when the language changes. | Choose **Try again** in the notice at the top of the page. Change the language when the notice has disappeared. |
| “The language could not be changed.” | The app could not save the choice on this computer. Your data is as it was. | Restart the app and then change the language. If that does not help, check that there is free space on the disk. |
| “Preview – nothing is saved.” | You are using the app in a browser. The data is lost when you close the tab. | Use the desktop app when you want to keep the data. |

#### Moving the old data

When you open the new version for the first time, the top of the page tells you what was moved from the earlier version. The text is shown at every start until you choose **Got it**. If something could not be moved, write down the references before that. See also [Updating to version 2.0.0](#updating-to-version-200).

| Message | What it means | What to do |
|---|---|---|
| “Data moved: `<number>` standard references, `<number>` events and `<number>` links. Check them in Standard references.” | The links of the earlier version were made into standard references and events. | Check the names and dates of the events. |
| “`<number>` old items could not be moved.” | Some of the old links, decisions or column mappings were faulty, or their event does not exist. | See the next rows. |
| “Check the standard references: `<references>`.” | Something in the data of these standard references was not moved. | For each standard reference, check that its links are in the list in Payment links and that the dates of the event are correct. If the check of the event was unfinished, go through its payments in Payment tracking again. Make a missing link again. |
| “The standard references of `<number>` items cannot be read from the data.” | Some data was not moved, and the app cannot see which standard reference it belonged to. | Compare the list in Payment links with the links you have sent, and make the missing ones again. |
| “The old settings could not be read. Enter them again.” | The settings of the earlier version were faulty. The other data was moved. | Fill in the settings or import them from a file. |

### Messages in Payment links

| Message | What it means | What to do |
|---|---|---|
| “Enter the amount as 15 or 12,50.” | The amount is not a number, or it is impossibly large, for example if an account number has been pasted into the field. | Type the amount in digits. |
| “The amount must be over 0 €.” | The amount is zero. | Type the correct amount. |
| “A standard reference is a number, e.g. 1834.” | The reference has characters other than digits. | Type the reference in digits only. |
| “A reference number has 4–20 digits.” | The reference is too short or too long. | Check the reference in your accounting software. |
| “The check digit does not match. Check the reference in your bookkeeping. Did you mean `<reference>`?” | The last digit of the reference is wrong. The reference has probably been typed wrong. If the message is shown when you choose what the payment is for, the error is in the standard reference itself, and you cannot make a link for it. | Check the reference in your accounting software. The suggestion is only a guess. Add the correct standard reference with the button **New** and make the link for it. |
| “A MobilePay number has 5–6 digits.” | The number you typed in **MobilePay number** has the wrong length. | Correct the number. |
| “Correct the fields marked in red.” | The form has an error. | Correct the red fields. |
| “The browser blocked copying. Select the text and copy it yourself.” | Copying to the clipboard failed. | Select the text with the mouse and copy it. |
| “The link could not be opened. Copy it and open it in a browser.” | The link could not be opened in the browser. | Copy the link and paste it into the browser. |
| “The QR code could not be saved.” | Saving the QR code failed. | Try again and choose another place to save it. |
| “The QR code could not be created.” | A QR code could not be made from the link. | Check the details and try again. You can also share just the link. |
| “Unknown field `<field>`. It appears in the message as it is.” (editing the template) | The template has a name in curly brackets that the app does not know. | Correct the name of the field, or add the field with the buttons. |
| “The template has no payment link. Add {painike: …} or {linkki}.” (editing the template) | The payment instructions would have no payment link. | Add Payment button or Payment link. |
| “Choose what the payment is for.” | The event or the standard reference that the link was made for has been deleted, and the link was not saved. | Choose from the list again what the payment is for. |
| “The reference has events. Choose an event.” | The standard reference has events, so a new link is made for an event. Otherwise Payment tracking would not know what the payment belongs to. | Choose an event of the standard reference from the list, or add a new one. |
| “The link cannot be restored, because its event has been deleted.” | You chose **Undo** after deleting a link, but the event or the standard reference of the link no longer exists. | Make the link again. |

### Messages in Standard references

| Message | What it means | What to do |
|---|---|---|
| “No standard references. Add a standard reference given by your accounting software, and you can use it in payment links.” | The list is empty. | Choose **New standard reference**. |
| “All standard references are archived.” | There are no standard references in use. | Restore a standard reference from the section **Archived** or add a new one. |
| “No events · `<number>` links” | The standard reference has no events. The number tells you how many links have been made directly for the standard reference. | No action is needed. Add an event if you want to check its payments in Payment tracking. |
| “Also `<number>` links without an event.” | The standard reference has events and also links that do not belong to any event. The payment does not show which link it came from, so Payment tracking only suggests these payments. | Go through the suggestions in Payment tracking. |
| “The number cannot be changed when the reference has events or links.” | The number is already used by events or in links you have sent. | Add the correct number as a new standard reference and archive this one. |
| “A standard reference that has events or links cannot be deleted. Archive it.” | The events and links would be left without a standard reference. | Choose **Archive**. |
| “Delete the standard reference `<number and name>`? This cannot be undone.” | The confirmation for deleting a standard reference. | Confirm if you do not need the standard reference. |
| “Delete `<event>`? This also deletes `<number>` links, `<number>` decisions, `<number>` IDs of used payments and `<number>` collection cases as well as the column mapping of the registrations. This cannot be undone.” | The confirmation for deleting an event. The message mentions only the data that the event has. | Confirm only if you no longer need the event or its links. |
| “Archived: `<standard reference>`”, “Restored: `<standard reference>`” or “Deleted: `<name>`” | The change has been made. | No action is needed. |

#### Adding and editing an event

These messages are also shown when you add an event in Payment links with the button **New**. The messages about the number of the standard reference are in [Messages in Payment links](#messages-in-payment-links).

| Message | What it means | What to do |
|---|---|---|
| “Enter a standard reference.” | The standard reference is missing. | Choose a standard reference from the list, or choose **New standard reference…** and type the number. |
| “Enter a name for the standard reference.” | The new standard reference has no name. | Type a name, e.g. Christmas party. |
| “The standard reference is already in the list.” | The same number has already been added. The standard reference can be archived, and then it is not shown in the list. | Choose the standard reference from the list. If it is archived, restore it first in Standard references. |
| “Enter a name for the event.” | The name of the event is missing. | Type a name. |
| “Enter a start date.” | The start date is missing or only partly typed. | Choose the day you send the payment instructions. |
| “Check the due date.” | The due date is only partly typed, or the day is not in the calendar. | Correct the date or clear the field. |
| “The start date cannot be after the due date.” | The start date is later than the due date. | Correct one of the dates. |
| “The same standard reference already has an event that starts on the same day.” | The date of a payment tells which event the payment belongs to, so events of the same standard reference cannot start on the same day. | Choose another start date, or use the event that has already been added. |
| “The reference cannot be changed when the event has links.” | The links of the event have already been made for the current standard reference. | Add a new event for the correct standard reference and make its own links for it. |

### Messages in Payment tracking

Payment tracking does not block anything. Its messages are notes and warnings that tell you what to check before you send reminders or mark the event as checked.

#### Choosing the events

| Message | What it means | What to do |
|---|---|---|
| “No due date. Add one in Standard references.” | The event has no due date. You cannot choose the event. | Add a due date to the event. |
| “No payment links. Make a link for the event, so that the app knows the price.” | No link has been saved for the event, so its price is not known. | Make a link in Payment links and save it. |
| “The due date has not passed yet.” | The due date of the event is today or later. | Wait until the day after the due date. |
| “No unchecked events. Add an event in Standard references.” | There are no unchecked events. | Add an event and make a payment link for it. |
| “Close `<event>` without checking? The event is marked as checked, and its saved decisions (`<number>`) are deleted.” | The confirmation for the button **Close without checking**. It moves the event to the checked ones without going through the payments. | Confirm if you are not going to check the event with the app, for example because you checked it by hand. |
| “Reopen `<event>`? `<number>` payments linked from elsewhere become available to other events again.” | You linked to the event payments whose reference or date belonged elsewhere. When you reopen the event, the app can suggest them for other events again. | Confirm if you want to check the event again. Then link the payments again. |
| “Choose at least one event first.” | The download instructions are shown only when an event has been chosen. | Choose an event in the section 1. Choose the events. |
| “Today’s payments may still be missing, and bank transfers usually appear in OP on the next banking day. If you are still waiting for payments, run the check again later.” | The report and the bank statement do not have the very latest payments yet. | If somebody tells you that they have just paid, check again in a couple of days before you send them a reminder. |

#### Payment files

| Message | What it means | What to do |
|---|---|---|
| The file messages of the Bookkeeping tool, for example “Unknown file. …”, “The file could not be read as a CSV file.”, “The report has no Viesti column, …” or “… cannot be read as an amount …” | Payment tracking reads the files from OP and MobilePay in the same way as the Bookkeeping tool. | See [Messages in the file list](#messages-in-the-file-list). |
| “The report has no `<column>` column, which Payment tracking needs. Download the report again and choose Personal information (Henkilökohtaiset tiedot) for the download. If the column has another name in your report, change the name in the settings.” | The report does not have the customer’s name or the payment ID (*PSP reference*, in Finnish *PSP-viite*), or the column has a different name from the one in the settings. The file is not used. | Download the report again from the MobilePay portal and choose **Personal information** (*Henkilökohtaiset tiedot*) for the download. If MobilePay has renamed the column, or your report is in English, correct the name in Settings → Payment tracking (see [Files in English](#files-in-english)). |
| “The rows of the file only cover `<date>`–`<date>`. Check that you downloaded the whole period.” | The first row of the file is more than a week after the start of the period in the download instructions, or the last row is more than a week before today. In quiet weeks there may be no payments, so this can be normal. | Check that you downloaded the file for the whole period. If you did, you do not need to do anything. |
| “Add the MobilePay report or the OP bank statement.” | There is no payment file that can be used, so the results are not calculated. | Drop the MobilePay report, the OP bank statement or both. |
| “Bank transfers were not checked, because the OP bank statement has not been added. Those who paid by bank transfer are shown as unpaid.” | The check was made with the MobilePay payments only. | Add the bank statement if somebody may have paid by bank transfer. Do not send reminders before that. |
| “MobilePay payments were not checked, because the MobilePay report has not been added.” | The check was made with the bank transfers only. Those who paid with MobilePay are shown as unpaid. | Add the MobilePay report. |
| “The report has `<number>` rows of an unknown type, which were not checked.” | The report has a row type that the app does not know. These rows are not handled as payments. | See [Unknown row type](#unknown-row-type). If MobilePay has renamed the row type of payments or refunds, correct the name in Settings → Bookkeeping → Row types (MobilePay report). |
| “`<number>` duplicate rows skipped.” | The same rows are in more than one payment file, because the periods overlap. The text is shown below the file list, and the app counts each row only once. | Nothing. |
| “`<number>` payments belong to events or standard references that were not chosen.” | The files have MobilePay payments whose reference or date belongs to an event that you did not choose, or whose standard reference has no event. The number also includes payments with the reference of a chosen event that you have already linked to an event you did not choose, or marked as resolved there. They are skipped. Bank transfers are included in the number only when they have the reference of a chosen event. | If somebody says that they have paid but is shown as unpaid, choose the other events of the same reference too and look for the payment there. Otherwise you do not need to do anything. |
| “`<number>` payments belong to chosen events whose registrations are missing or not ready.” | The same standard reference has several events. For the event that these payments belong to, the registrations have not been added, the file could not be read, or the roles of the columns or the amounts of the price categories are not ready yet. So the payments could not be compared with the registrants. | Add the registrations of the event and finish the column mapping before you send reminders. |
| “`<number>` payments have already been used in checked events: `<events>`.” | You linked these payments to a registrant earlier, or marked them as resolved, in the events mentioned, which have already been checked. So they are no longer matched or suggested anywhere else. | Nothing. If the payment was linked to the wrong event, choose **Reopen** beside that event. Then the payment can be used again. |
| “The results appear here when the payment files and the registrations have been added.” | There are no results yet. | Drop the payment files and the registrations of the event. |

#### Registrations and column mapping

| Message | What it means | What to do |
|---|---|---|
| “The registration file could not be read. Save it in Excel format (.xlsx) or as CSV.” | The file is not an .xlsx or CSV file, it is in the old .xls format, or it has no heading row. | Download the responses from Forms again, or save the file in Excel in the .xlsx format. |
| “Add the registrations of the event.” | No registration file has been dropped for the event yet, so its card has no results. | Drop the Forms export in the event’s box **`<event>`: Registrations**. |
| “Choose the roles of the columns. The payments are then checked.” | None of the columns has a name role, or the event has more than one price and none of the columns has the role Price category. | Give the name column the role Name and, if needed, the price column the role Price category. |
| “The form does not require signing in. The names are taken from the fields of the form, and not everyone has an email address.” | The sign-in columns of Forms (email and name) are missing, or more than half of the email addresses are “anonymous”. | Check that the form’s own name and email fields have the right roles. Registrants without an email address are listed below the button that copies the emails. |
| “Using the template “`<name>`”.” | The app filled in the roles from a saved column mapping template, because the file has all the columns of the template. | Check the roles and give the price categories their amounts. |
| “A registrant has no name. (row `<row>`)” | The name columns of the row are empty. The registrant is included, but their payment cannot be recognised by name. | Check the row in Forms. If the name is in another column, give that column a name role too. |
| “The same email address has registered more than once. (`<email address>`)” | There is more than one registration with the same email address. All of them are included, and a payment is expected for each one. | If the registration was made twice by accident, mark the extra one as resolved in the results (**Mark as resolved…**). |
| “The price category “`<answer>`” has no amount.” | An answer in the price category has no amount, so the amount of these registrants is not checked (Amount not checked). For a blank answer the message is “The price category “(blank)” has no amount.”, because a blank answer has no default amount. | Type the amount beside the answer. If nothing is paid for a blank answer, type 0. |
| “Check the amounts of the price categories and confirm them. The payments are then checked.” | The event has more than one price, and the amounts of the price categories have not been confirmed yet. The suggested amounts are only guesses from the text of the answers. The message is shown in the column mapping and on the card of the event. | Check the amounts and choose **Confirm amounts**, or correct an amount that is wrong. |
| “suggestion” (the mark beside an amount) | The app filled in the amount from the text of the answer, and the amounts have not been confirmed yet. The mark disappears from a row when you type the amount yourself, and from all the rows when you choose **Confirm amounts**. | Check the amount and choose **Confirm amounts**. Typing an amount does not confirm the amounts. |
| “Amounts confirmed.” | The amounts of the price categories have been confirmed, and every answer has an amount, so the payments are checked. | Nothing. If you change the Price category roles, confirm the amounts again. |
| “The expected amount `<amount>` € is not one of the prices in the event’s links.” | The amount calculated from the price categories is not the price of any saved link. It can be correct when the amounts of several columns are added together. | Check the amounts of the price categories. If the amount is correct, you do not need to do anything. |
| “Enter a name for the template.” | A column mapping template cannot be saved without a name. | Type a name in **Template name** and save. |
| “Template saved.” | The column mapping template was saved in the settings. It replaced an old template with the same name. | Nothing. |
| “The template could not be saved.” | The saved settings are not valid, so the template could not be added to them. | Open Settings, correct the red fields, save and try again. |

#### Results and amounts

| Message | What it means | What to do |
|---|---|---|
| Underpaid: “Paid `<amount>` € of `<amount>` €. `<amount>` € is missing.” | The total of the registrant’s payments is smaller than the expected amount. | Copy the message on the row. It has the missing amount. |
| Paid twice: “Paid twice. Refund the extra payment.” | At least two payments have been matched to the registrant, and their total is a multiple of the expected amount. | Refund the extra payment. If a decision matched the payment to the wrong person, choose **Undo**. |
| Several tickets?: “The payment is `<amount>` €. Was it for more than one ticket?” | One payment is a multiple of the price of the event, for example two tickets. | Find out whose tickets the payer paid for, and mark the others as resolved with a note. |
| Overpaid: “Paid `<amount>` €, expected `<amount>` €.” | The payments are larger than the expected amount. | Check the price category and, if needed, refund the extra part. |
| Amount not checked | The registrant has no expected amount, because their price category has not been given an amount. | Give the amount in the column mapping. |
| “`<number>` registrants have no amount in the column mapping, so their amounts were not checked.” | The price category of some registrants has no amount. They are not included in the expected amount. | Give the amounts in the column mapping. |
| “Registrants marked as resolved: `<number>` (not included in the expected amount).” | Information in the summary. | Nothing. |
| “1 person who has paid still has an open collection case.” or “`<number>` people who have paid still have an open collection case.” | Somebody has paid, but their case is open in Collection. The case does not close by itself. | Open the list Paid (or look in Amounts that differ), choose **Open in Collection** on the row and mark the case as paid. |
| “`<number>` people who have paid may have an open collection case. Check in Collection.” | Somebody has paid, and there is an open case with their email address, but the app does not know whether the case is theirs or belongs to another person with the same email address. | Look in Collection to see whose case it is. If it belongs to the person who has paid, mark it as paid. |
| “`<number>` collection cases are not found in the registrations. Check them in Collection.” | The event has a collection case for a person who is not in the registration file you added, for example because the registration has been deleted or the email address has changed. This also happens if a name has been corrected and the registrant has no email address and no response number. | Check the case in Collection. Check also that you added the right file. If the person of the case is on the list with new details, do not move them again: they would get a second case. |
| “In Collection `<amount>` € · now missing `<amount>` €” | The person is in Collection, but the amount of the case is different from the amount that is missing now. | Choose **Update amount in Collection** if the amount missing now is correct. If you made the amount smaller yourself, for example because of a cash payment, leave it as it is. |
| “The collection case is still open.” | The person has a collection case but is no longer among the unpaid or underpaid registrants. | Choose **Open in Collection** and close the case if you are no longer waiting for the payment. |
| “The same email address has an open collection case. Check it in Collection.” | The app does not know whether the open case belongs to this person or to somebody else with the same email address. This also happens if the registrant has an email address and their name has been corrected in the file after the move. Moving the whole list skips this person. | Look in Collection to see whose case it is. If it belongs to this person, continue with it in Collection. If it does not, choose **Move to Collection** on the row. If the button is not there, the other case uses the same identifier. Close that case first if it is not needed. Otherwise write this person’s name in the note of that case, and move this person when the other case has been closed. |
| “Several registrants have the same email address. Check that the mark belongs to this person.” | The registrant has been marked as resolved, and another registrant has the same email address. The mark is saved with an identifier that is made from the email address and the order of the rows. When rows are deleted or put in a different order, the mark can move to another person. | Check from the name and the note that the mark belongs to this person. If it does not, choose **Undo** and mark the right person. |
| “Also with the references of several events, `<number>` payments: `<amount>` €” | The event’s list Paid without registering has payments with the references of several events. They are not counted in the amount received. | Find out what the payment is for, and link it to the right registrant or mark it as resolved. |
| “Also marked as resolved, `<number>` payments: `<amount>` €” | The event has payments marked as resolved. They are not counted in the amount received. | Take them into account when you compare the amount received with the bookkeeping. |
| “The same payment has been decided in several events (`<events>`). It is counted in the event `<event>`. Delete the extra decision.” | The same payment has been linked or marked as resolved in more than one event. The payment is counted in only one event. | Choose **Delete extra decision** if the payment belongs to the event it is counted in. Otherwise choose **Undo** beside the payment in that event. See [step 6](#6-make-the-decisions). |
| “Delete the decision about the payment in the following events: `<events>`? The payment is then counted only in the event `<event>`.” (and, if needed, “The event `<event>` is not chosen, so you cannot see its decision now.”) | A confirmation before the button **Delete extra decision** deletes the decisions about the same payment from the other events. The decision of an event that is not chosen is not shown now, and if you chose that event too, its decision could take effect. | Choose OK only if the payment belongs to the event it is counted in now. Otherwise cancel and, if needed, choose the other event too. |
| “Two equally good options.” | The payment fits more than one registrant equally well, for example brothers or sisters. | Choose the right one with the button **Accept: `<name>`** or reject the suggestion. |
| “The payment has the reference of the event `<event>`.” | The payment has the reference of another chosen event, but the payer matches a registrant of this event. See [The wrong reference](#how-payment-tracking-works-out-who-paid). | Accept if the payment belongs to this event. If you reject it, the payment returns to the other event’s list Paid without registering. |
| “The same reference has an open event, `<event>`. Check which of the two the payment belongs to.” | The same standard reference has an event that started earlier and has not been marked as checked. The payment can be a late payment for it, so the app does not match it by itself. | Check which one the payment is for: ask the payer or look at the unpaid registrants of the earlier event. Accept if it belongs to this event. When the earlier event has been marked as checked, it no longer prevents the matching. |
| “The reference also has links without an event. Check what the payment is for.” | The same standard reference has payment links that do not belong to any event. The payment does not show which link it came from, so the app does not match it by itself. | Accept if the payment belongs to this event. Otherwise reject the suggestion. |
| “The payment came during the period of the event `<event>`.” | The payment came during the period of another event of the same standard reference, but the payer matches a registrant of this event. It can be, for example, a late payment for last year’s ticket. | Accept if the payment belongs to this event. If you reject it, the payment returns to the payments of the event during whose period it came. If that event is not chosen, the payment is counted in the note about events that were not chosen. |
| “The payment came to a sales point that is not in the links of the event `<event>`.” | The payment has the reference of the event, but it was paid to a sales point that the event’s own payment links do not use. The payment may have been made with the link of another event of the same standard reference, so the app does not match it by itself. | Check which event’s link has the sales point. Accept if the payment belongs to this event anyway. Otherwise reject the suggestion. |
| “The payment is already linked to the event `<event>`.” | You have already linked the payment to a registrant, or marked it as resolved, in another event, which you may not have chosen now. The event can have the same standard reference or a different one. So the app does not match the payment to this event by itself. | If the earlier decision is correct, reject the suggestion. If you accept the suggestion, the payment moves to this event and the earlier decision is deleted. |
| “The payment has the references of several events.” | The payment has the references of several events. It is shown in the list Paid without registering of each event mentioned, but it is not counted in the amount received of any event. | Ask the payer what the payment is for. Link it to the right registrant or mark it as resolved. |
| “In “Sales by reference” in Bookkeeping, MobilePay payments whose message has more than the reference are on the row “Without a reference”.” | Payment tracking finds the reference in a longer message too. The Bookkeeping tool finds it only in a message that is nothing but the reference. | Take this into account when you compare the amount received with the bookkeeping. See [step 5](#5-read-the-results). |
| “Payments without a reference that match no registrant” (the list below the cards) | Payments without a reference for which no registrant was found in any of the chosen events: MobilePay payments of the sales point for event sales, and bank transfers whose amount is the price of an event or a multiple of it. The column Channel tells you which one the payment is. | Find out who the payer is. Link the payment to the right registrant, or mark it as resolved if it does not belong to the events. |
| “Rejected suggestions” (the list) and “Rejected suggestion” (the mark on a row) | You have rejected the suggestion for the payment. If the payment is not in the other lists of this event or in the list of payments without a reference (for example because it is a suggestion in another event), it is in the list Rejected suggestions of this card. | If you rejected it by accident, choose **Undo**. The suggestion comes back. |

#### Decisions and copying

| Message | What it means | What to do |
|---|---|---|
| “`<number>` unpaid registrants have no email address: `<names>`” or “`<number>` underpaid registrants have no email address: `<names>`” | The email address of these registrants is missing, so they are not in the list that is copied. The names are not shown in the printout. | Contact them in some other way. |
| “The OP bank statement has not been added, so those who paid by bank transfer are on the list. Copy anyway?” | Without the bank statement, those who paid by bank transfer are shown as unpaid. | Choose Cancel and add the bank statement. Continue only if nobody can have paid by bank transfer. |
| “The OP bank statement has not been added, so those who paid by bank transfer are on the list.”, “The MobilePay report has not been added, so those who paid with MobilePay are on the list.” or “The event has `<number>` suggestions to confirm, so someone on the list may have paid already.” and at the end “Move to Collection anyway?” | A confirmation before the move, when somebody you are moving may have paid already. | Choose Cancel, add the missing file and go through the suggestions. Continue only if you know that the people you are moving have not paid. |
| “Moved to Collection: `<number>`.” | The people are now in [Collection](#collection). | Record there when you contact them. |
| “1 registrant has no amount and was not moved.” or “`<number>` registrants have no amount and were not moved.” | The expected amount of these registrants is not known. | Give the amount in the column mapping and then move them. |
| “Emails copied”, “List copied”, “Message copied” or “Copied” | The copying succeeded: the email addresses, the list Paid without registering, the reminder or collection message, or the amount is now on the clipboard. | Paste the text where you want it. |
| “Nothing to copy.” | The list has no email addresses or rows. | Nothing. |
| “Copying failed.” | Copying to the clipboard failed. | Try again. |
| “Mark `<event>` as checked? The event’s saved decisions (`<number>`) are deleted.” | A confirmation before the event is marked as checked and its decisions are deleted. | Confirm only if the check is finished. See [step 8](#8-mark-the-event-as-checked). |
| “1 unpaid or underpaid registrant is not in Collection. The details of this person are not kept.” or “`<number>` unpaid or underpaid registrants are not in Collection. Their details are not kept.” (at the end of the previous confirmation, and also at the end of the Close without checking confirmation when the results of the event are on the page) | The app forgets these people when the event has been checked and the files have been closed. | Cancel and move them to Collection if you are still waiting for their payments. |
| “Delete the saved decisions (`<number>`) of the event `<event>`?” | A confirmation before all the decisions are deleted. The event stays unchecked. | Confirm if you want to start the check from the beginning. |

#### Payment tracking settings

| Message | What it means | What to do |
|---|---|---|
| “The sales point for event sales is no longer among the sales points, so `<name>` (`<number>`) has been chosen instead. Check the choice and save.” | The saved sales point for event sales has been deleted from the list, or the settings were imported from another file. In the meantime Payment tracking uses the default. The Payment tracking section opens so that you see the message. | Choose the right sales point and save the settings. |
| “Add a sales point, so that Payment tracking knows where the event payments come from.” | There are no sales points. | Add a sales point in the section MobilePay sales points and save. |
| “No saved templates.” | No column mapping templates have been saved yet. | Nothing. You save a template in Payment tracking in the section **Save as a template**. |
| “Enter the name of the column.” | The name of a MobilePay column is empty. | Type the name or choose Restore defaults. |
| “Unknown field `<field>`. It appears in the message as it is.” (message template) | The message template has a name in curly brackets that the app does not know. The fields you can use in the message templates are {tapahtuma}, {summa}, {erapaiva}, {viite}, {nimi}, {linkki}, {saaja}, {tilinumero} and {bic}. | Correct the name of the field, or add the field with the buttons. A message template does not need a payment link. |

### Messages in Collection

| Message | What it means | What to do |
|---|---|---|
| “No open collection cases. Move an unpaid registrant to Collection from the results of Payment tracking.” | Nobody is in Collection. | No action is needed. |
| “Enter a date.” | The date of the contact is missing or only partly typed. | Choose the day you contacted the person. |
| “The date cannot be in the future.” | The date of the contact is after today. | Correct the date. |
| “Enter an amount over 0 €. If everything has been paid, choose Mark as paid.” | The amount of the case is empty or zero. | Type the amount that is still unpaid. If nothing is missing, choose Cancel and then **Mark as paid**. |
| “`<number>` selected people have no email address: `<names>`” | The email address of these selected people is missing, so they are not in the list that is copied. The names are not shown in the printout. | Contact them in some other way. |
| “Mark as paid: `<name>`, `<event>`, `<amount>`? The details of the case are deleted and cannot be restored.” | A confirmation before the case is deleted as paid. | Confirm when you have seen the payment. |
| “Waive: `<name>`, `<event>`, `<amount>`? The details of the case are deleted and cannot be restored.” | A confirmation before the case is deleted without a payment. | Confirm if you are no longer waiting for the payment. |
| “Also mark as resolved in Payment tracking” | A choice in the previous confirmations when the registration file of the event is open in Payment tracking. Below it you see: “The person then does not return to the unpaid registrants. Payment tracking keeps an identifier of the person, usually the email address, sometimes the name, until the event is marked as checked.” | See [When the payment has come](#when-the-payment-has-come). |
| “Marked as paid. Details deleted.” or “Waived. Details deleted.” | The case, its contacts and its note have been deleted. | No action is needed. |
| “Delete the contact `<type and date>`?” | A confirmation before a contact is deleted. The case stays open. | Confirm if the contact was recorded by mistake. |

The messages about the form of the amount are in [Messages in Payment links](#messages-in-payment-links), and the messages about copying are in [Decisions and copying](#decisions-and-copying).

## January: sales of the previous year

The January bank statement has settlements that include sales made in December. For example, a settlement of 2.1. can include sales from 30.12.–1.1. The app assumes that your financial year is the calendar year, so it counts the December part in the previous year.

The app divides a settlement like this row by row. What decides is the row’s own booking date in MobilePay’s report:

- The December rows are in their own section, **Sales of the previous year (accrued receivables)**. Accrued receivables (*siirtosaamiset*) are money that you earned in the old year but receive in the new one. For each sales point, the section has the same figures as the ordinary cards: gross sales, refunds, fees, net, sales by reference and voucher lines.
- The January rows are shown in the usual way in Totals by sales point.
- On the voucher in the section for the previous year, the bank line is called **Net (against accrued receivables)**.

**If the financial year of your association does not end at the turn of the year,** do not use the division in the section Sales of the previous year as it is, because the app always divides the rows at the turn of the year. Divide the sales at the end of your financial year by hand, or ask the person who keeps the books.

The net for the month and the net for the previous year together are the same as the MobilePay rows on the bank statement. The line at the end of the page that compares the totals shows this, for example “Net for the month 820,00 € + net for the previous year 140,50 € = 960,50 €. Total of the MobilePay rows on the bank statement: 960,50 €.”

Book like this:

1. **In the books of the previous year:** book the December sales as accrued receivables. Sales credit, fees debit, and net debit to accrued receivables. Use the figures in the section for the previous year.
2. **In the January books:** when the money reaches the bank, book the net amount to the bank against accrued receivables. This is the line Net (against accrued receivables) in the section for the previous year.
3. Book January’s own rows in the usual way.

If you are not sure how your association books accrued receivables, ask the person who keeps the books or the auditor.

The voucher attachment also has the rows of the previous year, because they belong to the same settlement. If a sales point has rows only in the section for the previous year, the button for the attachment is on that card.

In January, remember to download a report that already starts in December. See [step 2](#2-download-the-reports-from-mobilepay).

## Privacy

**What the app handles:**

- the OP bank statement, which has all the transactions of the account with the names of payers and recipients
- the MobilePay reports, which have the payers’ names, parts of their phone numbers and the messages of the payments
- in Payment tracking, the registrations exported from Forms, which have the registrants’ names, email addresses and answers.

From the report, the Bookkeeping tool uses only amounts, dates, row types, references and messages. It does not read names or phone numbers into the calculation, and it does not show them. Payment tracking also reads the payer’s name and the payment ID, because it compares the payers with the registrants. It does not read phone numbers either.

**What the app saves:** only on this computer

- the settings, including the settings of Payment tracking, the message templates and the column mapping templates (the templates have only the headings and roles of the columns)
- the language (Finnish or English)
- the theme (match the system, light or dark)
- the standard references, the events and the saved payment links
- **The decisions of Payment tracking:** for each decision you made by hand, the ID of the payment, the identifier of the registrant (the email address, the response number in Forms or the name), the type of the decision and the note you wrote. These are personal data.
- **The collection cases:** for each person you have moved to Collection, the name, the email address, the identifier of the registrant, the event, the missing amount, the date of the move, the dates and types of the contacts, and your note. These are personal data.
- **The IDs of some used payments** from checked events. They have no names (see [step 8](#8-mark-the-event-as-checked)).
- **The column mappings of Payment tracking for each event:** the headings and roles of the columns, and those answers in the price categories that have been given an amount, with their amounts.

**Where the data is:** except for the language and the theme, everything is in one file, the database `kirstunvartija.db`. It is in this folder:

| System | Folder |
|---|---|
| Windows | `%LOCALAPPDATA%\io.github.jerealeksanteri.mobilepay-helper` |
| macOS | `~/Library/Application Support/io.github.jerealeksanteri.mobilepay-helper` |
| Linux | `~/.local/share/io.github.jerealeksanteri.mobilepay-helper` |

**The database and its copy contain names**

- when the check of an event is unfinished: the decisions have email addresses or names of registrants, and your notes
- when there are open cases in Collection: they have names, email addresses and notes, also from events that have already been checked.

The database is not encrypted. Keep a copy as carefully as the lists of registrants, and do not send it on to anybody. When decisions are deleted or a collection case is closed, they also disappear from the database, but they are still in a copy that you made earlier. So delete old copies that you no longer need.

**The data of an earlier version:** when you update to version 2.0.0, the data is moved to the database. The old settings and saved links stay as a copy in the old place, in the app’s internal storage. The app no longer updates them. The old decisions are deleted from there after the move, because they have names.

**How long the data of Payment tracking and Collection is kept:**

- Decisions are kept until you mark the event as checked, close it without checking, delete the decisions with the button Delete saved decisions, or delete the event. Clear does not delete them, and neither does deleting a link.
- A collection case is kept until you choose **Mark as paid** or **Waive** in Collection, or delete its event. Its contacts and note are deleted at the same time. Marking the event as checked does not delete the case, and the app does not delete it by itself as time passes.
- If you choose **Also mark as resolved in Payment tracking** when you close a case, a decision stays in Payment tracking. It has the identifier of the person: usually the email address, otherwise the response number in Forms or the name. It is kept in the same way as the other decisions, usually until you mark the event as checked.
- The IDs of used payments are kept until you reopen the event or delete it.
- The column mapping is kept after the check too, because it has no personal data. It is deleted when you delete the event.

**The file that Export data saves does not include** the decisions of Payment tracking, the column mappings of registrations, the IDs of used payments or the cases of Collection. So it has no details of registrants or payers, and you can give it to the next treasurer. It does include the names that you have written yourself for standard references, events and links.

**What the app does not save:**

- The files you drop, the lists of registrants and the results. They are only in memory, and they are forgotten when you leave Bookkeeping or Payment tracking, change the language or choose Clear. Opening the user guide does not clear them, and visiting Collection does not clear Payment tracking.
- Any personal data of payers and registrants other than the decisions of Payment tracking and the cases of Collection. Only the people you move there yourself are saved in Collection.
- The app does not send anything to the internet. Links open in the browser only when you choose them yourself. The app does not send email either: you copy the addresses and messages yourself.

**The voucher attachment** has the original rows of the report, including the payers’ names and parts of their phone numbers. It is saved only when you choose Download voucher attachment yourself. Keep it as an attachment in the bookkeeping, and do not share it anywhere else.

**The printout** does not show the payers’ names or the messages of the payments. The printout of Payment tracking does not show the registrants’ names and email addresses, the notes or the example values of the column mapping either. The printout of Collection does not show names, email addresses or notes. Amounts, numbers and statuses are printed.

## Frequently asked questions and troubleshooting

### Updating from MobilePay Helper

Up to version 1.2.0 the name of the app was MobilePay Helper. The new version finds the settings, saved links and decisions of the old app and moves them to the database when you open it for the first time. See [Updating to version 2.0.0](#updating-to-version-200).

> When you remove the old app from Windows, **do not choose to delete the data of the app** (“Delete the application data”). The settings, links and decisions would disappear from the new version too, and you could not get the links and decisions back.

1. Open the old app and, to be safe, export the settings to a file: **Asetukset → Vie asetukset** (Settings → Export settings; the old app is only in Finnish). The file does not have the saved links or the decisions. Then close the old app.
2. Install Kirstunvartija and open it. It is in Finnish at first: choose **EN** in the top bar (see [Language](#language)). Check that the settings and the saved links are there. Do not use the old app any more.
3. Remove the old MobilePay Helper if it is still on the computer. Leave “Delete the application data” unticked.

### Updating to version 2.0.0

From version 2.0.0 on, the data is in a database. When you open the new version for the first time, the app moves the old settings, links and decisions. You do not need to do anything.

1. Close the old version, install the new one and open it. If it is in Finnish, choose **EN** in the top bar (see [Language](#language)).
2. Read the notice at the top of the page. It tells you how many standard references, events and links were moved, and whether something could not be moved. The messages are explained in [Moving the old data](#moving-the-old-data).
3. Open **Standard references** and check the names and dates of the events. Then choose **Got it** in the notice.

**What happened to the links:** all the links of the same standard reference became one event, if at least one of them had a due date. If there was no due date, the links are directly below the standard reference without an event. Links without a reference are still without a standard reference.

The start date of the event is the earliest start date of the links. The old version saved an empty start date as the day of saving, so the date could be after the due date. In that case the start date is now the same as the due date. Correct it in Standard references to the day you sent the links: Payment tracking tells you to download the payment files from the start date onwards.

**Do not use the old version after the update.** The changes you make in it do not move to the new version, because the move is made only once.

**If the same standard reference had links from two years,** they are now in one event, because the app does not guess which link belongs to which year. You can leave it like that if both years have already been checked. Otherwise make two events of them.

> The saved decisions stay in the current event. If they are from the wrong year, the app can show that a person has paid although they have not paid for this year’s ticket. So always do step 1 first.

1. In Payment tracking, choose **Close without checking** beside the event. The question tells you how many saved decisions the event has.
   - **0:** choose **Cancel**. The current event becomes the older year.
   - **All the decisions are certainly from the same year:** choose **Cancel**. The current event becomes that year.
   - **There are decisions from both years, or you are not sure:** choose **OK** and reopen the event at once: **Checked → Reopen**, and if the app asks you to confirm, **OK**. The decisions have now been deleted, and you make them again later. If you do not reopen the event, the app treats the payments you had decided about as used and does not suggest them for the other year. The current event becomes the older year.
2. In Standard references, choose **Edit** beside the event, and give it the name, start date and due date of the year chosen in step 1.
3. Choose **New event** beside the standard reference, and give the name and dates of the other year.
4. In Payment links, move the links of the other year one at a time. All of them now show the name and dates of the current event, so recognise the links by the amount or by the old name below the name. If no old name is shown, the name of the link was the same as the name of the event before step 2. Choose **Open in the form**, change **Payment for** to the new event and choose **Save**. Then delete the original row, which still has the dates of the current event. If the same link was used in both years and it is in the list only once, do not delete it: each event needs a link for each of its prices. The links you have already sent work as before.
5. If one of the years has already been checked, choose **Close without checking** beside it in Payment tracking.
6. The column mapping of the registrations and the amounts of the price categories also stay in the current event. When you check it, first see that they are correct ([step 4](#4-map-the-columns-of-the-registrations)).

### Updating to version 2.1.0

Version 2.1.0 has a new tool, [Collection](#collection), and the tools in the start menu are in groups. The settings, standard references, events, links and decisions are kept. You do not need to do anything.

**An older version can no longer open your data** after you have opened it with version 2.1.0. If you want to be able to go back to an older version, to be safe, make a [backup](#backup-and-restoring-it) before the update.

### The app does not open on macOS

The app has not been signed with a paid developer certificate, so macOS warns you the first time.

1. Open the app once and close the warning.
2. Open System Settings → Privacy & Security and choose **Open Anyway**.

If macOS says that the app is damaged, open Terminal and run:

```
xattr -cr "/Applications/Kirstunvartija.app"
```

### Windows warns about the app

Windows SmartScreen warns you, because the app has not been signed. In the warning, choose **More info** and then **Run anyway**.

### Installing the app on Linux

Make the AppImage file executable, or install the `.deb` or `.rpm` package.

### The link does not open

If you see the message “The link could not be opened”, copy the link and paste it into the address bar of the browser. On a phone, a payment link opens the MobilePay app. On a computer, MobilePay’s page shows how to pay with a phone.

### The letters ä and ö look wrong on the bank statement

The app does not change the character encoding of the file, which is the way the letters are saved. On the cleaned statement the other rows are byte for byte the same as in the original. If the letters look wrong in your accounting software, they would look the same with the original bank statement. Choose the right character encoding when you import the file into the accounting software, or download the bank statement from the bank again.

### The amounts do not match

First look at which message is in the summary, and follow the instructions in [Messages and how to fix them](#messages-and-how-to-fix-them). The most common reasons:

- The period of the report starts too late or ends too early.
- The report of one of the sales points is missing.
- The report is in English, but the row types still have their Finnish names in the settings (see [Files in English](#files-in-english)).
- The report has been opened and saved in Excel.

If the app allows the download but the balance of the bank account in the books is not the same as in the bank, check that you imported the cleaned statement and booked the voucher of every sales point. If you cannot find the reason for the difference, do the month [by hand](#bookkeeping-by-hand) and report the problem on the [Issues page](https://github.com/jerealeksanteri/kirstunvartija/issues).

### The report has been opened and saved in Excel

Excel changes the file when it saves it: separators, dates, decimals and long numbers, such as references, can change. Then you see messages such as “Unknown file”, “cannot be read as an amount” or “The balance does not add up”.

Download the file again from the bank or MobilePay. If you want to look at the file, open a copy and do not save it.

### The column names have changed

If MobilePay or OP changes the columns of its file, the file list shows “Unknown file” and lists the missing columns.

1. Open a copy of the file in a text editor (not in Excel) and look at the first line. It has the names of the columns.
2. Open Settings → Bookkeeping and correct the name of the column under OP bank statement or MobilePay report.
3. Save the settings and drop the file again.
4. Your successor gets the correction in the same file as the other data (see [Exporting and importing data](#exporting-and-importing-data)).

**A known change on 12.1.2027:** Vipps MobilePay changes the name of the report column `MSN/MobilePay-lyhytnumero` to `MSN/Vipps-numero`, and in a report in English from `MSN/MobilePay number` to `MSN/Vipps number`. The app recognises both names from version 2.2.1 on, so you do not need to change the settings. You can also use reports downloaded before and after the change together. If the rows of one sales point come from both an old and a new report, the voucher attachment cannot be made. Then download the report of the sales point again as one file, and remove the old reports from the list. From the same day, the emails about the reports come from the address noreply@vipps.no.

If columns have been removed or the format has changed in some other way, do not try to correct it with the settings. Do the month [by hand](#bookkeeping-by-hand) and report the change on the [Issues page](https://github.com/jerealeksanteri/kirstunvartija/issues).

### Received in Payment tracking does not match the bookkeeping

The amount Received in Payment tracking is not the same figure as the sales of the event’s project in the bookkeeping. The difference usually comes from these:

- Received does not include suggestions you have not accepted, payments that have the references of more than one event, or payments marked as resolved. The numbers and totals of the last two are shown in the summary on the rows that start with Also. See [step 5](#5-read-the-results).
- The Bookkeeping tool counts a sale for a reference only when the whole message is the reference. A payment whose message is, for example, “1834 Matti Meikäläinen” is a payment for the event in Payment tracking, but in the bookkeeping it is on the line Sales without a reference.
- The period: Payment tracking looks at payments from the start date to today, the bookkeeping month by month.

### Payment tracking decisions have disappeared

Decisions are always deleted when you mark the event as checked, close it without checking or delete it. **Reopen** does not bring them back. See [step 8](#8-mark-the-event-as-checked).

Collection cases are not deleted with the decisions. A case is deleted only when you close it in [Collection](#collection) or delete its event.

Other reasons:

- **You changed computers or imported the data from a file.** The decisions are not in the file that Export data saves. They move only when you copy the whole database.
- **You restored the old settings and links** in place of a missing database. The decisions are usually not included in them.
- **You updated to version 2.0.0,** and some of the old decisions were faulty. The notice about the move told you their standard references.

If you have a copy of the database from a time when the decisions were still there, you can restore it. Otherwise make the decisions again.

### Where were my files saved?

The app does not save the files you drop. The cleaned statement and the attachments are saved in the place you choose. The settings, events, links, decisions and collection cases are in the database. Its place is told in [Privacy](#privacy).

### Saved links or settings have disappeared

The settings, standard references, events and links are only on the computer and the user account on which they were made.

- **You changed computers:** export the data on the old computer and import it on the new one (see [Exporting and importing data](#exporting-and-importing-data)).
- **You deleted an event:** its links were deleted too. You can get them back only from a backup or from a file that you exported earlier with the button Export data. The links you have already sent still work.
- **You cannot find an event in the list in Payment links:** it may have been marked as checked, or its standard reference has been archived. Find it in Standard references and choose **Make payment link**.
- **The app says that the database cannot be found:** follow the next section.

If the file disappears, the app does not quietly start with an empty one. It tells you when it starts.

### The database is damaged or missing

If the app cannot open the database, it shows an error page instead of the menu. All the messages on the page are explained in [Messages at start-up and when saving](#messages-at-start-up-and-when-saving). Here are the two most difficult situations.

**“The database cannot be found, although it has been on this computer.”** The page has at most three choices in addition to the button **Open the user guide in the browser**:

| Button | What it does |
|---|---|
| Try again | Looks for the file again. Choose this when you have put the file back in its place. This does not change anything. |
| Restore the old settings and links | Makes a new database from the data that was left from a version before 2.0.0. You get the settings and links as they were at the time of the update. The changes you have made since then, the decisions of Payment tracking and the collection cases are missing. The button is shown only if there is old data. |
| Start from scratch | Makes a new, empty database. The app asks you to confirm first. |

First look for a backup. **The last two choices cannot be undone in the app:** after them the app uses the new database, and the page is no longer shown. If you find a backup later, you can restore it, but it replaces everything you have done since.

**“The database could not be opened.”, and trying again or restarting the computer does not help.** The file may be damaged.

1. Write down the path shown on the page after File. The last part, `kirstunvartija.db`, is the name of the file, and the first part is the folder. Then close the app.
2. Open the folder and give the file `kirstunvartija.db` another name, for example `kirstunvartija-broken.db`. Do not delete it. If the folder also has the file `kirstunvartija.db-journal`, move it out of the folder.
3. If you have a backup, copy it to the same folder with the name `kirstunvartija.db`.
4. Open the app. If you did not have a backup, the app tells you that the database cannot be found. Then choose one of the choices above. After that, import the data if you have exported it to a file earlier.

### Backup and restoring it

**Export data** is enough as a backup for most people: it has the settings, standard references, events and links. To keep everything else too, such as unfinished decisions and collection cases, copy the database. The folder is in [Privacy](#privacy).

This is how you open the folder:

- **Windows:** paste the path of the folder into the address bar of File Explorer and press Enter.
- **macOS:** in the Finder, choose **Go → Go to Folder** and paste the path.
- **Linux:** the folder is hidden. Type the path in the address bar of the file manager.

**How to make a copy:**

1. Close the app.
2. If the folder also has the file `kirstunvartija.db-journal`, open the app once and close it before you copy. The file can stay in the folder. You do not need to copy it.
3. Copy the file `kirstunvartija.db` to a safe place. The copy can contain names.

**How to restore a copy:**

1. **Close the app first.** The app keeps the file in use while it is open, and then Windows does not let you replace the file.
2. Move the current `kirstunvartija.db` to another folder or give it another name. If the folder also has `kirstunvartija.db-journal`, move it away at the same time. This way you get the current data back if the copy turns out to be the wrong one.
3. Copy the backup to the folder with the name `kirstunvartija.db`.
4. Open the app and check that the data is correct. Then delete the old file that you moved, because it can contain names too.

**If the app does not start,** open this guide with the button **Open the user guide in the browser** on the error page, or copy the address below the button into the browser. The page itself tells you what is wrong, and usually also the path of the database (File) and the cause (Reason). If the database cannot be found, the page also has short instructions for restoring a backup. Write down the path before you close the app.

**How to move everything to another computer:** install the same or a newer version on the new computer, open it once and close it. Then restore the copy on the new computer in the same way. If there are no unfinished decisions and no open collection cases, an easier way is **Export data** and **Import data**.
