# Proposition — environnements Cloudflare EDS

**Statut :** préparation uniquement. Cette proposition ne modifie aucun fichier Wrangler déployable, réglage Dashboard, secret, binding, Worker ou ressource Cloudflare. Aucun déploiement ni changement irréversible n'a été effectué.

## Constats dépôt et compte

- Le Worker Production existant est `eds`, relié au dépôt `6hh7gb2bdv-art/EDS`, branche Production `main`.
- Les commandes Dashboard rapportées sont `npm run build` et `npx wrangler deploy`, répertoire racine `/`.
- La configuration `main` actuelle ne correspond pas au nom Dashboard : top-level `eds-clip-factory`, `env.preview.name=eds-clip-factory-preview`, `env.production.name=eds-clip-factory`.
- La PR #3 aligne uniquement le nom top-level sur `eds`; elle conserve des environnements Wrangler persistants distincts et ne décrit pas le modèle Worker Previews pour les branches.
- `package.json` et `package-lock.json` ne déclarent ni ne verrouillent Wrangler. Le script `npx wrangler ...` est donc résolu à la volée. Le journal Workers Builds fourni précédemment a installé Wrangler 4.172.1, mais ce n'est pas une version verrouillée par le dépôt.
- Le dépôt ne contient pas de binding D1/R2. Le Worker actuel ne lit pas encore ces bindings. Aucun bucket R2 n'a été créé.
- `src/worker.ts` utilise `ACCESS_TEAM_DOMAIN` et `ACCESS_AUD` pour valider l'en-tête `Cf-Access-Jwt-Assertion`. Le code consulte les clés JWKS publiques; aucun secret de signature Access n'est requis.
- Le workflow GitHub Actions exécute format, lint, tests et build; il ne déploie pas vers Cloudflare.

## Les trois objets à distinguer

1. **Worker Production `eds`** : Worker persistant existant. Pour le modèle Worker Previews, sa configuration de Production reste au niveau top-level du fichier Wrangler.
2. **Worker persistant de staging (facultatif)** : environnement Wrangler séparé, par exemple `env.staging`, qui créerait un Worker durable distinct. Il n'est pas requis pour les Previews de branches et aucun Worker de staging n'a été vérifié/créé.
3. **Worker Previews temporaires** : Previews nommés d'après les branches et rattachés au Worker `eds`. La configuration Preview se trouve dans le bloc `previews` **à la racine** de `wrangler.jsonc`, à côté de `vars`, `d1_databases` et `r2_buckets` de Production. Elle n'est pas sous `env.production` dans le modèle choisi ici.

