# Rapport d'audit — Phase 0 de la refonte EDS Studio

**Date :** 12 décembre 2026  
**Branche :** `refonte/eds-studio-v1-2026-12-12`  
**Commit contrôlé :** `aceb50d45c3e96cfab7d2896d7c3ba322810fc23`  
**Pull request :** [#14](https://github.com/6hh7gb2bdv-art/EDS/pull/14), ouverte en brouillon vers la branche de base Phase 1.

## 1. Lancement

- Création de la branche de refonte depuis `phase-1/r2-private-upload-2026-12-11`.
- Relecture du code frontend, du Worker, des tests, de la configuration Wrangler et des documents de référence.
- Inventaire de l'existant et des fonctions qui ne sont encore que des objectifs documentaires.

## 2. Vérification

### Code existant
- React, TypeScript et Vite sont présents.
- Worker Cloudflare et validation JWT Cloudflare Access présents.
- Interface d'import média et upload multipart navigateur → R2 présents.
- D1 conserve les métadonnées d'upload dans le modèle actuel.
- Tests couvrent l'authentification JWT et le refus d'une requête Worker sans jeton/configuration.

### Fonctionnalités absentes
Aucun moteur FFmpeg, découpage manuel/par intervalles, bibliothèque de templates intégrée au rendu, génération de variantes, prévisualisation des rendus ou export ZIP n'était présent dans le code audité.

### CI GitHub
Run #149 : **succès**.
- Installation des dépendances : réussie.
- Format : réussi.
- Lint : réussi.
- Tests unitaires : réussis.
- Build TypeScript/Vite : réussi.

Lien : https://github.com/6hh7gb2bdv-art/EDS/actions/runs/48908088172

### Preview Cloudflare
Build ID : `4376a4a4-7139-4e3e-af2e-e58646a466f9`  
Version : `24153089`  
URL Preview : https://refonte-eds-studio-v1-2026-12-12-eds.6hh7gb2bdv.workers.dev/  
Build command : `npx wrangler preview`  
Résultat : build et déploiement Preview réussis.

La page de l'application s'est chargée dans une session disposant de l'accès. `GET /api/health` a retourné HTTP 200 avec `status: ok`.

### Cloudflare Access
Le tableau de bord Zero Trust confirme une application Access de type Self-hosted couvrant les Preview URLs du Worker `eds`. La politique Allow exige l'appartenance au compte Cloudflare ; aucune règle d'accès anonyme n'est configurée et le comportement est default-deny.

Le contrôle par navigateur automatisé de `GET /api/private` a produit HTTP 200 et `{"status":"authenticated"}` dans deux essais présentés comme vierges. Ce résultat est contradictoire avec le code du Worker (vérification de `Cf-Access-Jwt-Assertion` avant toute route `/api/*`), les tests unitaires (401 sans jeton) et la politique Access observée. Le navigateur automatisé ne fournit pas la preuve des en-têtes effectivement transmis. **Ce résultat n'est donc pas retenu comme preuve d'accès anonyme, mais l'essai HTTP sans jeton à partir d'un client indépendant reste à refaire lors de l'audit final.** Aucun correctif applicatif n'est justifié sur la seule base de ce résultat ambigu.

### État du sous-système média historique
Sur Preview, le contrôle média a signalé :
- D1 : `unavailable`.
- Migration : `missing_or_unreadable`.
- R2 : `reachable`.
- Signer S3 : `missing`.

La route média n'est donc pas validée de bout en bout. Cela ne bloque pas la refonte documentaire : Phase 1 doit décider si l'upload R2 existant est conservé ou remplacé par un traitement local/temporisé, après comparaison mesurée. Aucune migration, variable, secret, bucket ou binding n'a été modifié pendant cet audit.

## 3. Corrections

- Remplacement de l'ancienne roadmap plateforme par la roadmap EDS Studio personnelle.
- Réécriture des spécifications pour le découpage manuel, par intervalles et mixte.
- Retrait du besoin des campagnes, gestion de comptes, calendrier éditorial, analytics et publication automatique.
- Suppression de la détection IA du périmètre.
- Mise à jour de l'état projet afin de distinguer code présent et fonctionnalités à construire.
- Pas de changement du code applicatif ou de ressources Cloudflare.

## 4. Validation de Phase 0

| Critère | Résultat |
|---|---|
| Périmètre fonctionnel cohérent | Validé |
| Inventaire du code existant | Validé |
| Architecture légère, décisions encore ouvertes documentées | Validé |
| Documents canoniques réécrits | Validé |
| CI GitHub | Validé |
| Build et déploiement Preview | Validé |
| Preview API de base | Validé |
| Politique Cloudflare Access Preview | Inspectée, default-deny |
| Test HTTP indépendant sans jeton | Non conclusif, à refaire à l'audit final |
| D1/R2/upload de l'ancien prototype | Partiel ; à réévaluer en Phase 1 |

**Décision : Phase 0 validée pour le recadrage produit, le socle documentaire et le déploiement Preview.** Les deux limites opérationnelles (test HTTP anonyme non conclusif et upload R2/D1 incomplet) restent explicitement ouvertes et sont reportées aux phases correspondantes ; elles ne sont pas déclarées résolues.

## 5. Déploiement et sécurité

- Preview déployé et accessible.
- Aucun déploiement Production.
- Aucune configuration Cloudflare modifiée.
- Aucun secret affiché, copié ou commité.
- Aucun code applicatif modifié.
- Aucune ressource distante créée ou supprimée.

La Phase 1 peut commencer sur la base de cette roadmap validée.
