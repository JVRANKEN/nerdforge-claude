---
name: setup-nerdforge
description: Zet een app klaar voor de nerdforge-plugin. Vult of controleert .claude/nerdforge.json (waarden uit git, package.json, de npm-scripts en .github/workflows, de rest met vragen), zoekt of maakt na een ja de Notion-opbouw van de app (projectpagina, subpagina's, Release-ontvangers, keuzelijst Project), controleert de bronnen die de release-skill nodig heeft, en voegt na een ja de plugin toe aan .claude/settings.json. Commit niets. Gebruik wanneer de gebruiker een nieuwe app voor nerdforge wil klaarzetten, het instellingenbestand wil maken of controleren, of /nerdforge:setup-nerdforge aanroept.
---

# Nerdforge instellen voor een app

Deze skill maakt `.claude/nerdforge.json` en zet de plugin aan in de app. Hij schrijft pas na een uitdrukkelijk ja, maakt elke Notion-pagina of database pas na een ja, en commit nooit.

## 0. Het instellingenbestand

Deze skill is de enige die het bestand mag aanmaken, dus hij begint niet met de vaste stap 0 van de andere skills.

1. Bepaal de hoofdmap van de repo waarin je werkt (`git rev-parse --show-toplevel`). Geen git-repo: stop en zeg dat.
2. Bestaat `.claude/nerdforge.json` niet: ga verder met stap 1 en stel een bestand voor.
3. Bestaat het wel: lees het en valideer het tegen `${CLAUDE_PLUGIN_ROOT}/reference/nerdforge.schema.json`. Is het geen geldige JSON, noem dan de fout en behandel het als een bestand waarvan alle velden ontbreken. Toon wat ontbreekt of niet klopt, laat bestaande waarden staan en vul alleen aan wat mist of fout is. Overschrijf nooit een waarde zonder het te tonen.
4. Veldbeschrijvingen staan in `${CLAUDE_PLUGIN_ROOT}/reference/config.md`, een geldig voorbeeld in `${CLAUDE_PLUGIN_ROOT}/reference/voorbeeld.nerdforge.json`. Neem uit dat voorbeeld alleen de opbouw over, nooit de waarden.

## Gebruikte instellingen

Deze skill vult de volgende velden (en leest ze als het bestand al bestaat):

`cfg:app.id`
`cfg:app.naam`
`cfg:app.publiekeNaam`
`cfg:github.repo`
`cfg:github.hoofdbranch`
`cfg:github.ciWorkflow`
`cfg:github.releaseWorkflow`
`cfg:checks`
`cfg:meldingen.inbox`
`cfg:meldingen.tag`
`cfg:meldingen.oudeTags`
`cfg:meldingen.verwerktLabel`
`cfg:meldingen.oudeVerwerktLabels`
`cfg:notion.projectNaam`
`cfg:notion.projectPagina`
`cfg:notion.releases`
`cfg:notion.backlog`
`cfg:notion.releaseOntvangers`
`cfg:notion.paginas`
`cfg:releaseMail.sjabloon`
`cfg:releaseMail.onderwerp`
`cfg:releaseMail.teksten`

## 1. Vul wat je zelf kunt vinden

Gebruik alleen wat er echt staat; raad niets.

- `cfg:github.repo`: uit `git remote get-url origin`, als `eigenaar/naam`. Geen remote: vraag het.
- `cfg:github.hoofdbranch`: uit `git symbolic-ref refs/remotes/origin/HEAD`, anders `main` als die branch bestaat; anders vraag het.
- `cfg:app.naam`: de `name` uit `package.json`, als voorstel (de gebruiker mag het veranderen). `cfg:app.id` is daar de variant in kleine letters, cijfers en streepjes.
- `cfg:checks`: de npm-scripts `lint`, `test` en `build` uit `package.json`, als `npm run lint`, `npm test`, `npm run build`. Mist er een, laat die weg en zeg het. Zijn er geen, vraag dan welke commando's groen moeten zijn (minstens 1).
- `cfg:github.ciWorkflow` en `cfg:github.releaseWorkflow`: de bestandsnamen uit `.github/workflows/`. Kies de CI-workflow op naam of op `pull_request` in `on:`, en de release-workflow op naam of op `workflow_dispatch`. Is het niet duidelijk, laat de gebruiker kiezen uit de gevonden bestanden.

## 2. Vraag de rest

Vraag alleen wat nog open staat, en geef bij elke vraag een voorstel:

- `cfg:app.publiekeNaam`: de naam zoals gebruikers de app kennen.
- `cfg:meldingen.inbox` en `cfg:meldingen.tag`: het adres waar de app meldingen naartoe stuurt en het voorvoegsel met rechte haken, zoals in `config.md`. Het adres van de inbox is ook nodig voor release-mails, niet alleen voor meldingen. Heeft de app geen meldingen via mail en geen release-mails, sla `cfg:meldingen.inbox` en de andere meldingen-velden dan over.
- `cfg:meldingen.verwerktLabel`: schrijf dit altijd als de app meldingen via mail heeft; stel `<app.id>/verwerkt` voor. Vraag of er `cfg:meldingen.oudeTags` en `cfg:meldingen.oudeVerwerktLabels` zijn; zijn er geen, schrijf dan `oudeTags: []` en `oudeVerwerktLabels: []`.
- `cfg:releaseMail.sjabloon`, `cfg:releaseMail.onderwerp` en `cfg:releaseMail.teksten`: alleen als de app release-mails stuurt. Kopieer het mailsjabloon niet: zeg dat de app er zelf een moet hebben op het pad in `cfg:releaseMail.sjabloon` en dat het sjabloon van een andere app alleen een voorbeeld is.

Zet nooit adressen van melders of ontvangers in het bestand. Alleen het adres van de inbox.

## 3. Notion

Is de Notion-connector niet beschikbaar, sla deze stap dan over en zeg dat de Notion-velden later aangevuld kunnen worden.

Zoek met de Notion-zoekfunctie onder Home projects een pagina met als titel `cfg:app.naam` (de waarde die je net hebt bepaald). Maak hier niets aan zonder ja.

**Bestaat de pagina:**

1. Zoek haar subpagina's (Home projects, werkwijze van mail tot live, tools en toegang, beslissingen, werkwijze en skills, onboarding) en de database Release-ontvangers eronder.
2. Vul `cfg:notion.projectPagina`, `cfg:notion.paginas` en `cfg:notion.releaseOntvangers` in met de gevonden id's. De zes sleutels van `cfg:notion.paginas` zijn: `homeProjects` (Home projects), `werkwijzeMailTotLive` (werkwijze van mail tot live), `toolsEnToegang` (tools en toegang), `beslissingen` (beslissingen), `werkwijzeEnSkills` (werkwijze en skills) en `onboarding` (onboarding). Normaliseer Notion-id's naar kleine letters met streepjes (uuid); bij een database gebruik je de data source als `collection://<uuid>`. Mist er iets, meld dat en stel voor het aan te maken (zie hieronder).
3. Zoek de gedeelde databases Releases en Ideeën & backlog en vul `cfg:notion.releases` en `cfg:notion.backlog` in. Vind je ze niet, vraag de gebruiker waar ze staan; maak ze niet zelf aan.

**Bestaat de pagina niet:** stel voor haar aan te maken onder Home projects, met de opbouw uit het kopje "Notion-opbouw per app" in `${CLAUDE_PLUGIN_ROOT}/reference/config.md`:

- de projectpagina met bovenaan de tabel **In het kort** met de rijen `Versie` en `Stack`;
- de zes subpagina's;
- een lege database Release-ontvangers onder de projectpagina met `Naam` (titel), `E-mail` (e-mail) en `Actief` (vinkje).

Toon dit lijstje en maak niets aan voordat de gebruiker ja zegt. Na een ja maak je alleen aan wat in het lijstje stond en vul je de nieuwe id's in. Maak nooit een pagina of database aan zonder ja voor die stap.

**Keuzelijst Project:** controleer dat `cfg:notion.projectNaam` (standaard gelijk aan `cfg:app.naam`) een optie is van de eigenschap `Project` in zowel Releases als Ideeën & backlog. Ontbreekt de optie, stel voor haar toe te voegen en doe dat pas na een ja.

## 4. Controleer de bronnen van de release

De release-skill leest vaste bronnen. Controleer dat ze bestaan en meld wat ontbreekt; verzin of maak ze niet aan.

- `scripts/release.mjs` in de repo;
- `docs/releases-en-beheer.md` in de repo;
- op de projectpagina de rijen `Versie` en `Stack` in de tabel **In het kort** (alleen als de pagina bestaat).

Een ontbrekende bron blokkeert het schrijven van het bestand niet. Zeg erbij dat `/nerdforge:create-release` zonder deze bronnen niet werkt en dat ze deel zijn van de blauwdruk (`${CLAUDE_PLUGIN_ROOT}/reference/blauwdruk.md`).

## 5. Toon en schrijf het bestand

1. Toon het volledige `.claude/nerdforge.json` zoals het zou worden, met een regel `"$schema"` die naar het schema verwijst (zoals in het voorbeeld), en markeer wat nieuw of veranderd is. Valideer het eerst tegen het schema; noem fouten en los ze op voor je verder gaat.
2. Vraag: "Mag ik dit schrijven naar `.claude/nerdforge.json`?" Schrijf pas na een uitdrukkelijk ja. Bij een nee of een aanpassing: pas aan en toon opnieuw.

## 6. Zet de plugin aan in `.claude/settings.json`

Het blok dat in `.claude/settings.json` moet staan is precies dit:

```json
{
  "extraKnownMarketplaces": {
    "nerdforge": { "source": { "source": "github", "repo": "JVRANKEN/nerdforge-claude" }, "autoUpdate": true }
  },
  "enabledPlugins": { "nerdforge@nerdforge": true }
}
```

1. Bestaat `.claude/settings.json` niet: stel voor het met dit blok aan te maken.
2. Bestaat het wel: voeg `extraKnownMarketplaces.nerdforge` en `enabledPlugins["nerdforge@nerdforge"]` toe aan wat er staat. Verwijder of verander geen andere sleutels. Staan de twee regels er al zoals hierboven, laat het dan ongemoeid en zeg dat. Staan ze er anders, toon het verschil.
3. Toon de wijziging (het hele bestand zoals het zou worden). Schrijf pas na een uitdrukkelijk ja. Is het bestand geen geldige JSON, sla dit onderdeel dan over en meld het.

## 7. Afsluiten

Commit niets. Geef een kort overzicht: wat je schreef, wat je in Notion aanmaakte en wat nog ontbreekt (bronnen, sjabloon, Notion-velden). De bestanden horen bij de repo; de gebruiker commit ze zelf.

Zeg tot slot dat elke machine eenmalig dit moet draaien om de plugin te installeren:

```
claude plugin install nerdforge@nerdforge --scope project
```
