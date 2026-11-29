---
name: create-release
description: Maakt een nieuwe release van de app. Laat eerst zien wat er allemaal in de release komt, schrijft de release notes (Engels, voor gebruikers), zet ze in Notion (database Releases), start na bevestiging de GitHub-workflow Release, volgt die, werkt daarna de GitHub Release en Notion bij, en sluit af met een Notion-sync (backlog, tools, skills). Zonder optie stelt Claude het soort release voor; met optie minor, major of hotfix. Gebruik wanneer de gebruiker een release of nieuwe versie wil maken, of /nerdforge:create-release aanroept.
argument-hint: "[minor|major|hotfix]  (leeg = Claude stelt voor)"
---

# Release maken

## 0. Instellingen lezen

1. Lees `.claude/nerdforge.json` in de hoofdmap van de repo waarin je werkt (`git rev-parse --show-toplevel`).
2. Bestaat het niet, of is het geen geldige JSON, of ontbreekt een veld dat deze skill gebruikt (de `cfg:`-velden hieronder): stop. Zeg welk veld ontbreekt en dat `/nerdforge:setup-nerdforge` het bestand klaarzet. Raad niets.
3. Een `cfg:<pad>` in deze skill betekent de waarde op dat pad in dat bestand.
4. Is de Notion-connector beschikbaar, haal dan `cfg:notion.projectPagina` op en controleer dat de titel gelijk is aan `cfg:app.naam`. Zo niet: stop en zeg dat `notion.projectPagina` naar een ander project wijst.

## Gebruikte instellingen

`cfg:app.naam`
`cfg:github.repo`
`cfg:github.hoofdbranch`
`cfg:github.releaseWorkflow`
`cfg:notion.releases`
`cfg:notion.projectNaam`
`cfg:notion.projectPagina`

Argumenten: `$ARGUMENTS`

| Aanroep | Gedrag |
|---|---|
| `/nerdforge:create-release` | Claude stelt `minor` of `major` voor (vanaf `cfg:github.hoofdbranch`) |
| `/nerdforge:create-release minor` | 2.1.0 → 2.2.0, vanaf `cfg:github.hoofdbranch` |
| `/nerdforge:create-release major` | 2.1.0 → 3.0.0, vanaf `cfg:github.hoofdbranch` |
| `/nerdforge:create-release hotfix` | 2.1.0 → 2.1.1, vanaf de huidige `hotfix/*`-branch |

Een ander argument → vraag wat de gebruiker bedoelt.

De release zelf gebeurt in GitHub Actions (de workflow `cfg:github.releaseWorkflow` + `scripts/release.mjs`). Deze skill **verhoogt nooit zelf de versie, maakt geen tags en pusht niets naar `cfg:github.hoofdbranch`**: dat doet de workflow.

## Vaste gegevens

- Repo: `cfg:github.repo`
- Notion, database **Releases**: data source `cfg:notion.releases`
  Eigenschappen: `Release` (titel, bv. "`<cfg:app.naam>` v2.2.0"), `Project` (keuzelijst, met onder meer `cfg:notion.projectNaam`), `Versie`, `Datum`, `Soort` (major/minor/hotfix), `Status` (Concept/Bezig/Gepubliceerd/Mislukt), `GitHub Release` (URL), `Commit`. De pagina-inhoud zijn de release notes.
- Notion, de projectpagina (gewone pagina onder Home projects → Projects): `cfg:notion.projectPagina`. Bovenaan staat de tabel **In het kort** met o.a. de rij `Versie` ("2.1.0 (laatste release <datum>)").
- Notion-tools: de Notion-connector (`notion-fetch`, `notion-create-pages`, `notion-update-page`). Is de connector niet beschikbaar, ga dan door zonder Notion en zeg op het eind wat er nog in Notion moet.

## 1. Controles (stop bij de eerste die faalt en zeg wat er moet gebeuren)

