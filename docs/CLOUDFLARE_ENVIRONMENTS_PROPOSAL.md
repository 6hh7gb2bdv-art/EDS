# Proposition — environnements Cloudflare EDS

**Statut :** proposition uniquement. Aucun fichier Wrangler, paramètre Dashboard, secret, binding, Worker ou ressource Cloudflare n'est modifié par ce document.

Cette proposition s'appuie sur les références officielles du dépôt et sur les constats fournis depuis Cloudflare Dashboard. Elle doit être validée avant toute application ou tout déploiement.

## État observé

- Le Worker relié à Workers Builds est `eds`; la branche Production est `main`.
- Build command : `npm run build`; Deploy command actuel : `npx wrangler deploy`; racine : `/`.
- La commande Deploy ne sélectionne aucun environnement Wrangler. Lorsqu'il y a plusieurs environnements, elle peut déployer la configuration top-level. Le journal fourni a montré `APP_ENV=development`.
- `main/wrangler.jsonc` déclare le nom top-level `eds-clip-factory`, `env.preview.name=eds-clip-factory-preview`, et `env.production.name=eds-clip-factory`.
- La PR #3 aligne le nom top-level sur `eds`, mais garde les deux noms d'environnement existants. Elle ne suffit donc pas à garantir que `production` cible le Worker `eds`.
- Dans le compte vérifié, seul le Worker `eds` est présent parmi ces noms. Les Workers `eds-clip-factory` et `eds-clip-factory-preview` ne sont pas présents.
- R2 est disponible mais aucun bucket n'est créé. Aucun binding D1/R2 n'est actuellement raccordé selon les informations du Dashboard.
- `src/worker.ts` lit uniquement `ACCESS_TEAM_DOMAIN` et `ACCESS_AUD` pour valider le JWT Cloudflare Access. La vérification cryptographique utilise les clés JWKS publiques de l'issuer; aucun secret de signature Access n'est requis dans le Worker.
- `package.json` fournit `build`, `lint`, `test` et `format:check`. Le workflow GitHub ne déploie pas vers Cloudflare; il exécute les contrôles qualité.

## Modèle cible proposé

Conserver le Worker de production `eds` et faire sélectionner explicitement `production` par Workers Builds pour les commits de `main`. Les branches utilisent la commande Preview Wrangler et une configuration Preview propre.

Le modèle Wrangler à valider est :

- top-level `name: eds`, utilisé pour le Worker existant;
- `env.production.name: eds`, de façon à rattacher explicitement le déploiement de l'environnement `production` au Worker confirmé;
- `env.production.vars.APP_ENV: production`;
- `env.preview.name: eds-clip-factory-preview` comme Worker persistant de base, sous réserve de confirmer le nom souhaité et sa création ultérieure;
- `env.preview.vars.APP_ENV: preview`;
- un bloc `previews` sous `env.preview`, avec `APP_ENV: preview` et les bindings Preview. Les builds de branches doivent employer `npx wrangler preview --env preview` afin que le Preview parte de cet environnement.

