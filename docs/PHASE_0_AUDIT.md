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

## Vérification du journal Workers Builds — 2026-12-09

Le journal transmis à 14:17 UTC correspond à un **build réussi**, Build ID/version associé à la version `6787b6f6-7c4f-4a54-bcce-3f3418d073dd`. Il ne s’agit pas du journal de l’échec PR #2 (Build ID `8f60f8a2-ba3b-49a8-a271-48e195336332`).

Le journal réussi confirme deux anomalies de configuration :

- La commande `npx wrangler deploy` ne sélectionne aucun environnement malgré les environnements Wrangler définis. Le Worker a reçu `APP_ENV="development"`.
- Le `name` top-level Wrangler était `eds-clip-factory`, alors que le projet Cloudflare connecté attend `eds`. Workers Builds a remplacé le nom pendant ce déploiement, qui a malgré tout abouti.

La première anomalie prouve que le dernier déploiement réussi n’a pas sélectionné l’environnement Wrangler `production`. Même si la variable `APP_ENV` n’est pas actuellement lue par le Worker, le déploiement n’est pas correctement étiqueté/configuré.

La branche `phase-0/align-cloudflare-worker-name` aligne le nom top-level dans `wrangler.jsonc` avec le Worker existant. Ce changement ne crée aucune ressource. Il ne modifie pas les commandes ou paramètres du Dashboard.

### Opérations Dashboard restant requises

Dans Workers & Pages > `eds` > Settings > Builds, vérifier que `main` est la branche Production et que les branches non-production utilisent Worker Previews. Configurer la commande Production pour sélectionner explicitement l’environnement Wrangler `production`; configurer les previews selon la commande Worker Previews. Ne pas appliquer ces réglages avant d’avoir confirmé que l’environnement `production` cible bien le Worker `eds` et que ses variables/secrets sont corrects. Les paramètres du compte n’ont pas été modifiés.

Les docs Cloudflare indiquent que le nom de Worker du Dashboard et le `name` Wrangler doivent correspondre et que le déploiement d’un environnement se sélectionne avec `--env`; les branches non-production peuvent utiliser Worker Previews ([nom Wrangler et builds](https://developers.cloudflare.com/workers/ci-cd/builds/troubleshoot/), [build branches et previews](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/), [environnements Wrangler](https://developers.cloudflare.com/workers/wrangler/environments/)).

Le build transmis n’explique donc pas la cause du check PR #2 marqué `Not deployed`; les logs du Build ID en échec restent nécessaires pour confirmer cette cause.