Cloudflare distingue les Previews de branches des environnements Wrangler persistants. Le bloc `previews` remplace les réglages Production nécessaires pour chaque Preview et ne les hérite pas automatiquement. [Configuration Worker Previews](https://developers.cloudflare.com/workers/previews/configuration/) · [Comparaison des workflows](https://developers.cloudflare.com/workers/previews/compare-workflows/)

## Configuration Wrangler proposée

Garder `eds` au top-level et retirer les environnements persistants `preview` et `production` de la configuration standard. Production sera la configuration top-level. Ajouter un bloc racine `previews` pour les réglages propres aux branches. Un environnement Wrangler `staging` ne serait ajouté que si un Worker persistant de staging est demandé plus tard.

Extrait illustratif, non déployable tant que les ressources et valeurs ne sont pas créées et vérifiées :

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
    "APP_ENV": "production",
    "ACCESS_TEAM_DOMAIN": "<domaine de l'équipe Access>",
    "ACCESS_AUD": "<audience Access Production>",
  },
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "<base D1 Production>",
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
      "ACCESS_TEAM_DOMAIN": "<domaine de l'équipe Access>",
      "ACCESS_AUD": "<audience Access Preview>",
    },
    "d1_databases": [
      {
        "binding": "DB",
        "database_name": "<base D1 Preview>",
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
}
```

Les valeurs entre chevrons sont uniquement des champs illustratifs; ne pas les copier dans la configuration réelle. La Production ne reçoit des bindings qu'après création et vérification de ses propres ressources. Les valeurs d'Access doivent être confirmées par environnement. `APP_ENV` est une variable runtime non secrète : `production` au top-level, `preview` dans `previews.vars`.

Un environnement persistant de staging, s'il est approuvé plus tard, aurait sa propre section `env.staging`, son nom Worker et ses bindings dédiés; les Previews de branches sous staging seraient alors dans `env.staging.previews`. Ce modèle à plusieurs Workers n'est pas proposé pour la connexion actuelle.

## Commandes Workers Builds

Pour l'unique projet Workers Builds relié à `eds` :

| Réglage                    | Valeur proposée                                 |
| -------------------------- | ----------------------------------------------- |
| Branche Production         | `main`                                          |
| Build command              | `npm run build`                                 |
| Deploy command pour `main` | `npx wrangler deploy`                           |
| Preview builds             | Activés pour les branches différentes de `main` |
| Preview command            | `npx wrangler preview`                          |
| Root directory             | `/`                                             |

Il ne faut pas ajouter `--env production` ou `--env preview` au modèle standard : Production est la configuration top-level et les branches utilisent le bloc racine `previews`. Un environnement `--env staging` ne serait utilisé que si un Worker persistant de staging était explicitement adopté et raccordé séparément.

## Version Wrangler et prise en charge

Ni `package.json` ni `package-lock.json` ne verrouillent Wrangler; aucune version exacte n'est actuellement verrouillée dans le dépôt. Cloudflare indique que Worker Previews demande Wrangler 4.135.0 ou ultérieur, et que les commandes du projet utilisent la version déclarée comme dépendance du projet plutôt qu'une installation globale. La version 4.172.1 a été observée dans un ancien journal/build, pas verrouillée dans le dépôt.

Les vérifications de cette proposition ont utilisé explicitement `npx wrangler@4.172.1`. Avant toute application future, ajouter et verrouiller une version Wrangler approuvée comme dépendance du projet; ne pas s'appuyer sur un `npx wrangler` flottant.

## Migration du modèle Preview existant — décision bloquée

Les Workers déjà reliés à Workers Builds avant Worker Previews restent sur l'ancien modèle jusqu'à une bascule unique. L'ancien modèle peut employer les réglages Production pour les branches; l'absence de bindings dans Previews Base ne prouve pas l'isolation.

Les renseignements fournis (Worker Builds existant et Previews de branches visibles) ne prouvent pas si la bascule Worker Previews a déjà été faite. Vérifier la présence de l'invite « Set up Worker Previews » et le modèle réellement utilisé dans le Dashboard avant de conclure. Si le Worker est encore sur l'ancien modèle, la migration vers Worker Previews est nécessaire pour activer les réglages Preview isolés. Cloudflare indique que la bascule **ne peut pas être annulée** : après le changement, il n'est pas possible de revenir à l'ancien modèle Preview. Aucune bascule n'a été faite dans le cadre de cette PR.

## Protection Cloudflare Access pour les URLs Preview

Les URLs Worker Preview sont publiques par défaut. Avant d'en partager une, protéger les URLs Preview `workers.dev` et/ou un domaine Preview dédié avec une application Cloudflare Access, autorisant uniquement les identités prévues et refusant les autres par défaut. Confirmer que la politique couvre aussi les URLs de déploiement uniques, et tester une session autorisée et une session anonyme. Les valeurs `ACCESS_TEAM_DOMAIN` et `ACCESS_AUD` runtime doivent correspondre à l'issuer et l'application Access prévus pour la surface Preview.

L'activation de l'hôte est distincte du bloc `previews` : pour des URLs `workers.dev`, `preview_urls: true` doit être configuré au niveau racine puis appliqué au Worker avec `npx wrangler deploy`. Un domaine Preview dédié se configure séparément (Wrangler ou Dashboard) et doit être limité aux Previews. Ce réglage/déploiement reste en attente d'autorisation. Aucune modification de politique Access ou de domaine n'est effectuée ici. [Protection des URLs Preview](https://developers.cloudflare.com/workers/previews/custom-domains/) · [Démarrer avec Worker Previews](https://developers.cloudflare.com/workers/previews/get-started/)

## Isolation D1/R2 et absence de fallback

- Les bindings de Production restent au niveau top-level et pointent vers des ressources Production vérifiées.
- Les bindings sous le bloc racine `previews` pointent vers une base D1 Preview et un bucket R2 Preview distincts. Cloudflare avertit que des Previews liées au même `database_id` D1 partagent données et schéma.
- Les noms logiques `DB` et `MEDIA_BUCKET` peuvent être identiques, mais l'ID D1 et le nom de bucket doivent différer entre Production et Preview.
- Ne pas réutiliser un secret, identifiant de ressource ou bucket Production dans `previews`. Le bucket R2 demeure privé.
- Le code doit échouer clairement si un binding attendu est absent. Aucun fallback du type `env.PREVIEW_DB ?? env.DB` ou sélection Production par défaut ne doit exister.
- D1 ne stocke que les métadonnées. Le navigateur envoie directement les octets média à R2; le Worker ne relaie pas les fichiers.

## Tests

### Tests exécutés sans publication

- Version : `npx wrangler@4.172.1 --version` → `4.172.1`.
- Validation de configuration : `npx wrangler@4.172.1 types --config <config-de-test>` a accepté le bloc racine `previews` avec `vars`, binding D1 et binding R2 fictifs de test; aucun appel de déploiement.
- Dry-run Production : `npx wrangler@4.172.1 deploy --dry-run --config <config-de-test>` a compilé la configuration top-level et indiqué le nom `eds` et `APP_ENV="production"`; la sortie confirme `--dry-run: exiting now`, sans upload.
- La commande `wrangler preview --help` de la version 4.172.1 ne propose pas `--dry-run`. Aucun `wrangler preview` n'a été exécuté, car cette commande créerait ou mettrait à jour un Preview.
- Tests de non-régression du dépôt : la CI de cette PR doit passer après cette correction. Les ressources Cloudflare et le routage Dashboard ne peuvent pas être prouvés par ces validations locales.

### Tests restant à faire après validation et avant partage

1. Vérifier le schéma avec la version Wrangler verrouillée dans le projet et les IDs de ressources réels.
2. Vérifier via dry-run que Production cible `eds`, puis créer un Preview uniquement après autorisation.
3. Vérifier le nom de Preview de branche, `APP_ENV=preview`, les bindings Preview et l'Access.
4. Écrire un marqueur uniquement dans les ressources Preview et vérifier depuis l'inventaire que Production n'a pas changé; supprimer le marqueur Preview.
5. Contrôler qu'un Preview refuse proprement l'accès à toute ressource non liée, sans fallback Production.

Un dry-run ne prouve pas la configuration Dashboard, la protection Access réelle, le CORS, ni l'isolation d'un compte Cloudflare. Aucun de ces tests réels n'a été déclaré exécuté.

## Références Cloudflare

- [Worker Previews — configuration](https://developers.cloudflare.com/workers/previews/configuration/)
- [Worker Previews — get started](https://developers.cloudflare.com/workers/previews/get-started/)
- [Worker Previews — compare workflows](https://developers.cloudflare.com/workers/previews/compare-workflows/)
- [Workers Builds — build branches et bascule](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/)
- [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/)
- [Preview URLs et Access](https://developers.cloudflare.com/workers/previews/custom-domains/)
- [Preview resource isolation](https://developers.cloudflare.com/workers/previews/resources/)