Ce modèle nécessite que la Preview soit configurée dans Workers Builds pour le Worker de base correspondant à `env.preview.name), ou qu'une connexion Workers Builds distincte soit établie pour ce Worker. Le Dashboard fourni n'établit actuellement que la connexion `eds`; la compatibilité effective de cette connexion avec le Preview Wrangler ciblé reste à confirmer avant mise en place. Ne pas faire pointer un Preview sur les ressources de production pour éviter de créer un second Worker.

Wrangler ne doit pas contenir d'identifiants inventés. Les champs suivants sont des emplacements à remplir seulement après création et vérification des ressources dans l'environnement correspondant :

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "eds",
  "main": "src/worker.ts",
  "compatibility_date": "2026-12-06",
  "compatibility_flags": ["nodejs_compat"],
  "assets": {
    "directory": "./dist",
    "binding": "ASSETS",
    "run_worker_first": ["/api/*"]
  },
  "vars": {
    "APP_ENV": "development"
  },
  "env": {
    "preview": {
      "name": "eds-clip-factory-preview",
      "vars": {
        "APP_ENV": "preview",
        "ACCESS_TEAM_DOMAIN": "<valeur du domaine Access>",
        "ACCESS_AUD": "<audience de l'application Access>"
      },
      
      "d1_databases": [
        {
          "binding": "DB",
          "database_name": "<nom base Preview>",
          "database_id": "<ID D1 Preview>"
        }
      ],
      "r2_buckets": [
        {
          "binding": "MEDIA_BUCKET",
          "bucket_name": "<bucket R2 Preview>"
        }
      ],
      "previews": {
        "vars": {
          "APP_ENV": "preview",
          "ACCESS_TEAM_DOMAIN": "<valeur du domaine Access>",
        "ACCESS_AUD": "<audience de l'application Access>"
        },
        "d1_databases": [
          {
            "binding": "DB",
            "database_name": "<nom base Preview>",
            "database_id": "<ID D1 Preview>"
          }
        ],
        "r2_buckets": [
          {
            "binding": "MEDIA_BUCKET",
            "bucket_name": "<bucket R2 Preview>"
          }
        ]
      }
    },
    "production": {
      "name": "eds",
      "vars": {
        "APP_ENV": "production",
        "ACCESS_TEAM_DOMAIN": "<valeur du domaine Access>",
        "ACCESS_AUD": "<audience de l'application Access>"
      },
      
      "d1_databases": [
        {
          "binding": "DB",
          "database_name": "<nom base Production>",
          "database_id": "<ID D1 Production>"
        }
      ],
      "r2_buckets": [
        {
          "binding": "MEDIA_BUCKET",
          "bucket_name": "<bucket R2 Production>"
        }
      ]
    }
  }
}
```

**Important :** ce fragment illustre la forme proposée, pas un fichier déployable. Les placeholders doivent rester absents du fichier réel. La structure des bindings peut nécessiter un ajustement à la version Wrangler verrouillée dans le dépôt. Les valeurs d'Access doivent être fournies séparément pour Preview et Production. `ACCESS_AUD` est actuellement indiqué comme secret requis par le modèle, à confirmer selon la politique du projet; il ne faut jamais y mettre le JWT d'un utilisateur.

Le nom de binding logique `DB`/`MEDIA_BUCKET` peut rester le même dans chaque environnement; les identifiants physiques doivent être différents. Les sections bindings et vars sont non héritables : les recopier explicitement sous les environnements, et sous `previews` pour les Preview de branches.

## Commandes Workers Builds proposées

Pour la configuration Workers Builds associée à `eds` :

| Réglage | Valeur proposée |
| --- | --- |
| Branche Production | `main` |
| Build command | `npm run build` |
| Root directory | `/` |
| Deploy command | `npx wrangler deploy --env production` |
| Preview builds | Activés pour les branches non-`main` |
| Preview command | `npx wrangler preview --env preview` |

La commande Preview n'est applicable que si le Worker de base `env.preview.name` et son association Workers Builds sont opérationnels. Les docs Cloudflare demandent d'inclure `--env` dans les commandes Deploy et Preview quand on utilise des environnements Wrangler persistants. Elles distinguent les variables d'exécution configurées dans Wrangler des variables de build Cloudflare. Ne pas ajouter `APP_ENV` aux variables de build en croyant que cela configure le Worker runtime.

## Valeurs à configurer manuellement

Dans Workers & Pages > Worker > Settings > Variables and Secrets, pour **chaque environnement** :

- `ACCESS_TEAM_DOMAIN` : domaine d'équipe Cloudflare Access attendu par le code; valeur confirmée par le propriétaire Cloudflare.
- `ACCESS_AUD` : audience de l'application Access correspondante; valeur obtenue depuis cette application Access.
- Les deux variables Access sont des valeurs de configuration runtime, pas des credentials. Déclarer chacune comme variable non secrète sauf exigence de politique contraire.
- `APP_ENV` est une variable runtime non secrète proposée dans Wrangler (`preview` ou `production`), pas une valeur à saisir comme secret de build.