1. `gh auth status` slaagt. Zo niet, dan moet de gebruiker zelf `winget install GitHub.cli` en `gh auth login` uitvoeren.
2. `git fetch origin --tags`.
3. De werkboom is schoon (`git status --porcelain` geeft niets).
4. **Basis-branch** (`<ref>`): `cfg:github.hoofdbranch` voor minor/major, en de huidige branch voor een hotfix. Bij een hotfix moet die branch met `hotfix/` beginnen en gepusht zijn; anders stop je en verwijs je naar `docs/releases-en-beheer.md` (Hotfix).
5. Vergelijk de lokale `<ref>` met `origin/<ref>`. Staan er lokaal commits die nog niet gepusht zijn, meld dan welke en vraag of ze eerst gepusht moeten worden. Push alleen na een uitdrukkelijk ja; de release gebruikt altijd `origin/<ref>`.
6. Laatste tag: `git tag --list 'v*' --sort=-v:refname | head -1`. Die moet een voorouder zijn van `origin/<ref>`.
7. `git rev-list --count <tag>..origin/<ref>` is groter dan 0.
8. Er loopt geen Release-run (`gh run list --workflow <cfg:github.releaseWorkflow> --limit 3`).

## 2. Overzicht: wat komt er in de release?

Verzamel:
- de commits sinds de tag: `git log --no-merges --format='%h%x09%s%x09%b' <tag>..origin/<ref>`;
- de issues: alle `Closes #n`, `Fixes #n` en `Resolves #n` uit die commitberichten. Bij squash merges eindigt het onderwerp op `(#<pr>)`; haal dan ook de gesloten issues van die PR op met `gh pr view <pr> --json closingIssuesReferences`. Haal de titels op met `gh issue view <n> --json number,title,url`;
- de PR's: `gh pr list --state merged --base <ref> --search "merged:>=<datum van de tag>" --json number,title,url`;
- de omvang: `git diff --shortstat <tag>..origin/<ref>`;
- de huidige versie (`package.json` op `origin/<ref>`) en de nieuwe versie per soort.

Toon één overzicht:

```
Release <cfg:app.naam> vX.Y.Z  (soort, vanaf <ref> @ <sha>)
Sinds v<vorige> — <n> commits, <k> bestanden, +a −b

Nieuw (feat)
  • <commitregel>              #12 <issuetitel>   PR #40
Opgelost (fix)
  • ...
Komt niet in de notes (test/chore/docs/refactor)
  • <commitregel>
```

Bepaal het voorgestelde soort als er geen argument is: `major` als een commit `!:` bevat of `BREAKING CHANGE` in de body heeft, anders `minor`. Leg in één zin uit waarom.

## 3. Release notes schrijven

Maak twee versies.

**A. Wat het script zonder notes zou schrijven** (ter vergelijking):

```bash
git log --no-merges --format=%s <tag>..origin/<ref> > "<scratchpad>/subjects.txt"
node --input-type=module -e "
import { releaseNotes } from './scripts/release.mjs';
import { readFileSync } from 'node:fs';
const s = readFileSync(process.argv[1], 'utf8').split('\n').filter(Boolean);
console.log(releaseNotes(s, 'X.Y.Z', new Date().toISOString().slice(0,10), false));
" "<scratchpad>/subjects.txt"
```

**B. Jouw voorstel** voor de gebruikers, gebaseerd op de commits, de issuetitels en de PR's:
- in het Engels, met de koppen `### New` en `### Fixed` (een kop zonder regels laat je weg);
- één regel per wijziging die een gebruiker merkt, in gewone taal, zonder functie- of bestandsnamen;
- je mag regels samenvoegen die bij elkaar horen, maar verzin niets dat niet in de commits staat;
- bij elke regel het issue erachter als `(#12)`, als dat er is.

Toon A en B onder elkaar en vraag de gebruiker B goed te keuren of aan te passen. Herhaal dit tot de gebruiker akkoord is. Met **de notes** bedoelen we vanaf hier de goedgekeurde versie B.

## 4. Concept in Notion

Maak in de database Releases een pagina aan (`notion-create-pages` met als parent de data source):
- icoon 🏷️;
- `Release` = "`<cfg:app.naam>` vX.Y.Z", `Project` = `cfg:notion.projectNaam`, `Versie` = "X.Y.Z", `Soort`, `Status` = "Concept", `Commit` = de korte sha van `origin/<ref>`;
- als inhoud de notes, in Notion-markdown: de koppen worden `## New` en `## Fixed`.

