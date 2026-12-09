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

Conserver une seule connexion Workers Builds au Worker `eds`. Pour ses builds de branche, utiliser la configuration `previews` rattachée à l'environnement Wrangler `production`, avec des variables et bindings Preview dédiés. Cela permet au Preview de branche d'utiliser les Preview settings sans créer une connexion persistante supplémentaire `eds-clip-factory-preview`.

- top-level `name: eds`, utilisé pour le Worker existant;
- `env.production.name: eds`, pour que le déploiement de `production` cible le Worker confirmé;
- `env.production.vars.APP_ENV: production`;
- `env.production.previews.vars.APP_ENV: preview`;
- bindings D1/R2 explicitement distincts dans `env.production` et dans `env.production.previews`;
- commandes Build distinctes pour le déploiement de `main` et les Previews de branches.

La section `env.preview` actuelle cible un Worker persistant `eds-clip-factory-preview` qui n'existe pas dans le compte et n'est pas nécessaire au modèle ci-dessus. La retirer serait une modification de code proposée, à réaliser seulement après validation de cette PR. Si l'équipe veut un Worker de staging persistant en plus des branch Previews, il faudra le traiter comme un environnement distinct, vérifier/créer son Worker plus tard, et configurer son intégration Workers Builds séparément.

Wrangler ne doit pas contenir d'identifiants inventés. Le fragment ci-dessous illustre la forme proposée et n'est pas un fichier déployable :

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
    "run_worker_first": ["/api/*"],
  },
  "vars": {
    "APP_ENV": "development",
  },
  "env": {
    "production": {
      "name": "eds",
      "vars": {
        "APP_ENV": "production",
        "ACCESS_TEAM_DOMAIN": "<valeur du domaine Access>",
        "ACCESS_AUD": "<audience de l'application Access>",
      },
      "d1_databases": [
        {
          "binding": "DB",
          "database_name": "<nom base Production>",
          "database_id": "<ID D1 Production>",
        },
      ],
      "r2_buckets": [
        {
          "binding": "MEDIA_BUCKET",
          "bucket_name": "<bucket R2 Production>",
        },
      ],
      "previews": {
        "vars": {
          "APP_ENV": "preview",
          "ACCESS_TEAM_DOMAIN": "<valeur du domaine Access>",
          "ACCESS_AUD": "<audience de l'application Access Preview>",
        },
        "d1_databases": [
          {
            "binding": "DB",
            "database_name": "<nom base Preview>",
            "database_id": "<ID D1 Preview>",
          },
        ],
        "r2_buckets": [
          {
            "binding": "MEDIA_BUCKET",
            "bucket_name": "<bucket R2 Preview>",
          },
        ],
      },
    },
  },
}
```

**Important :** ce fragment illustre la forme proposée, pas un fichier déployable. Les placeholders doivent rester absents du fichier réel. Les IDs et noms de ressources seront ajoutés seulement après création et vérification. La structure exacte doit être validée par la version Wrangler verrouillée dans le dépôt et par un dry-run avant de modifier les Build settings.

## Commandes Workers Builds proposées

Pour l'unique connexion Workers Builds associée à `eds` :

| Réglage            | Valeur proposée                             |
| ------------------ | ------------------------------------------- |
| Branche Production | `main`                                      |
| Build command      | `npm run build`                             |
| Root directory     | `/`                                         |
| Deploy command     | `npx wrangler deploy --env production`      |
| Preview builds     | Activés pour les branches autres que `main` |
| Preview command    | `npx wrangler preview --env production`     |

La commande Preview sélectionne l'environnement Wrangler `production`, mais Wrangler applique les réglages de branche isolés déclarés dans `env.production.previews`. Elle ne promeut pas le déploiement Production. Les commandes Deploy et Preview doivent toutes deux préciser l'environnement Wrangler; `npx wrangler deploy` seul sélectionne la configuration top-level. Les variables de build Cloudflare sont distinctes des variables runtime déclarées dans Wrangler.

## Valeurs à configurer manuellement

Dans Workers & Pages > Worker > Settings > Variables and Secrets, pour **chaque environnement** :

- `ACCESS_TEAM_DOMAIN` : domaine Cloudflare Access utilisé pour retrouver les clés JWKS; valeur confirmée depuis la configuration du compte.
- `ACCESS_AUD` : audience de l'application Access utilisée par le Worker; valeur récupérée depuis cette application.
- Déclarer ces deux valeurs de configuration comme variables runtime non secrètes dans Production et dans la section Preview. Elles ne sont ni un token utilisateur ni un secret de signature.
- `APP_ENV` est géré par Wrangler : `production` dans `env.production.vars`, `preview` dans `env.production.previews.vars`. Ne pas saisir cette valeur comme variable de build.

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

