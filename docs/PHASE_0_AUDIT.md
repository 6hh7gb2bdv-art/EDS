# Audit de clôture — Phase 0

- Audit effectué : 2026-12-09
- Branche auditée : `main`
- Commit audité : `716999c04a619305c729adf605d16a587d08694e`

## Décision

La Phase 0 reste **ouverte**. Le socle logiciel est fusionné et la CI du commit audité est verte. Le déploiement public et le refus anonyme d’une route privée sont vérifiés par HTTP. La configuration du compte Cloudflare, le parcours Access avec un JWT valide, les limites de coût et la validation complète sur iOS restent à vérifier.

Aucune ressource D1/R2 ou fonctionnalité d’upload n’est créée par cet audit.

## Preuves vérifiées

- PR #1 est fusionnée dans `main`.
- La dernière exécution CI connue sur le commit audité a réussi.
- `GET https://eds.6hh7gb2bdv.workers.dev/api/health` : HTTP 200, JSON de santé attendu.
- `GET https://eds.6hh7gb2bdv.workers.dev/api/private`, sans identité : HTTP 401 et corps `{"error":"unauthorized"}`.
- `GET https://eds.6hh7gb2bdv.workers.dev/` : HTTP 200, HTML et assets de l’application.
- Les réponses API observées portent `Cache-Control: no-store` et `X-Content-Type-Options: nosniff`.
- Le workflow CI limite les permissions à `contents: read`.
- Aucun secret réel n’a été repéré dans les fichiers visibles de `main`; `.env.example` ne contient que des valeurs fictives.

Ces contrôles publics ne remplacent pas une inspection des paramètres privés GitHub ou Cloudflare.

## Dépôt et CI

Le dépôt ne contient pas de checkout local au moment de cet audit. L’arborescence GitHub contient le socle React/TypeScript/Vite, Worker, tests, CI et les documents sécurité/rollback/recherche.

`wrangler.jsonc` déclare des environnements Preview et Production et leurs noms de Worker, mais aucun binding D1/R2 ni configuration Access. Aucun schéma/migration D1 ou roadmap détaillée/pack fonctionnel n’est présent dans l’arborescence examinée. Le README référence un pack fonctionnel et une roadmap qui doivent être ajoutés au dépôt ou liés à leur emplacement canonique.

## Cloudflare Access — à vérifier dans le compte

Le Worker refuse l’accès privé en l’absence de configuration/token et son code vérifie issuer, audience, RS256, signature via JWKS, expiration et `nbf` lorsqu’il est présent. Les requêtes anonymes ne prouvent pas le comportement avec un JWT signé valide ni les cas de tokens invalides.

L’URL `workers.dev` sert la page racine sans authentification. Confirmer si cette URL est une cible publique de test. Si l’application doit être privée, vérifier l’application Access et la politique sur chaque hostname prévu.

### Tests manuels requis

Sur Preview puis Production, sans désactiver la protection :

1. Vérifier que la politique Access ne permet que l’identité attendue.
2. Confirmer `ACCESS_TEAM_DOMAIN` et `ACCESS_AUD` contre l’issuer et l’audience de l’application.
3. Vérifier une route privée sans JWT : HTTP 401.
4. Vérifier un JWT valide : accès attendu.
5. Vérifier les JWT altérés, mauvais issuer, mauvaise audience, expirés et pas encore valides : refus.
6. Confirmer la réponse et les en-têtes HTTP, et vérifier que les logs n’exposent aucun token.

## D1 et R2 — état Git vérifié, compte à inspecter

Aucun binding D1/R2, schéma D1, migration, bucket ou secret n’est déclaré dans le dépôt. Cela ne permet pas de conclure si des ressources existent déjà dans le compte.

Avant la Phase 1, relever pour Preview et Production : ressources et identifiants, bindings, droits d’accès, état d’exposition publique du bucket, politique de cycle de vie/rétention, CORS nécessaire au domaine applicatif, règles de suppression/récupération et responsabilités de sauvegarde. Ne créer aucun schéma D1 sans consulter les spécifications fonctionnelles. Ne rendre aucun bucket public.

## Sécurité GitHub et Cloudflare

