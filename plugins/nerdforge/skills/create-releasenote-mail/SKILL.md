---
name: create-releasenote-mail
description: Maakt een kant-en-klare HTML-mail met de release notes van een versie van de app en verstuurt die, na een uitdrukkelijk ja, vanuit het meldingenadres van de app in BCC naar de actieve ontvangers in de Notion-database Release-ontvangers. Haalt de notes uit CHANGELOG.md of de GitHub Release en vertaalt ze naar het Nederlands. Zonder Gmail-connector of zonder ja opent hij de mail in de browser om te kopiëren naar Gmail. Gebruik wanneer de gebruiker een release-mail of mail met release notes wil maken of versturen, of /nerdforge:create-releasenote-mail aanroept.
argument-hint: "<versie, bv. 2.3.0>  (leeg = laatste release)"
---

# Release-mail maken

## 0. Instellingen lezen

1. Lees `.claude/nerdforge.json` in de hoofdmap van de repo waarin je werkt (`git rev-parse --show-toplevel`).
2. Bestaat het niet, of is het geen geldige JSON, of ontbreekt een veld dat deze skill gebruikt (de `cfg:`-velden hieronder): stop. Zeg welk veld ontbreekt en dat `/nerdforge:setup-nerdforge` het bestand klaarzet. Raad niets.
3. Een `cfg:<pad>` in deze skill betekent de waarde op dat pad in dat bestand.

## Gebruikte instellingen

`cfg:meldingen.inbox`
`cfg:notion.releaseOntvangers`
`cfg:releaseMail.sjabloon`
`cfg:releaseMail.onderwerp`
`cfg:releaseMail.teksten`
`cfg:app.id`
`cfg:app.publiekeNaam`
`cfg:github.hoofdbranch`

Argumenten: `$ARGUMENTS`: een versienummer zoals `2.3.0` of `v2.3.0`. Is het leeg, neem dan de laatste tag (`git fetch origin --tags`, daarna `git tag --list 'v*' --sort=-v:refname | head -1`) en zeg welke versie je gebruikt.

Deze skill maakt een HTML-bestand. Versturen gebeurt alleen in stap 5, vanuit **`cfg:meldingen.inbox`** en **pas na een uitdrukkelijk ja** van de gebruiker in dit gesprek voor deze versie en dit aantal ontvangers. Een ja voor een andere versie of uit een eerder gesprek telt niet.

## Vaste gegevens

- Afzender: `cfg:meldingen.inbox`, via de Gmail-connector (`send_message`).
- Ontvangers: Notion-database **Release-ontvangers** onder de projectpagina, data source `cfg:notion.releaseOntvangers`. Eigenschappen: `Naam` (titel), `E-mail` (e-mail), `Actief` (vinkje).
- **Privacy:** de adressen zijn persoonsgegevens. Zet ze nooit in de chat, de repo, een commit, een PR of een bestand. Noem alleen het aantal. Ontvangers gaan altijd in **BCC**, nooit in `to` of `cc`.

## 1. Release notes ophalen

Haal `v` weg, zodat je `X.Y.Z` overhoudt.

1. Lees de sectie `## X.Y.Z – <datum>` in `CHANGELOG.md` van `origin/<cfg:github.hoofdbranch>` (`git fetch origin` en daarna `git show origin/<cfg:github.hoofdbranch>:CHANGELOG.md`). De sectie loopt tot de volgende `## `-kop.
2. Bestaat die sectie niet, probeer dan `gh release view vX.Y.Z --json body,publishedAt`.
3. Staat de versie op geen van beide plekken, stop dan. Zeg dat de versie niet bestaat en noem de laatste drie tags.

## 2. Notes omzetten naar de mail

De notes zijn Engels, de mail is Nederlands. Per punt:

- Vertaal het naar natuurlijk Nederlands, in de jij-vorm en met de schermnamen uit `cfg:releaseMail.teksten` als die erin voorkomen (bv. "Collection" → de Nederlandse naam die de app gebruikt).
- Haal issue- en PR-nummers weg, zoals `(#21)`.
- Voeg geen punten toe en verzin niets bij. Een kort, vrolijk woordje mag, maar de inhoud blijft gelijk.

Maak er HTML van met deze opmaak (inline stijlen, want Gmail negeert `<style>`). Laat een blok weg als het leeg is.

