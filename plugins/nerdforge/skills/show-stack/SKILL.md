---
name: show-stack
description: Toont de tech stack van de app waarin je werkt, laag voor laag naast de blauwdruk van nerdforge (Taal, UI, Build, Styling, Lokale data, Formulieren, Lettertypes, Server, Native, Tests, Lint, CI/CD, Node), met een markering waar de app afwijkt. Verandert niets en werkt ook zonder .claude/nerdforge.json. Gebruik wanneer de gebruiker de stack, de gebruikte technieken of de afwijkingen van de blauwdruk wil zien, of /nerdforge:show-stack aanroept.
---

# Stack tonen

Deze skill leest alleen en verandert niets: geen bestanden schrijven, geen commits, geen installaties.

## 0. Instellingen lezen

1. Lees `.claude/nerdforge.json` in de hoofdmap van de repo waarin je werkt (`git rev-parse --show-toplevel`) als het bestaat.
2. Ontbreekt het, of is het geen geldige JSON: ga gewoon door en meld dat op het eind (zie stap 4). Deze skill heeft geen instellingen nodig.

## Gebruikte instellingen

Geen. Het instellingenbestand wordt alleen gecontroleerd op geldigheid (stap 4).

## 1. Lees de app

Lees wat er is en sla wat ontbreekt over:

- `package.json`: `dependencies`, `devDependencies` (met versies), `engines`, `scripts`
- `vite.config.ts`, `tsconfig*.json`
- `wrangler.jsonc` (bindings: KV, R2)
- `capacitor.config.ts` en of de map `android/` bestaat
- `.github/workflows/*.yml`: de naam en hoe ze starten (`on:`)
- de Dexie-versie: de hoogste `version` in `SCHEMA_HISTORY` in `src/data/db.ts`, anders de grootste `.version(<n>)`
- `.node-version` of `.nvmrc`

## 2. Lees de blauwdruk

Lees `${CLAUDE_PLUGIN_ROOT}/reference/blauwdruk.md`, de tabel onder `## 2. Stack` (kolommen Laag, Keuze, Opmerking).

## 3. Toon de tabellen

Toon per laag van die tabel een regel, in deze volgorde: Taal, UI, Build, Styling, Lokale data, Formulieren, Lettertypes, Server, Native, Tests, Lint, CI/CD, Node. Gebruik één tabel met de kolommen:

`Laag | App | Blauwdruk |`

- **App**: wat de app gebruikt, met versie (bijvoorbeeld `react 19.2`, `vite 8.0`, Dexie-schemaversie, `engines.node`). Gebruikt de app niets voor die laag: `-`.
- **Blauwdruk**: de kolom Keuze.
- Sluit elke regel af met een markering:
  - ✅ gelijk: hetzelfde pakket en dezelfde major-versie
  - ⚠️ andere major-versie: hetzelfde pakket, maar de major verschilt
  - ❌ ander pakket, of de laag ontbreekt

Wees eerlijk over wat je niet kon vaststellen: staat een versie niet in de bestanden, schrijf `onbekend` en geef geen markering uit gokwerk.

## 4. Toon de rest

Onder de tabel:

1. **Workflows**: per bestand in `.github/workflows/` de naam en waarop hij start (`on:`).
2. **Cloudflare-bindings**: de KV- en R2-bindings uit `wrangler.jsonc`, of dat er geen zijn.
3. **nerdforge.json**: bestaat `.claude/nerdforge.json`, en is het geldig volgens `${CLAUDE_PLUGIN_ROOT}/reference/nerdforge.schema.json`? Noem wat ontbreekt of niet klopt. Bestaat het niet: zeg dat alleen, en dat `/nerdforge:setup-nerdforge` het bestand klaarzet.