- CI observée : `permissions: contents: read`; aucune étape de déploiement ne figure dans le workflow audité.
- Vérifier les secrets, règles de branche, protections et permissions d’installation GitHub dans le compte.
- Vérifier les variables/secrets Cloudflare distinctement pour Preview et Production.
- Confirmer les domaines, routes et versions actuellement déployées, leur commit source, ainsi que l’historique de déploiement/rollback.
- Vérifier les alertes et limites de dépenses du compte avant d’utiliser des produits payants ou de lancer des traitements.
- Ne jamais inscrire d’identifiants ou secrets dans Git ou le bundle navigateur.

## Coûts — repères à revalider avant engagement

Les tarifs dépendent du plan et évoluent. Les valeurs ci-dessous sont des repères publiés, pas un devis du compte EDS :

- Workers Paid : minimum indiqué de 5 USD/mois par compte, puis quotas inclus et dépassements selon requêtes/CPU.
- D1 : facturation par lignes lues/écrites et stockage au-delà des quotas inclus; pas de coût de capacité inactive selon le modèle publié.
- R2 Standard : stockage et opérations facturés, sortie réseau gratuite. Cloudflare annonce 0,0185 USD/Go-mois à partir du 1er janvier 2027 pour les nouveaux abonnements pay-as-you-go (les tarifs d’abonnements existants changent le 15 mars 2027).
- Workflows : requêtes, CPU, étapes et stockage d’état.
- Containers : CPU, mémoire et disque actifs; vérifier les allocations incluses et les dépassements.