```html
<div style="font-size:16px;font-weight:700;margin:0 0 6px 0;">✨ Nieuw</div>
<ul style="margin:0 0 16px 0;padding-left:20px;">
  <li style="margin:0 0 6px 0;">…</li>
</ul>
<div style="font-size:16px;font-weight:700;margin:0 0 6px 0;">🔧 Opgelost</div>
<ul style="margin:0;padding-left:20px;">
  <li style="margin:0 0 6px 0;">…</li>
</ul>
```

Escape `&`, `<` en `>` in de tekst.

## 3. Sjabloon invullen

1. Lees het bestand op `cfg:releaseMail.sjabloon` (relatief aan de hoofdmap van de repo). Bestaat het niet: stop en zeg dat.
2. Vervang **alle** `{{VERSIE}}` door `X.Y.Z` en `{{RELEASE_NOTES}}` door de HTML uit stap 2. Pas verder niets aan het sjabloon aan.
3. Schrijf het resultaat naar de tijdelijke map van het systeem: `$TEMP/<cfg:app.id>-release-mail-X.Y.Z.html` (in Git Bash `"$TEMP"`, in PowerShell `$env:TEMP`). Controleer daarna dat er geen `{{` meer in het bestand staat.
4. Open het in de standaardbrowser: PowerShell `Start-Process "$env:TEMP\<cfg:app.id>-release-mail-X.Y.Z.html"`.

## 4. Ontvangers en voorstel

1. **Gmail-connector:** controleer dat die op het juiste account zit (`search_threads` met `view` = `THREAD_VIEW_METADATA_ONLY` en `pageSize` 1; `toRecipients` of `viewUrl` bevat `<cfg:meldingen.inbox>`). Is er geen connector, of zit hij op een ander account, ga dan naar stap 6.
2. **Ontvangers:** haal met de Notion-connector de rijen uit de data source op waarbij `Actief` aangevinkt is (`notion-query-data-sources`, of `notion-fetch` op de data source). Neem alleen rijen met een geldig adres (één `@`, geen spaties) en haal dubbele adressen weg. Lege of ongeldige rijen noem je bij naam, zonder adres, als "overgeslagen". Zijn er geen ontvangers, ga dan naar stap 6 en zeg dat de lijst leeg is.
3. **Voorstel**, met deze inhoud:
   - het onderwerp: `cfg:releaseMail.onderwerp`, met `{{VERSIE}}` vervangen door `X.Y.Z` en `{{PUBLIEKE_NAAM}}` door `cfg:app.publiekeNaam`;
   - de afzender: `cfg:meldingen.inbox`;
   - het **aantal** ontvangers (in BCC) en eventueel de overgeslagen rijen;
   - de vertaalde punten in een korte lijst;
   - het pad naar het HTML-bestand, zodat de gebruiker de mail in de browser kan bekijken.

   Vraag dan: "Versturen naar N ontvangers, eerst een test naar `cfg:meldingen.inbox`, of niet versturen?"

## 5. Versturen (alleen na een ja)

- **Test:** `send_message` met `to` = `["<cfg:meldingen.inbox>"]`, hetzelfde onderwerp en `htmlBody` = de volledige inhoud van het HTML-bestand. Vraag daarna opnieuw of de echte mail weg mag.
- **Echt:** `send_message` met `to` = `["<cfg:meldingen.inbox>"]`, `bcc` = de ontvangers, het onderwerp en `htmlBody` = de volledige inhoud van het HTML-bestand. Stuur één mail, niet één per ontvanger. Gmail weigert meer dan 100 ontvangers in één mail: verdeel ze dan over meerdere mails van hoogstens 100 en noem dat vooraf in het voorstel.
- Gebruik geen `<img>` met een externe bron: de connector haalt die weg. De banner in het sjabloon is gewone HTML en blijft dus staan.
- Meld daarna: verstuurd, het aantal ontvangers en de link (`viewUrl`) naar de verzonden mail. Faalt het versturen, toon dan de fout en probeer niet opnieuw zonder akkoord.

## 6. Zonder versturen

Geef de gebruiker:

- **Onderwerp** om te kopiëren: het onderwerp uit stap 4 (met `{{VERSIE}}` en `{{PUBLIEKE_NAAM}}` ingevuld)
- het volledige pad naar het bestand;
- de stappen: in de browser **Ctrl+A** en **Ctrl+C**, dan in een nieuwe Gmail-mail **Ctrl+V**. De banner en opmaak blijven zo behouden;
- de vertaalde punten in een korte lijst, zodat ze snel na te lezen zijn.