Bestaat er al een pagina voor deze versie (zoek eerst in de database), werk die dan bij in plaats van een nieuwe te maken. Geef de link naar de Notion-pagina.

## 5. Bevestigen (verplicht)

Een release zet de web-app en de Android-app live voor alle gebruikers. Vraag daarom altijd, in één bericht:

> Release **vX.Y.Z** (*soort*) vanaf `origin/<ref>` @ `<sha>` starten? Dit zet web en app live.

Start pas na een duidelijk ja in dit gesprek. Een ja voor een andere versie of sha telt niet. Wordt het nee, laat dan de Notion-pagina op Concept staan en stop.

## 6. Starten en volgen

Schrijf de notes, **zonder** de kop `## X.Y.Z – <datum>` (die zet het script erboven), naar `<scratchpad>/notes-body.md` en start de workflow met die tekst als invoer `notes`. Zo komen dezelfde notes in `CHANGELOG.md` en in de GitHub Release, ook bij een rerun.

```bash
gh workflow run <cfg:github.releaseWorkflow> --ref <ref> -f type=<soort> -f notes="$(cat "<scratchpad>/notes-body.md")"
```

- Het script weigert notes met een eigen `#`- of `##`-kop of zonder `### New`/`### Fixed`; de job build faalt dan vóór er iets gebeurt.
- Zet de Notion-status op **Bezig**.
- Zoek de run met `gh run list --workflow <cfg:github.releaseWorkflow> --limit 1 --json databaseId,url` en geef de link.
- Volg hem met `gh run watch <id> --exit-status`, **op de achtergrond** (dat duurt minuten). Niet pollen.

## 7. Afronden

**Gelukt:**
1. Controleer dat de GitHub Release (`gh release view vX.Y.Z --json body`) de notes bevat. De changelog en de GitHub Release krijgen die tekst al van de workflow; niets met de hand rechtzetten.
2. Notion, Releases-pagina: `Status` = Gepubliceerd, `Datum` = vandaag, `GitHub Release` = de URL uit `gh release view vX.Y.Z --json url`, `Commit` = de sha van de release-commit (`git rev-parse --short 'vX.Y.Z^{commit}'` na een fetch; zonder `^{commit}` krijg je de sha van het tag-object).
3. Notion, de projectpagina: in de tabel **In het kort** de rij `Versie` bijwerken naar "X.Y.Z (laatste release <datum-mention van vandaag>)" met `update_content` (eerst fetch, exacte oude tekst).
4. Werk lokaal bij: `git pull --ff-only` op `<ref>`, alleen als de werkboom schoon is.
5. **Notion bijwerken:** volg `/nerdforge:update-notion` voor de onderdelen `backlog`, `tools` en `skills`. Release en versie heb je hierboven al gedaan. Ook daar geldt: eerst de verschillen tonen, pas na een ja doorvoeren. Zijn er geen verschillen, zeg dan in één regel dat Notion klopt.
6. Meld de versie, de links (GitHub Release en Notion) en dat web en app live staan.
7. **Release-mail:** stel voor om de gebruikers te mailen. Na een ja volg je `/nerdforge:create-releasenote-mail` voor `X.Y.Z`. Die maakt de mail en verstuurt hem naar de actieve rijen in Release-ontvangers in Notion. Het ja voor de release geldt **niet** voor de mail: die skill vraagt zelf om akkoord, met het aantal ontvangers. Bij een hotfix vraag je eerst of er wel een mail moet komen.

**Job build faalde:** er is niets gebeurd: geen tag en niets live. Zet de Notion-status op **Mislukt** en noteer de reden kort op die pagina. Toon de stap die faalde (`gh run view <id> --log-failed`, kort samengevat), zoek de oorzaak en stel een oplossing voor. Start niet opnieuw zonder akkoord.

**Job publish faalde:** de tag bestaat al. Start dan nooit een nieuwe release. Laat de Notion-status op **Bezig**, toon de stap die faalde en stel `gh run rerun <id> --failed` voor, alleen na akkoord. Een rerun gebruikt dezelfde `release-notes.md` uit de build, dus de notes blijven goed.
