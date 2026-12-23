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
2. Open Settings → Bookkeeping. Type the names of the row types under **Row types (MobilePay report)** and the names of the columns under **MobilePay report**.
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

**Always compare the names with your own file.** The English names in the table are from MobilePay’s own documentation (`developer.vippsmobilepay.com`, page *Settlements*). They have not been checked against a real report. The name `MSN/Vipps number` has been worked out from the same documentation. If the file has a different name from the table, use the name in the file.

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

### Messages in the file list

#### Unknown file

#### The report has no Message column

#### A column is missing from the file

#### A value cannot be read

#### Only one bank statement at a time

#### The file could not be read

#### Add the bank statement or the reports

### Blocks: the files cannot be downloaded

![A blocked download, when the report starts in the middle of a settlement period](../public/ohje/en/kirjanpito-estetty.png)

#### The report starts in the middle of a settlement period

#### A settlement is not in the reports

#### The amount in the report does not match the bank statement

#### The balance does not add up

#### There is a gap between the reports

#### The order of the rows cannot be worked out

#### The rows of the report could not be read

#### The total of the rows to be removed does not match the voucher lines

### Warnings and notes

#### The bank statement covers more than one month

#### Settlements from other months

#### Duplicate rows

#### Rows have not been settled yet

#### Refunds in the reports

#### Balance top-up

#### Unknown row type

#### Unrecognised rows

### Statuses of the reconciliation

### Messages on the sales point card and downloads

### Messages in the settings

### Messages at start-up and when saving

#### Moving the old data

### Messages in Payment links

### Messages in Standard references

#### Adding and editing an event

### Messages in Payment tracking

#### Choosing the events

#### Payment files

#### Registrations and column mapping

#### Results and amounts

#### Decisions and copying

#### Payment tracking settings

### Messages in Collection

## January: sales of the previous year

## Privacy

## Frequently asked questions and troubleshooting

### Updating from MobilePay Helper

### Updating to version 2.0.0

### Updating to version 2.1.0

### The app does not open on macOS

### Windows warns about the app

### Installing the app on Linux

### The link does not open

### The letters ä and ö look wrong on the bank statement

### The amounts do not match

### The report has been opened and saved in Excel

### The column names have changed

### Received in Payment tracking does not match the bookkeeping

### Payment tracking decisions have disappeared

### Where were my files saved?

### Saved links or settings have disappeared

### The database is damaged or missing

### Backup and restoring it
