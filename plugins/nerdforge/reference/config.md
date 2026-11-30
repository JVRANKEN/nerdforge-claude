# Instellingen per app: `.claude/nerdforge.json`

Elke app die de plugin gebruikt, heeft in de hoofdmap van de repo het bestand `.claude/nerdforge.json`. Het schema staat in `nerdforge.schema.json`, een geldig voorbeeld in `voorbeeld.nerdforge.json`. In een skill betekent `cfg:<pad>` de waarde op dat pad, bijvoorbeeld `cfg:github.repo`.

In dit bestand komen geen geheimen. Adressen van melders en ontvangers staan er nooit in; alleen het adres van de inbox.

## Velden

| Veld | Wat | Verplicht | Gebruikt door (zonder `setup-nerdforge`, dat alle velden vult) |
|---|---|---|---|
| `app.id` | Korte technische naam (`^[a-z0-9-]+$`) | ja | `create-releasenote-mail`, `execute-issue` |
| `app.naam` | Projectnaam, gelijk aan de titel van de projectpagina in Notion | ja | `add-feature`, `create-issue`, `create-release`, `execute-issue`, `update-notion` |
| `app.publiekeNaam` | Naam zoals gebruikers de app kennen | ja | `create-releasenote-mail`, `execute-issue` |
| `github.repo` | `eigenaar/naam` | ja | `add-feature`, `create-issue`, `create-release`, `execute-issue`, `new-app` |
| `github.hoofdbranch` | Branch voor PR's en releases | ja | `create-issue`, `create-release`, `create-releasenote-mail`, `execute-issue`, `update-notion` |
| `github.ciWorkflow` | Bestandsnaam van de CI-workflow | ja | `execute-issue` |
| `github.releaseWorkflow` | Bestandsnaam van de release-workflow | ja | `create-release` |
| `checks` | Commando's die groen moeten zijn, minstens 1 | ja | `execute-issue` |
| `meldingen.inbox` | Adres waar de app meldingen naartoe stuurt | nee | `create-issue`, `create-releasenote-mail` |
| `meldingen.tag` | Voorvoegsel van het onderwerp, met haken, zoals `[voorbeeld]` | nee | `create-issue` |
| `meldingen.oudeTags` | Tags van oudere apps die nog meetellen; mag leeg of ontbreken | nee | `create-issue` |
| `meldingen.verwerktLabel` | Gmail-label voor verwerkte meldingen | nee | `create-issue` |
| `meldingen.oudeVerwerktLabels` | Oudere verwerkt-labels, uitgesloten in de zoekopdracht | nee | `create-issue` |
| `notion.projectNaam` | Waarde van de keuzelijst Project | nee | `add-feature`, `create-issue`, `create-release`, `update-notion` |
| `notion.projectPagina` | Id van de projectpagina | nee | `add-feature`, `create-issue`, `create-release`, `update-notion` |
| `notion.releases` | Data source van de database Releases | nee | `create-release`, `update-notion` |
| `notion.backlog` | Data source van de database Ideeën & backlog | nee | `add-feature`, `create-issue`, `update-notion` |
| `notion.releaseOntvangers` | Data source van de database Release-ontvangers | nee | `create-releasenote-mail` |
| `notion.paginas.*` | Vaste pagina's: `homeProjects`, `werkwijzeMailTotLive`, `toolsEnToegang`, `beslissingen`, `werkwijzeEnSkills`, `onboarding` | nee | `update-notion` |
| `releaseMail.sjabloon` | Pad naar het HTML-sjabloon van de release-mail | nee | `create-releasenote-mail` |
| `releaseMail.onderwerp` | Onderwerp, met `{{PUBLIEKE_NAAM}}` (optioneel) en `{{VERSIE}}` als plaatshouders | nee | `create-releasenote-mail` |
| `releaseMail.teksten` | Pad naar een bestand met vaste teksten van de mail | nee | `create-releasenote-mail` |

Een skill die een veld nodig heeft dat ontbreekt, stopt (zie `stap-0.md`). Daarom hoeft een app alleen de velden te hebben die de skills gebruiken die ze draait.

## Meldingsformaat

De app stuurt een melding als e-mail naar `cfg:meldingen.inbox`.

**Onderwerp:** `<tag> Bug: <titel>` of `<tag> Feature: <titel>`, waarbij `<tag>` de waarde van `cfg:meldingen.tag` is (of een van `cfg:meldingen.oudeTags`).

**Body:** vaste labels, elk op een eigen regel:

- `Soort:` Bug of Nieuwe functionaliteit (wordt het label `bug` of `enhancement`);
- `Titel:` basis voor de titel van het issue;
- `Uitleg:` (meerdere regels) wat er gebeurt of wat de gebruiker wil;
- `Voorbeeld:` (optioneel) bij een bug een concreet geval, bij een feature de use case;
- `Stappen:` (optioneel, alleen bij een bug) de stappen om het na te doen;
- daarna een regel `----------` en de technische info: `App-versie`, `Browser`, `Platform`, `Geïnstalleerd`, `Pagina` en meer.

`(ingekort)` in de tekst betekent dat de app het veld moest inkorten. Dat is een open vraag in het issue.

## Notion-opbouw per app

**Projectpagina** (`cfg:notion.projectPagina`): een gewone pagina onder Home projects met bovenaan een tabel **In het kort**. Die heeft minstens de rijen `Versie` (bijvoorbeeld "2.1.0 (laatste release <datum>)") en `Stack`. De titel van de pagina is gelijk aan `cfg:app.naam`.

**Subpagina's** (`cfg:notion.paginas`): Home projects, werkwijze van mail tot live, tools en toegang, beslissingen, werkwijze en skills, onboarding.

**Release-ontvangers** (`cfg:notion.releaseOntvangers`): een database onder de projectpagina met de eigenschappen `Naam` (titel), `E-mail` (e-mail) en `Actief` (vinkje).

## Gedeelde databases

De databases Releases en Ideeën & backlog zijn gedeeld door alle apps. De keuzelijst `Project` bepaalt van wie een rij is (leeg = algemeen).

**Releases** (`cfg:notion.releases`). Eigenschappen:

- `Release` (titel, bijvoorbeeld "<publieke naam> v2.2.0")
- `Project` (keuzelijst met de projectnamen)
- `Versie`
- `Datum`
- `Soort` (major / minor / hotfix)
- `Status` (Concept / Bezig / Gepubliceerd / Mislukt)
- `GitHub Release` (URL)
- `Commit`

De pagina-inhoud zijn de release notes.

**Ideeën & backlog** (`cfg:notion.backlog`). Eigenschappen:

- `Titel` (titel)
- `Project` (keuzelijst met de projectnamen; leeg = algemeen)
- `Soort` (Bug / Feature / Idee)
- `Status` (Nieuw / Issue gemaakt / Klaar / Afgewezen)
- `Bron` (Mail / Zelf / Gebruiker)
- `Ontvangen` (datum)
- `GitHub issue` (URL)
- `Prioriteit` (Hoog / Normaal / Laag)
