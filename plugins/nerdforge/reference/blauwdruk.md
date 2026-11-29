# Blauwdruk: zo is Binder technisch opgebouwd

> Dit document wordt vanaf nu hier in de plugin bijgehouden.

Dit document beschrijft de technische opbouw van Binder als **sjabloon voor andere
projecten**. Het gaat niet over kaarten, maar over de stack, de lagen, de patronen en
de afspraken die je kan overnemen. Wat specifiek is voor Binder staat apart in
[§16](#16-wat-niet-meekopiëren).

Meer detail over Binder zelf: architectuur-en-flows.md, ONBOARDING.md en de README (in de Binder-repo).

---

## 1. Kernprincipes

Deze keuzes bepalen al de rest. Neem ze bewust over, of kies bewust anders.

| Principe | Wat het betekent | Waarom |
|---|---|---|
| **Local-first** | Alle gebruikersdata staat in IndexedDB op het toestel. Geen centrale database, geen accounts. | Geen server om te beheren, werkt offline, privacy. |
| **Eén codebase, twee verpakkingen** | Dezelfde React-app draait als PWA en, ingepakt met Capacitor, als Android-APK. | Eén keer bouwen, één keer testen. |
| **Alles achter Cloudflare Access** | Er is geen publieke route en geen eigen login. Access (e-mailcode of service-token) beslist wie binnen mag. | Geen auth-code om te schrijven of te beveiligen. |
| **Een dunne Worker** | De Worker levert de statische app en een paar kleine `/api/*`-routes (delen, proxy met cache, updates). | Alleen server-logica waar het echt moet. |
| **Alleen een release gaat live** | Een push naar `main` deployt niets. Eén workflow zet web, Worker en APK samen live met één versienummer. | Voorspelbaar, terug te draaien, `main` mag onaf zijn. |
| **Geen geheimen in de repo of in een build** | Secrets staan in GitHub Actions of enkel op het toestel. Een script controleert de build. | Een gelekte APK of bundle geeft niets prijs. |
| **Tests eerst, overal** | App, Worker én release-scripts hebben tests naast de code. | Refactoren en releasen zonder schrik. |
| **Plan vóór code** | Groter werk krijgt eerst een spec en een plan in `docs/superpowers/`. | Beslissingen blijven terug te vinden. |

---

## 2. Stack

| Laag | Keuze | Opmerking |
|---|---|---|
| Taal | TypeScript ~6 (strict) | ook voor de Worker; scripts in `.mjs` met JSDoc-types |
| UI | React 19 + React Router 7 | `BrowserRouter`, schermen lui laden waar zinvol |
| Build | Vite 8 + `@vitejs/plugin-react` | build-constanten via `define` |
| Styling | Tailwind 4 (`@tailwindcss/vite`) + CSS-variabelen | thema's als tokens op `body[data-theme]` |
| Lokale data | Dexie 4 + `dexie-react-hooks` | `useLiveQuery` als "state management" |
| Formulieren | react-hook-form + zod (`@hookform/resolvers`) | schema's naast het scherm |
| Lettertypes | `@fontsource/*` | lokaal gebundeld, geen Google Fonts-verzoek |
| Server | Cloudflare Worker + static assets, KV, R2 | `wrangler` op een **exacte** versie |
| Native | Capacitor 8 (Android) | eigen Java-plugins waar nodig |
| Tests | Vitest 5 (jsdom) + Testing Library + `fake-indexeddb` | één config voor app, Worker en scripts |
| Lint | oxlint | snel, `src worker scripts` |
| CI/CD | GitHub Actions | `workflow_dispatch`, geen deploy op push |
| Node | 22 | JDK 21 enkel voor Android-builds |

---

## 3. Architectuur in één schema

```mermaid
flowchart LR
  subgraph Toestel["Gsm of browser"]
    UI["React-app<br/>src/"]
    DB[("IndexedDB<br/>Dexie")]
    LS[("localStorage<br/>enkel spiegels + tripwire")]
    UI --- DB
    UI --- LS
  end
  subgraph Android["Android-app (Capacitor)"]
    WV["zelfde React-app<br/>in WebView"]
    NAT["eigen plugins<br/>(Keystore, installer)"]
    WV --- NAT
  end
  subgraph CF["Cloudflare"]
    ACC["Access<br/>e-mailcode · service-token"]
    W["Worker<br/>assets + /api/*"]
    KV[("KV")]
    R2[("R2<br/>APK + manifest")]
    ACC --> W --> KV
    W --> R2
  end
  EXT["Publieke API's<br/>(rechtstreeks, CORS)"]
  PRX["API's zonder CORS / met limieten<br/>(via Worker-proxy + cache)"]
  UI -->|HTTPS + cookie| ACC
  WV -->|native HTTP + token| ACC
  UI --> EXT
  W --> PRX
  GH["GitHub Actions<br/>Release-workflow"] -->|wrangler deploy · R2 upload| CF
```

Vuistregel: **de client doet het werk**. De Worker komt er alleen bij als iets niet in de
browser kan (gedeelde opslag tussen gebruikers, een API zonder CORS, caching voor
iedereen, bestanden achter Access).

---

## 4. Mappenstructuur

```
src/
  main.tsx        opstart: fonts, CSS, storage.persist(), native init, render
  App.tsx         router, tabbalk, wis-detectie (tripwire)
  screens/        één bestand per scherm (+ zod-schema's van formulieren)
  components/     herbruikbare UI-blokken, sheets, thema-figuren
  hooks/          React-hooks (useXxx), geen data-toegang buiten repositories
  lib/            pure functies: filters, sortering, bedragen, labels — makkelijk te testen
  data/
    db.ts         Dexie-klasse + SCHEMA_HISTORY (alle versies + migraties)
    types.ts      record-types per tabel
    tripwire.ts   detectie van gewiste opslag
    repositories/ ÉÉN plek per tabel/domein voor lezen en schrijven
  catalog/        clients voor externe API's (één adapter per bron + gedeelde http.ts)
  refresh/        langlopende achtergrondtaken met voortgang en annuleren
  share/          client voor de deel-API + validatie van wat binnenkomt
  platform/       ALLES wat verschilt tussen web en Android
  i18n/           messages.nl.ts + useT() met getypeerde sleutels
  theme/          tokens.css, themes.ts, AppearanceContext
  test/           setup.ts en test-helpers
worker/           Cloudflare Worker: index.ts (router) + één bestand per API, eigen tsconfig
scripts/          release-, versie-, manifest-, sleutel- en controlescripts, mét tests
android/          Gradle-project (gegenereerd door Capacitor, plus eigen plugins)
public/           iconen, manifest.webmanifest
docs/             documentatie; docs/superpowers/{specs,plans}/
.github/workflows release.yml (enige weg naar live) + android-debug.yml (test-APK)
```

**Afhankelijkheidsrichting** (houd je hieraan, dan blijft alles testbaar):

```
screens → components / hooks → lib (puur)
screens / hooks → data/repositories → data/db
screens / refresh → catalog → catalog/http
alles wat /api/* aanroept → platform/http (apiFetch)
```

- Schermen praten **nooit** rechtstreeks met `db.*`; altijd via een repository.
- `lib/` importeert niets uit React of Dexie.
- Enkel `platform/` weet of je in de app of in de browser draait.

---

## 5. Data-laag (Dexie)

### 5.1 Eén schema-geschiedenis

Alle schema-versies staan in één lijst, `SCHEMA_HISTORY` in `src/data/db.ts`:

```ts
export const SCHEMA_HISTORY: SchemaVersion[] = [
  { version: 1, stores: V1_STORES },
  { version: 2, stores: V2_STORES },                       // nieuwe tabellen: geen upgrade nodig
  { version: 3, stores: V2_STORES, upgrade: nullNewCardFields }, // nieuwe velden: idempotente upgrade
  // ...
];
export const SCHEMA_VERSION = SCHEMA_HISTORY.at(-1)!.version;
```

Regels:
- Elke structuurwijziging = **een nieuwe versie**. Nooit een oude versie aanpassen.
- Upgrades zijn **idempotent**: vul enkel aan wat `undefined` is, wis nooit iets.
- Nieuwe velden krijgen een expliciete standaard (`null`, `0`, `[]`), geen `undefined`.
- Dezelfde lijst bouwt de live database **én** een tijdelijke database waarin een oude
  back-up wordt opgewaardeerd (`declareSchema(dexie, upTo, withUpgrades)`). Back-ups en
  live data gaan zo door één migratieketen.

### 5.2 Records

- `id` als string (bv. samengesteld `game:lang:sourceId`, of `crypto.randomUUID()`).
- `createdAt`, `updatedAt` (ms sinds epoch) op tabellen die je wil samenvoegen: bij
  "samenvoegen" van een back-up wint de nieuwste rij.
- **Soft delete** (`isDeleted: 0 | 1`, `deletedAt`) voor gebruikersdata. Booleans als
  `0 | 1`, want IndexedDB kan niet op booleans indexeren.
- Bedragen altijd in **centen** (integers), nooit floats.
- Samengestelde indexen voor vaste queries (`[ownership+isDeleted]`).

### 5.3 Repositories

Eén bestand per domein in `src/data/repositories/`, met gewone async functies:

```ts
export async function addCopy(copy: NewCopy): Promise<CopyRecord> {
  return db.transaction('rw', db.copies, async () => { /* ... */ });
}
```

- Schrijfacties die meerdere stappen doen, in één `db.transaction`.
- Elke repository heeft een `*.test.ts` die tegen `fake-indexeddb` draait.
- Schermen lezen met `useLiveQuery(() => listXxx(), [deps])`: de UI ververst vanzelf
  na elke schrijfactie, zonder Redux of context.

### 5.4 Instellingen als key-value

Een tabel `settings` (`key` → `value`) met getypeerde getters/setters en de sleutels
als constanten (`'notifications.wishlist'`, `'share.own'`…). Zo komt er voor een
nieuwe instelling geen schema-versie bij.

### 5.5 Back-up, herstel en de tripwire

- **Back-up** = JSON met `format`, `schemaVersion`, `exportedAt` en alle tabellen.
- **Apparaat-gebonden sleutels** (schrijf-tokens, het sync-token `sync.room`,
  bestandshandles) staan in een `DEVICE_ONLY_KEYS`-lijst, gaan **nooit** mee in een
  back-up en blijven staan bij *vervangen*.
- **Sync-document** = hetzelfde formaat, maar enkel de sync-tabellen (`src/sync/syncDocument.ts`);
  samenvoegen gebruikt dezelfde `mergeTables` als een back-up (nieuwste `updatedAt` wint).
- **Herstel:** *vervangen* of *samenvoegen* (nieuwste `updatedAt` wint). Een back-up van
  een nieuwere app wordt geweigerd (`BackupError('newer')`).
- **Bestemming:** `showSaveFilePicker` waar het kan, anders Web Share, anders download;
  in de Android-app `@capacitor/filesystem` + `@capacitor/share`.
- **`navigator.storage.persist()`** bij elke start.
- **Tripwire:** `localStorage` bewaart enkel het aantal records. Is IndexedDB bij de
  start leeg terwijl de tripwire records zag, dan heeft de browser de opslag gewist en
  toont de app een herstelscherm. Schrijf nooit 0 naar de tripwire.
- Een herinnering verschijnt als er iets veranderde én de laatste back-up ouder is dan
  14 dagen.

---

## 6. Externe API's (`src/catalog/`)

- **Eén adapter per bron** (`scryfall.ts`, `tcgdex.ts`, …) die een gemeenschappelijke
  interface implementeert (`CatalogSource`, `PriceSource` in `types.ts`). Een
  `catalogFor(soort)`-switch kiest de juiste. Nieuwe bron = nieuwe adapter, geen
  `if`-ketens in de schermen.
- **Gedeelde `http.ts`** met:
  - minimale tijd tussen verzoeken **per host**;
  - bij `429`: wachten en maximaal 3 keer opnieuw, met een penalty voor alle wachtenden;
  - `AbortSignal` overal (nieuwe zoekopdracht breekt de vorige af);
  - een **injecteerbare transport** (`setCatalogTransport`) voor tests of native HTTP.
- Een concurrency-limiet (bv. 6 tegelijk) per bron, gedeeld door alle aanroepers.
- **Fixtures**: echte API-antwoorden in `__fixtures__/*.json`; tests mocken `fetch` met
  die bestanden, nooit live netwerk.
- Kleine caches (setlijsten, 7 dagen) in de `settings`-tabel.

---

## 7. Platform-laag (`src/platform/`)

Eén plek die beslist tussen web en Android.

```ts
// index.ts — geen statische import van @capacitor/core
export const isNative = () => globalThis.Capacitor?.isNativePlatform?.() === true;
```

- **`isNative()`** leest de bridge die Capacitor zelf injecteert, zodat de web-bundle
  geen Capacitor-code meesleept.
- **Native code laad je lui:** `await import('./native')`, enkel binnen `if (isNative())`.
- **`apiFetch(path, init)`** is de enige manier om de eigen Worker aan te spreken:
  - web: gewone same-origin `fetch`, Access gebruikt zijn cookie;
  - Android: `CapacitorHttp` naar `WEB_ORIGIN + path` met de service-token-headers.
    Native HTTP omzeilt CORS-preflights die Access zou tegenhouden.
  - Een eigen header (`X-Binder-Api: 1`) op elk Worker-antwoord laat de app het verschil
    zien tussen een 401/403 van de Worker en een weigering door Access.
- **Toegangsstatus** (`web | loading | not-paired | paired | rejected`) als kleine
  store met `subscribe`, gelezen via `useSyncExternalStore` (`useAccessStatus`).
- In `capacitor.config.ts`: `CapacitorHttp: { enabled: false }` (enkel expliciete
  aanroepen, `window.fetch` blijft normaal) en `loggingBehavior: 'none'` (geen tokens in
  logcat).

---

## 8. Worker (`worker/`)

```ts
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/api/')) {
      const res = await handleApi(request, env, pathname); // router naar shareApi, syncApi, updatesApi
      const marked = new Response(res.body, res);
      marked.headers.set(API_HEADER, '1');
      return marked;
    }
    return env.ASSETS.fetch(request);
  },
};
```

- **`index.ts` is enkel een router**; elke API in een eigen bestand met een eigen
  `Env`-type en een eigen test.
- Antwoorden zijn JSON met `Cache-Control: no-store`, behalve wat bewust gecachet wordt.
- **Valideer streng en vroeg:** ongeldige id → `404` vóór KV; te grote body → `413`,
  ook bij gestreamde body.
- **Schrijf-tokens:** genereer 32 willekeurige bytes, bewaar enkel de SHA-256-hash,
  vergelijk in constante tijd. De gedeelde helpers staan in `worker/http.ts`.
- **Optimistische revisie** voor gedeelde schrijfplekken (`/api/sync`): de client stuurt de
  `rev` die hij las mee, de Worker geeft `409` als die niet meer klopt. KV is niet atomair;
  ontwerp het samenvoegen zo dat een verloren push zich bij de volgende sync herstelt.
- **Proxy met cache** voor API's zonder CORS: allowlist van parameters, eigen
  `User-Agent`, cache in **KV** (de Cache API werkt niet op `*.workers.dev`), header
  `X-…-Cache: hit|miss` om live te controleren.
- `/api/ping` (204) om te testen of een login/token werkt.

`wrangler.jsonc`:

```jsonc
{
  "name": "<app>",
  "main": "worker/index.ts",
  "compatibility_date": "2025-09-01",
  "preview_urls": false,                       // geen publieke previews buiten Access
  "assets": {
    "directory": "./dist",
    "binding": "ASSETS",
    "not_found_handling": "single-page-application", // client-routes overleven een refresh
    "run_worker_first": ["/api/*"]
  },
  "kv_namespaces": [{ "binding": "SHARES" }, { "binding": "SYNC" }], // zonder id: Wrangler maakt ze bij de eerste deploy
  "r2_buckets": [{ "binding": "UPDATES", "bucket_name": "<app>-updates" }]
}
```

De Worker heeft een eigen `worker/tsconfig.json` met `@cloudflare/workers-types`;
`npm run build` bouwt enkel `dist/`, Wrangler bundelt de Worker zelf.

---

## 9. UI, teksten en thema's

### 9.1 Schermen en componenten
- Mobiel eerst: één kolom, `max-w-[480px]`, `h-dvh`, zwevende tabbalk onderaan.
- Een `ScreenShell` geeft elk scherm dezelfde kop en scrollzone.
- Sheets/modals sluiten met de terugknop via een history-entry (`useHistoryDismiss`).
- Scrollpositie per scherm onthouden (`useScrollMemory`), filters per lijst
  (`useCopyFilter`).
- Zelden gebruikte schermen lui laden (`lazy(() => import('./screens/Pair'))`).

### 9.2 Teksten (`src/i18n/`)
- Alle teksten in **één object** `messages.nl.ts`, genest per domein.
- `useT()` geeft `t('tabs.overview', { n: 3 })` met **getypeerde sleutels**
  (`MessageKey` wordt afgeleid uit het object: een typfout is een compileerfout).
- Interpolatie met `{naam}`, meervoud via `plural.ts`, getallen/bedragen via `Intl`.
- Nooit tekst hard in een component.

### 9.3 Thema's (`src/theme/`)
- Kleuren, radii, schaduwen en lettertypes als **CSS-variabelen** in `tokens.css`, per
  `body[data-theme="…"]`. Tailwind gebruikt die variabelen (`bg-cabinet`, `text-ink`).
- `themes.ts` is de bron (`ThemeId`, `themeColor`); een test houdt het in sync met
  `tokens.css` en `index.html`.
- **Geen kleurflits:** een klein inline-script in `index.html` leest de `localStorage`-
  spiegel en zet `data-theme` en `<meta name="theme-color">` vóór React laadt. De
  `settings`-tabel blijft de bron van waarheid.
- Respecteer `prefers-reduced-motion`; extra thema-code enkel lui laden.

---

## 10. Toegang en beveiliging

| Wie | Hoe | Waar staat het geheim |
|---|---|---|
| Browser / PWA | Access-policy *Allow* (e-mailadressen), cookie `CF_Authorization` | browser |
| Android-app | Access-policy *Service Auth* met een service-token | versleuteld met een sleutel in de **Android Keystore** (eigen `TokenStorePlugin`) |
| Schrijven naar een gedeelde resource | Bearer-token, server bewaart de hash | IndexedDB, nooit in back-up |

- **Koppelen** van een gsm: `node scripts/pairing-qr.mjs` maakt op de pc een QR-code met
  het token; de app scant die (ML Kit) of je typt het in. Het token zit nooit in de APK,
  de web-build, GitHub of de broncode.
- **`npm run check:secrets`** scant `dist/` en `android/app/src/main/assets/` op de
  waarde van een dummy-secret dat CI tijdens de build zet, en op hard-gecodeerde
  secrets naast de headernaam. Draait in elke CI-build.
- **Ondertekende updates:** het update-manifest (`versionCode`, `versionName`, sha256 van
  de APK) wordt ondertekend met RSA-3072 (SHA256withRSA). De publieke sleutel staat in
  de app (`src/platform/updateKey.ts`), de privésleutel enkel als GitHub-secret. Zonder
  echte publieke sleutel faalt de release bewust.
- Gedeelde data die binnenkomt wordt **volledig gevalideerd** (types, groottes,
  toegelaten waarden, toegelaten afbeeldingshosts) vóór ze opgeslagen wordt.
- Wat je deelt is een **whitelist**, geen blacklist: een nieuw veld gaat pas mee als je
  het expliciet toevoegt.

---

## 11. Android (Capacitor)

- `capacitor.config.ts`: `appId` (`be.jvranken.<app>`), `webDir: 'dist'`, logging uit,
  `CapacitorHttp` uit (zie §7).
- `android/` is gegenereerd met `npx cap add android` en staat in git. Eigen code in
  `android/app/src/main/java/<pakket>/`:
  - `TokenStorePlugin` + `AccessTokenStore`: token versleuteld met een Keystore-sleutel;
  - `ApkInstallerPlugin`: APK downloaden, sha256 controleren, Android-installer openen;
  - `MainActivity`: `registerPlugin(...)` voor beide.
- **Updates buiten de Play Store:** de app haalt `/api/updates/manifest.json` (achter
  Access), controleert de handtekening en de `versionCode`, downloadt de APK, controleert
  de sha256 en opent de installer.
- **`versionCode` = minuten sinds 2025-01-01 (UTC)** (`scripts/ci-version.sh`): een
  latere build is altijd een update, nooit een downgrade, ook voor test-builds.
- **Eén vaste release-keystore, voor altijd.** Met een andere sleutel installeert een
  update niet meer over de oude app (en is de data weg).
- `build.gradle` leest keystore-pad en wachtwoorden uit omgevingsvariabelen; lokaal
  zonder die variabelen bouw je een debug-APK.

---

## 12. Tests en kwaliteit

- **Vitest**, één config in `vite.config.ts`, voor `src/`, `worker/` én `scripts/`:
  ```ts
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}', 'worker/**/*.test.ts', 'scripts/**/*.test.ts'],
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    testTimeout: 15_000,
  }
  ```
- `src/test/setup.ts`: `@testing-library/jest-dom/vitest`, `fake-indexeddb/auto`,
  `asyncUtilTimeout: 3000` (live queries), history resetten na elke test.
- Tests staan **naast de code** (`foo.ts` + `foo.test.ts`). Native varianten krijgen een
  eigen `*.native.test.ts` die `window.Capacitor` simuleert.
- Release-scripts zijn opgesplitst in **pure functies** (getest) en een dunne CLI onderaan
  het bestand die git leest en bestanden schrijft.
- **TypeScript strict** plus `noUncheckedIndexedAccess`, `noUnusedLocals`,
  `noUnusedParameters`, `erasableSyntaxOnly`, `verbatimModuleSyntax`. Drie tsconfigs via
  project references: `tsconfig.app.json` (src), `tsconfig.node.json` (vite.config),
  `worker/tsconfig.json`.
- **Vóór elke merge:** `npm test`, `npm run lint`, `npm run build`.

---

## 13. Werkwijze en documentatie

- **Branches:** `feature/<onderwerp>` → review → merge in `main` → push. `main` is werk
  in uitvoering. Hotfixes op `hotfix/<naam>` vanaf de laatste release-tag.
- **Conventionele commits**, want ze vormen de release notes:
  `feat:` → *New*, `fix:` → *Fixed*, `docs:`/`chore:`/`test:`/`refactor:` → niet
  getoond. Schrijf het onderwerp voor een gebruiker, in het Engels.
- **Groter werk:** eerst een spec, dan een genummerd plan:
  - `docs/superpowers/specs/JJJJ-MM-DD-<onderwerp>-design.md`
  - `docs/superpowers/plans/JJJJ-MM-DD-<app>-NN-<onderwerp>.md`
  Uitgesteld werk krijgt ook een plan (bv. `…-10-scanner-later.md`), zodat het niet
  verloren gaat.
- **Vaste documenten per project:**
  | Bestand | Voor wie |
  |---|---|
  | `README.md` | kort overzicht, ontwikkelen, demo |
  | `docs/functies.md` | alle functies |
  | `docs/releases-en-beheer.md` | releases, eenmalige setup, Access en delen |
  | `docs/ONBOARDING.md` | nieuwe ontwikkelaar: start hier |
  | `docs/architectuur-en-flows.md` | architectuur, auth, data, flows, beheer-stappenplannen |
  | `docs/blauwdruk.md` | dit document: het herbruikbare sjabloon |
  | `docs/handleiding-*.html/.pdf` | eindgebruikers |
  | `CHANGELOG.md` | gegenereerd door de release |
- **Repo-instellingen:**
  - `.npmrc`: `registry=https://registry.npmjs.org/` (nooit een werk-registry).
  - `.gitattributes`: `*.sh text eol=lf` (scripts draaien op Linux-runners).
  - `.gitignore`: o.a. `.claude/`, `.worktrees/`, `.superpowers/`, `release-notes.md`.
  - `.claude/launch.json`: dev-server (`npm run dev -- --port 5173 --strictPort`) en
    preview (`vite preview --port 4173`).

---

## 14. Release-pipeline

Eén workflow, `.github/workflows/release.yml`, handmatig gestart met
`workflow_dispatch` en een keuze `minor | major | hotfix`. `concurrency: release`, zodat
er nooit twee tegelijk lopen.

```mermaid
flowchart LR
  subgraph build["job build — faalt iets, dan is er niets gebeurd"]
    A["controles<br/>branch · tags · iets nieuws?"] --> B["scripts/release.mjs<br/>versie + CHANGELOG + notes"]
    B --> C["ci-version.sh<br/>VERSION_CODE/NAME"]
    C --> D["test · lint · build"]
    D --> E["cap sync · check:secrets"]
    E --> F["APK bouwen + ondertekenen<br/>keystore meteen wissen"]
    F --> G["manifest ondertekenen<br/>sleutel meteen wissen"]
    G --> H["commit chore(release) + tag<br/>samen pushen"]
  end
  subgraph publish["job publish — elke stap mag opnieuw"]
    I["wrangler deploy"] --> J["APK → R2"] --> K["manifest → R2<br/>(als laatste)"] --> L["GitHub Release<br/>+ APK"]
  end
  H --> I
  L -->|hotfix| M["terug mergen in main<br/>(of PR bij conflict)"]
```

Ontwerpregels die je overneemt:
- **Alles wat kan falen, vóór de push.** Pas als alles gebouwd en ondertekend is, gaan
  commit en tag samen naar GitHub.
- **Publish is idempotent:** *Re-run failed jobs* bouwt of tagt niets opnieuw, en weigert
  als er intussen een nieuwere release is (anders zet je productie terug).
- **Manifest als laatste** naar R2: een app ziet nooit een manifest naar een APK die er
  nog niet is.
- **Secrets enkel in de stap die ze nodig heeft**, nooit twee privésleutels tegelijk op
  schijf, nooit in een artifact.
- Web-build krijgt versie en datum als constanten (`__APP_VERSION__`, `__BUILD_DATE__`,
  `__APK_VERSION_CODE__`) via `define` in `vite.config.ts`, gevalideerd met een regex.
- Een tweede workflow `android-debug.yml` bouwt op elke branch een **test-APK** met
  dezelfde release-sleutel en een versie `X.Y.Z-test.<tijdstempel>`, zodat hij over de
  echte app installeert.

---

## 15. Een nieuw project opzetten volgens deze blauwdruk

### 15.1 Stappen

1. **Repo:** Vite-sjabloon `react-ts`, dan de dependencies uit §2. Kopieer `.npmrc`,
   `.gitattributes`, `.gitignore`, de drie `tsconfig`s, `vite.config.ts` (met `test`
   en `define`) en `src/test/setup.ts`.
2. **Skelet van `src/`** zoals in §4: lege `data/db.ts` met `SCHEMA_HISTORY` v1,
   `settingsRepository`, `tripwire.ts`, `backupRepository`, `i18n/` met `useT`,
   `theme/` met tokens en het boot-script in `index.html`, `platform/index.ts` +
   `http.ts`.
3. **Worker:** `worker/index.ts` (router + `/api/ping` + API-header), `worker/tsconfig.json`,
   `wrangler.jsonc` met `preview_urls: false` en SPA-fallback. Zet `wrangler` op een
   exacte versie.
4. **Cloudflare:** eerste deploy, dan **Zero Trust → Access → Applications** voor de
   hostnaam, policy *Allow* met je e-mailadressen. Pas daarna echte data gebruiken.
5. **PWA:** `public/manifest.webmanifest`, iconen 192/512/maskable/svg, `apple-touch-icon`.
6. **Android (als nodig):** `npx cap add android`, `capacitor.config.ts` zoals §11, de
   twee Java-plugins, `scripts/ci-version.sh`, release-keystore aanmaken en veilig
   bewaren, service-token + policy *Service Auth* in Access, `scripts/pairing-qr.mjs`.
7. **Updates:** R2-bucket `<app>-updates`, `node scripts/make-update-key.mjs`, publieke
   sleutel committen in `updateKey.ts`, privésleutel als secret.
8. **CI:** `release.yml`, `android-debug.yml`, `scripts/release.mjs`,
   `scripts/write-manifest.mjs`, `scripts/update-signing.mjs`, `scripts/check-secrets.mjs`
   (met hun tests). GitHub: secrets uit §15.2, *Workflow permissions* op *Read and
   write* + *Allow GitHub Actions to create and approve pull requests*, geen verplichte
   PR op `main` (of een uitzondering voor Actions).
9. **Docs:** README, ONBOARDING, architectuur-en-flows, eerste spec + plan 01.

### 15.2 GitHub-secrets

| Secret | Inhoud |
|---|---|
| `CLOUDFLARE_API_TOKEN` | Workers Scripts:Edit, Workers KV:Edit, R2:Edit |
| `CLOUDFLARE_ACCOUNT_ID` | account-ID |
| `UPDATE_SIGNING_KEY` | RSA-3072-privésleutel (PEM) voor het manifest |
| `ANDROID_KEYSTORE_B64` | release-keystore in base64 |
| `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_PASSWORD` | bij PKCS12 dezelfde waarde |
| `ANDROID_KEY_ALIAS` | alias, bv. de app-naam |

Het Access-service-token is **geen** GitHub-secret: het staat enkel op de gekoppelde
toestellen.

### 15.3 Wat je per project hernoemt

| Waar | Wat |
|---|---|
| `package.json` | `name`, versie terug naar `0.1.0` |
| `wrangler.jsonc` | `name`, KV-bindings, R2-bucketnaam |
| `capacitor.config.ts`, `android/` | `appId`, `appName`, Java-pakket |
| `src/platform/index.ts` | `WEB_ORIGIN` |
| `src/platform/updateKey.ts` | eigen publieke sleutel (nooit die van Binder) |
| `worker/shareApi.ts` | `API_HEADER` (`X-<App>-Api`) |
| `src/data/db.ts` | databasenaam, tabellen |
| `index.html`, `themes.ts`, `tokens.css` | thema-ids, kleuren, `localStorage`-sleutels (`<app>.theme`, `<app>.tripwire`) |
| `scripts/*`, workflows | bestandsnamen `<app>-X.Y.Z.apk`, bucketnaam, dummy-secret |

---

## 16. Wat niet meekopiëren

Dit is Binder-specifiek en hoort niet in het sjabloon:
- de kaartbronnen (Scryfall, TCGdex, YGOPRODeck) en hun rate limits;
- de prijs-refresh, wishlist-meldingen, gradering, masterset en Pokédex-data
  (`scripts/gen-pokedex.mjs`);
- de seizoensthema's en hun figuren (`components/season/`, `halloween*`);
- de inhoud van `messages.nl.ts`, de handleidingen en de specs/plannen.

Het **patroon** achter elk van die onderdelen (adapter per bron, langlopende taak met
voortgang en annuleren, whitelist-snapshot voor delen, lui geladen thema-extra's) neem
je wel mee.