Le Worker reçoit le JWT dans `Cf-Access-Jwt-Assertion`; le secret de signature n'est ni requis ni à copier. Les variables de build et secrets de build Workers Builds ne sont pas nécessaires pour ces contrôles runtime. Aucun token/API key Cloudflare ne doit être ajouté au dépôt ou au bundle navigateur.

## Séparation des ressources prévue

- **Preview :** base D1 et bucket R2 dédiés, noms distincts et sans données de production; migrations uniquement vers cette base. Bucket privé.
- **Production :** ressources dédiées déjà validées séparément avant raccordement; bucket privé; aucune migration de production manuelle.
- Ne pas réutiliser un même ID de base, nom de bucket, secret de service ou valeur de configuration entre Preview et Production.
- Ne pas fournir de fallback qui choisit une ressource Production quand un binding Preview manque. En Preview, l'absence de binding doit échouer fermement.
- Garder le Worker limité aux contrôles JSON et URLs signées; les octets média vont directement du navigateur vers R2. D1 reste réservé aux métadonnées.

Aucune ressource n'est à créer dans le cadre de cette PR de préparation.

## Vérifications d'isolation avant déploiement

1. **Configuration statique** : analyser le résultat Wrangler pour les deux environnements; confirmer `APP_ENV` attendu et bindings présents dans chacun. Échouer la CI si IDs D1 ou noms de buckets Preview/Production sont identiques.
2. **Dry-run** : exécuter `npm run build`, puis `npx wrangler deploy --dry-run --env production` et `npx wrangler preview --dry-run --env preview` si la version Wrangler prend en charge ce mode. Vérifier les noms Worker/bindings effectifs sans upload.
3. **Preview isolé** : après validation et raccordement, exécuter dans Preview une écriture D1 avec un identifiant sentinelle et un objet R2 sentinelle; vérifier leur présence uniquement dans les ressources Preview et leur suppression.
4. **Garde production** : pendant le test Preview, vérifier depuis Dashboard/CLI que la base et le bucket de Production ne changent pas. Ne jamais tester l'absence d'isolation en écrivant une sentinelle en Production.
5. **Preview d'une branche** : vérifier `APP_ENV=preview`, URL de Preview, application Access, bindings Preview et upload direct navigateur→R2; aucun transfert média via le Worker.
6. **Production** : un déploiement de production est une étape distincte, après revue et autorisation explicite. Vérifier d'abord par inspection de configuration que les IDs pointent vers les ressources Production attendues; ne pas utiliser de fichier média de test.

Les dry-runs de déploiement ne prouvent ni le routage Dashboard, ni le CORS réel, ni l'isolation d'un vrai bucket; ces points requièrent un test Preview authentifié après approbation.

## Questions à résoudre avant application

- Confirmer que le nom de Production doit rester `eds` pour l'environnement Wrangler `production`.
- Choisir le nom du Worker persistant de base Preview et confirmer comment il sera relié à Workers Builds.
- Confirmer les valeurs d'`ACCESS_TEAM_DOMAIN` et `ACCESS_AUD` dans chaque environnement; ces identifiants de configuration ne sont pas des clés d'accès. Aucune valeur n'est incluse ici.
- Confirmer l'application Access et les domaines autorisés pour Preview et Production.
- Confirmer les noms et IDs des futures ressources D1/R2, leur rétention et le budget.

## Références Cloudflare

- [Wrangler environments](https://developers.cloudflare.com/workers/wrangler/environments/)
- [Workers Builds configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)
- [Advanced setups with Wrangler environments](https://developers.cloudflare.com/workers/ci-cd/builds/advanced-setups/)
- [Preview configuration and resources](https://developers.cloudflare.com/workers/previews/configuration/)
- [Worker variables and secrets](https://developers.cloudflare.com/workers/configuration/environment-variables/)
