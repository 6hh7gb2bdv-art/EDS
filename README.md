# EDS Clip Factory

Application privée mobile-first de préparation, génération et validation de vidéos courtes.

## Phase actuelle

Phase 4 — prototype comparatif du moteur FFmpeg. Les Phases 0 à 3 sont validées. Le choix entre rendu local FFmpeg.wasm et rendu serveur isolé n'est pas encore arrêté ; aucun service payant supplémentaire ni déploiement Production n'est autorisé.

## Prérequis

- Node.js 22+
- npm
- Compte Cloudflare avec Workers Paid pour les phases Containers ultérieures
- Accès au dépôt GitHub

## Développement local

```bash
npm ci
npm run dev
```

## Vérifications

```bash
npm run format:check
npm run lint
npm test
npm run build
```

## Cloudflare

La configuration Worker/Static Assets se trouve dans `wrangler.jsonc`. Les environnements `preview` et `production` sont séparés. Les ressources D1/R2 et les identifiants Access doivent être créés/configurés dans le compte Cloudflare avant déploiement ; aucun identifiant fictif n'est utilisé dans le dépôt.

Voir :

- `docs/PHASE_4_BENCHMARK.md` — critères et protocole de comparaison des moteurs.
- `docs/PHASE_4_PROTOTYPES.md` — lancement des prototypes et résultats intermédiaires.
- `docs/SECURITY.md`
- `docs/ROLLBACK.md`
- `docs/GITHUB_RESEARCH.md`
- `docs/PHASE_0_AUDIT.md` — état de l'audit et gate de clôture Phase 0
- `docs/reference/README.md` — emplacement des trois documents de référence originaux

## Documents de référence

Les originaux du 6 décembre 2026 sont intégrés sans réécriture :

- [`PROJECT_STATE.md`](PROJECT_STATE.md) — cadrage et décisions verrouillées.
- [`SPECIFICATIONS.md`](SPECIFICATIONS.md) — spécifications fonctionnelles V1.
- [`docs/ROADMAP.md`](docs/ROADMAP.md) — feuille de route technique officielle, phases 0 à 8.
- [`docs/reference/README.md`](docs/reference/README.md) — index documentaire.

Suivre les critères de sortie et l'ordre définis par la roadmap. Ne pas déclarer une phase terminée sans ses vérifications et son déploiement validés. Ne pas démarrer une phase suivante avant validation explicite de la phase courante.