Références : [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [D1](https://developers.cloudflare.com/d1/platform/pricing/), [R2](https://developers.cloudflare.com/r2/pricing/), [changement de tarifs R2 annoncé](https://developers.cloudflare.com/changelog/post/2026-12-08-r2-pricing-update/), [Workflows](https://developers.cloudflare.com/workflows/reference/pricing/), [Containers](https://developers.cloudflare.com/containers/platform/pricing/).

À consigner dans le compte rendu de clôture : plan actif, limites de dépenses, alertes, budget mensuel approuvé, hypothèses d’usage et responsable de suivi. Aucun rendu coûteux avant validation du budget.

## Checklist Safari iOS

### Déjà rapporté

- Depuis Safari sur iPhone, les réponses des endpoints de santé et privés ont été observées. Les captures initiales ne confirmaient pas les codes HTTP; l’audit présent a vérifié 200 et 401 depuis une requête HTTP, mais pas depuis Safari.

### Restant à effectuer

- Ouvrir la page dans Safari iOS et confirmer le parcours Access.
- Vérifier affichage, viewport, navigation, chargement des assets et erreurs réseau sur iPhone.
- Vérifier les retours après expiration de session et reconnexion.
- Documenter modèle d’iPhone, version iOS/Safari, hostname, date et résultat.
- La sélection de fichiers, l’upload et ses interruptions relèvent des essais de la Phase 1, après clôture de la Phase 0.

## Actions manuelles et gate de clôture

1. Reconnecter l’accès au compte Cloudflare et réaliser les vérifications Access, déploiement, bindings, ressources, exposition R2 et coûts décrites ci-dessus.
2. Produire les résultats des tests JWT valides/invalides sur Preview et Production.
3. Ajouter ou référencer dans le dépôt le pack fonctionnel et la roadmap canoniques.
4. Terminer la checklist Safari iOS.
5. Mettre à jour ce rapport avec les preuves datées et faire passer la CI sur la branche de clôture.

La Phase 1 ne démarre qu’après ces éléments et validation explicite de la clôture Phase 0.

## Échec du déploiement Cloudflare — PR #2

Sur le commit `9137bafd7cd423581f23e1c031e00c36734d80ad`, le check GitHub `Workers Builds: eds` de l’application Cloudflare Workers and Pages est terminé avec le résultat `failure`. Le check indique la cible `production`, le Build ID `8f60f8a2-ba3b-49a8-a271-48e195336332` et le statut rapporté `Not deployed`. Le check CI GitHub `quality` du même commit est réussi.

La sortie visible du check Cloudflare ne contient que les liens vers le build et le Worker; elle n’inclut aucun message d’erreur et indique zéro annotation. Le lien du build mène au Dashboard Cloudflare. Les journaux détaillés ne sont pas disponibles via l’API GitHub de logs Actions (ce check est externe à Actions), et la connexion Cloudflare n’est pas authentifiée dans l’environnement de travail.

**Cause racine exacte non déterminée.** Les preuves situent l’échec dans le check de build/déploiement Cloudflare, séparément de la CI applicative. Le workflow `.github/workflows/ci.yml` n’a aucune étape de déploiement Cloudflare. Les informations disponibles ne permettent pas de départager une configuration Cloudflare (build/deployment ou intégration Git), le contexte de déclenchement Production, ou un échec de build causé par la configuration/code. Aucun secret, binding ou paramètre de production n’a été modifié.

### Correction proposée et preuve requise

Ne pas changer le workflow ni le code Worker tant que le journal Cloudflare complet n’a pas identifié la première erreur. Récupérer le détail du Build ID ci-dessus dans Cloudflare Dashboard, puis corriger uniquement la cause démontrée. Si les logs montrent une erreur source/build, corriger sur cette branche et relancer CI et build preview; si les logs montrent une intégration ou un contexte d’environnement, faire valider les réglages manuels Cloudflare avant toute modification. Ne pas redéployer en Production pour tester.

## Références fonctionnelles absentes

Un espace neutre est préparé sous `docs/reference/`. Il ne contient pas les documents d’origine et n’en remplace aucun; leurs titres canoniques et leur contenu restent à fournir.

## Contrôle complémentaire — 2026-12-10

Ce complément conserve le rapport initial comme photographie historique et consigne les vérifications postérieures. Il ne remplace pas les preuves manuelles requises et ne clôture pas la Phase 0.

### Dépôt et dépendances des pull requests

Branche `main` contrôlée le 10 décembre 2026 : commit `714a10076ae644142afa15b8440626af44c756f5`.

État GitHub observé :

- [PR #5 — documents de référence](https://github.com/6hh7gb2bdv-art/EDS/pull/5) : `docs/reference-pack-2026-12-06` vers `main` ; ouverte, non fusionnée.
- [PR #7 — proposition environnements](https://github.com/6hh7gb2bdv-art/EDS/pull/7) : `cloudflare/environment-isolation-proposal` vers la PR #5 ; ouverte, non fusionnée.
- [PR #8 — Wrangler / Worker Previews](https://github.com/6hh7gb2bdv-art/EDS/pull/8) : `fix/wrangler-preview-config-2026-12-09` vers la PR #7 ; ouverte, non fusionnée.
- [PR #9 — tests JWT Access](https://github.com/6hh7gb2bdv-art/EDS/pull/9) : `phase-0/access-jwt-tests-2026-12-09` vers la PR #8 ; ouverte, non fusionnée.

Les SHA concordent entre les dépendances successives : PR #5 tête `7bfd125fbea1bc46a8f7eb707a95978c94afe092` = PR #7 base ; PR #7 tête `ea038df2cd93b1d646d13ccb6fcfe8ca0545d82e` = PR #8 base ; PR #8 tête `f4abc4afae68a85d796faf3a74d7286c8aa91052` = PR #9 base. L'empilement #5 → #7 → #8 → #9 est cohérent au contrôle.

La PR #5 contient bien les documents canoniques `PROJECT_STATE.md`, `SPECIFICATIONS.md` et `docs/ROADMAP.md`, mais ils ne sont pas encore présents sur `main` tant que cette PR n'est pas fusionnée. Les fichiers ont été relus sur sa branche. Les documents de cadrage décrivent les décisions et la cible V1 ; l'état opérationnel actuel reste celui du rapport d'audit et des preuves de dépôt, pas les anciens tableaux de statut initiaux.

La [PR #3](https://github.com/6hh7gb2bdv-art/EDS/pull/3) est toujours ouverte, avec `main` comme base. Elle modifie `wrangler.jsonc`, `src/worker.test.ts` et ce rapport d'audit. Son changement Wrangler se limite à renommer le Worker top-level en `eds`, tandis que la PR #8 remplace également le modèle d'environnements nommé par le modèle racine Worker Previews et verrouille Wrangler. Les ajouts de tests Access de #3 recouvrent en grande partie les tests plus granulaires apportés par #9. Ne pas fusionner #3 en parallèle ; effectuer une revue de redondance avant de la fermer ou de la remplacer.

### CI GitHub et Workers Builds

Sur la tête actuelle de la PR #9 (`c36d2d0fd879c0e47ea2135804fa740cc0418d41`) :

- GitHub Actions, run [#83](https://github.com/6hh7gb2bdv-art/EDS/actions/runs/48354601285) : terminé avec succès.
- Les étapes observées sont toutes vertes : installation, format, lint, tests unitaires et build.
- Le check externe Cloudflare `Workers Builds: eds` est terminé avec succès sur le Preview de la branche #9.
- Le check Workers Builds de la PR #8 est également réussi en mode Preview.
- Les checks Workers Builds des PR #5 et #7 ont, eux, échoué sur des cibles indiquées `production`. Ne pas confondre ces anciens résultats avec les builds Preview réussis des PR #8 et #9.

Ces résultats prouvent la réussite de la CI applicative et du check de build Preview. Ils ne prouvent pas à eux seuls le comportement HTTP de l'URL Preview, la politique Access du compte, ni l'isolation effective des ressources.

### Configuration et sécurité

La configuration `wrangler.jsonc` portée par la PR #8 a été relue :

- nom Worker racine : `eds` ;
- `preview_urls: true` ;
- `previews.vars.APP_ENV = "preview"` ;
- aucun binding D1/R2 dans cette configuration ;
- aucun environnement Wrangler persistant `preview` ou `production`.

Le code Worker attend toujours `ACCESS_TEAM_DOMAIN` et `ACCESS_AUD` pour valider un JWT Access et échoue en mode fermé lorsque ces valeurs sont absentes. Le bloc `previews.vars` de la PR #8 ne déclare que `APP_ENV`. Les valeurs Access pourraient être configurées séparément dans Workers Builds / le Dashboard, mais leur présence et leur portée sur les Previews ne sont pas démontrées par le dépôt. À vérifier explicitement dans le compte avant de considérer l'authentification Preview fonctionnelle.

L'API GitHub indique également que la branche `main` n'est pas protégée (`protected=false`, protection désactivée). Cela contredit le principe de la roadmap demandant une branche principale protégée. Aucune règle GitHub n'a été modifiée pendant cet audit.

### Vérifications qui restent non prouvées

- Aucun résultat HTTP indépendant n'a été obtenu pour le Preview pendant ce contrôle ; ne pas déclarer `/api/health = 200` ni `/api/private = 401` pour ce Preview sur cette seule base.
- Aucun test réel de JWT Cloudflare Access autorisé / refusé n'a été effectué sur le compte.
- Aucune politique Cloudflare Access, application, variable ou secret n'a été inspecté dans le Dashboard.
- Aucun essai tactile complet dans Safari iOS ni test desktop réel n'est consigné par ce contrôle.
- Les alertes, limites de dépenses, plan actif et plafond budgétaire du compte ne sont pas vérifiés.
- L'existence éventuelle de ressources D1/R2 dans le compte n'est pas déductible de l'absence de bindings dans le dépôt ; l'inventaire Cloudflare reste nécessaire.

La roadmap canonique demande par ailleurs des bindings D1/R2 en Preview en Phase 0, tandis que le découpage opérationnel retenu pour cette reprise place la création du bucket R2 dans la Phase 1, après contrôle des coûts. Cette frontière doit être clarifiée avant toute création de ressource ; aucune ressource ne doit être créée sur la seule base de cette mention documentaire.

### Décision de phase et prochain contrôle

La Phase 0 reste **ouverte**. La CI et le build Preview ont progressé, mais les critères suivants restent bloquants :

1. Activer et vérifier la protection de `main` avec les contrôles requis.
2. Vérifier dans Cloudflare les variables/secrets Access propres au Preview et la politique protégeant les hostnames Preview, sans modifier Production.
3. Effectuer les essais HTTP de Preview et les essais réels iPhone Safari / navigateur desktop ; consigner appareil, version, URL, date, code HTTP et résultat.
4. Vérifier le plan, les alertes et les limites de dépenses ; faire approuver un plafond avant tout service ou rendu facturable.
5. Clarifier dans la documentation la frontière entre bindings Preview de Phase 0 et création du bucket R2 en Phase 1.

Aucun merge, déploiement Production, changement de configuration Cloudflare, création de bucket/base/Container/Workflow ou activation de service payant n'a été effectué dans le cadre de ce complément. La Phase 1 reste bloquée jusqu'à validation explicite de la clôture Phase 0.


### Mise à jour après le complément documentaire — 2026-12-10

La roadmap a été corrigée dans cette branche pour lever la contradiction de ressources :

- Phase 0 : aucune création de bucket/base D1, binding de stockage, Container ou Workflow métier. Elle valide le socle, les politiques Access, l'isolation et les tests sans activer de ressource facturable.
- Phase 1 : création des ressources Preview nécessaires au prototype d'upload (bucket R2 privé et métadonnées D1), uniquement après clôture formelle de Phase 0 et approbation explicite du budget.
- Aucun fallback Preview vers Production ; les ressources Preview et Production restent séparées.

La documentation Cloudflare consultée confirme qu'un Worker peut être protégé par Access en ciblant ses previews uniquement (`preview_worker`) ou tous les previews du compte (`all_preview_workers`). Les Preview URLs `workers.dev` sont publiques par défaut lorsqu'aucune politique Access ne les protège. Il faut donc inspecter et valider cette politique dans le Dashboard, et non déduire la protection de la seule validation JWT dans le code Worker. Références : [Cloudflare Access for Workers](https://developers.cloudflare.com/workers/configuration/cloudflare-access/) et [Workers.dev access](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/).

Le check Cloudflare de la PR #10 a confirmé un build Preview réussi pour le commit `dc0068777fb40d877547ff851d229df67b75c3bf`. Le commentaire Cloudflare associé a fourni l'URL de déploiement exacte : [https://7cbcff51-eds.6hh7gb2bdv.workers.dev](https://7cbcff51-eds.6hh7gb2bdv.workers.dev). Une tentative de requête HTTP depuis l'environnement de travail n'a pas abouti à cause d'un échec de résolution DNS ; aucun code HTTP n'est donc attesté. Le build réussi ne doit pas être présenté comme un test HTTP.

Le compte Cloudflare n'est pas connecté à un outil de gestion accessible dans cette conversation. Aucun secret, variable, application Access, règle, plan, spending limit ou alerte n'a été lu ou modifié. Aucun plugin Cloudflare disponible n'a été trouvé lors de la recherche d'intégration.

### Proposition budgétaire à approuver — non activée

Pour limiter le risque financier, proposition de plafond de dépenses incrémentales EDS à **10 USD par mois**, avec alerte interne à 5 USD et arrêt des essais dès que le seuil est atteint. Cette enveloppe vise uniquement le prototype d'upload Phase 1 et les tests limités ; elle exclut Containers/FFmpeg, Workflows métier et rendus vidéo, qui feront l'objet d'une décision séparée après benchmark.

Ce plafond est une limite de pilotage proposée, pas une garantie de blocage automatique des factures. Le plan actif, les dépenses existantes, les alertes disponibles et la possibilité d'un véritable hard limit doivent être vérifiés dans le compte avant approbation. Le plafond n'est pas approuvé par le présent audit et aucune ressource payante n'est activée.

Références tarifaires officielles consultées : [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) et [Containers pricing](https://developers.cloudflare.com/containers/platform/pricing/).

### Essais manuels encore attendus

Les essais nécessitent une session Cloudflare Access autorisée et les appareils réels. Ils ne peuvent pas être remplacés par la CI :

1. Safari iPhone : ouvrir l'URL Preview, vérifier la page d'authentification, se connecter, puis vérifier l'accès autorisé. Ouvrir un onglet privé ou utiliser une session déconnectée pour vérifier le refus anonyme.
2. Ordinateur : répéter les mêmes scénarios dans un navigateur desktop.
3. HTTP/API : `GET /api/health` doit répondre comme prévu ; `GET /api/private` sans JWT valide doit retourner 401 ; avec session Access valide, la requête doit franchir la validation JWT et aboutir au statut applicatif attendu (actuellement 404 tant que la route privée métier n'est pas implémentée).
4. Vérifier également qu'un token expiré ou d'une mauvaise audience est refusé.

Consigner pour chaque essai : appareil/navigateur/version, URL, date/heure, statut HTTP, redirection observée et résultat. Ne pas transmettre de cookie, JWT, secret ou capture contenant un identifiant sensible.

**État : Phase 0 toujours ouverte.** La clôture attend les vérifications du Dashboard Cloudflare, les tests HTTP/Access réels, les essais appareils et l'approbation explicite du plafond financier.
