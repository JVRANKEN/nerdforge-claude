# nerdforge-claude

Een Claude Code-marketplace met één plugin, `nerdforge`: werkwijze-skills voor de
Nerdforge-apps (issues, releases, Notion en release-mails). Installeren gaat als
`nerdforge@nerdforge`.

## Skills

| Skill | Doet |
|---|---|
| `/nerdforge:create-issue` | Meldingen omzetten naar GitHub-issues en Notion-backlog |
| `/nerdforge:execute-issue` | Issues uitvoeren, ook catalogus-issues met een recept |
| `/nerdforge:add-feature` | Een functie uit de functiecatalogus toevoegen aan een app; met `--overzicht` per app zien wat er mist |
| `/nerdforge:new-app` | Een nieuwe app opzetten uit de catalogus |
| `/nerdforge:create-release` | Release voorbereiden en starten |
| `/nerdforge:create-releasenote-mail` | Release-mail met de release notes |
| `/nerdforge:update-notion` | Notion-documentatie in lijn brengen met de repo |
| `/nerdforge:show-stack` | De stack en gegevens van de app tonen |
| `/nerdforge:setup-nerdforge` | De plugin en configuratie instellen |

## Aansluiten

Zet dit in `.claude/settings.json` van de app-repo:

```json
{
  "extraKnownMarketplaces": {
    "nerdforge": { "source": { "source": "github", "repo": "JVRANKEN/nerdforge-claude" }, "autoUpdate": true }
  },
  "enabledPlugins": { "nerdforge@nerdforge": true }
}
```

Installeer de plugin daarna eenmalig in een terminal:

```bash
claude plugin install nerdforge@nerdforge --scope project
```

Updates komen binnen met `/plugin marketplace update nerdforge`, of vanzelf dankzij
`autoUpdate`.

## Een skill wijzigen

1. Maak een branch en pas de skill aan in `plugins/nerdforge/skills/`.
2. Verhoog de versie in `plugins/nerdforge/.claude-plugin/plugin.json`.
3. Voeg een regel toe aan `CHANGELOG.md` onder die versie.
4. Draai `npm test` en `npm run validate`.
5. Open een PR.

De configuratie die elke app zelf aanlevert staat beschreven in
`plugins/nerdforge/reference/config.md`.
