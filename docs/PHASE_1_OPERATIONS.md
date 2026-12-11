# Phase 1 — opérations Preview / import média

## Architecture livrée dans cette branche

- D1 conserve les métadonnées des médias, sessions multipart et ETags des parties.
- R2 conserve les fichiers originaux dans un bucket privé.
- Le navigateur demande une URL S3 présignée pour chaque partie de 8 MiB puis envoie la partie directement à R2.
- Le Worker ne reçoit jamais le binaire vidéo ; il crée, complète ou annule le multipart via le binding R2.
- Une partie confirmée est enregistrée dans D1. Après interruption, Safari peut resélectionner le même fichier ; l'application reprend les parties non confirmées.
- Les URL de partie expirent après 15 minutes. Une nouvelle URL peut être demandée pour renvoyer une partie.
- Une session expire après 24 heures. La limite prototype est de 2 GiB par fichier.

## 1. Appliquer la migration D1 Preview

Vérifier que wrangler.jsonc (previews.d1_databases) et wrangler.preview-migrations.jsonc pointent tous deux vers :

- Base : eds-clip-factory-db-preview
- ID : 7f15b46e-e9c1-4ad7-8c8d-9f30eee92953

Depuis la racine du dépôt et sur cette branche, exécuter :

    npx wrangler d1 migrations list PREVIEW_DB --remote --config wrangler.preview-migrations.jsonc
    npx wrangler d1 migrations apply PREVIEW_DB --remote --config wrangler.preview-migrations.jsonc
    npx wrangler d1 migrations list PREVIEW_DB --remote --config wrangler.preview-migrations.jsonc

La sortie finale doit indiquer 0001_media_storage.sql appliquée. Ne jamais utiliser la configuration de migration Preview pour une base Production.

Un workflow manuel « Phase 1 — migrate Preview D1 » est également fourni. Il nécessite les secrets GitHub Actions CLOUDFLARE_API_TOKEN et CLOUDFLARE_ACCOUNT_ID.

## 2. Variables et secrets Worker Preview

Dans les variables/secrets de l'environnement Preview du Worker :

| Nom                  | Type     | Valeur                          |
| -------------------- | -------- | ------------------------------- |
| R2_ACCOUNT_ID        | variable | ID du compte Cloudflare         |
| R2_BUCKET_NAME       | variable | eds-clip-factory-media-preview  |
| R2_ACCESS_KEY_ID     | secret   | Identifiant d'une clé API R2 S3 |
| R2_SECRET_ACCESS_KEY | secret   | Secret associé à cette clé      |

Créer une clé API R2 limitée au bucket Preview avec les droits de lecture/écriture d'objets nécessaires au multipart. Ne pas envoyer les clés dans le chat, ne pas les commiter et ne pas les placer dans le frontend. Aucune valeur Production ne doit être ajoutée à cette branche.

Les variables Access ACCESS_TEAM_DOMAIN et ACCESS_AUD doivent rester configurées dans le contexte Preview.

## 3. CORS du bucket R2

Dans les paramètres CORS du bucket eds-clip-factory-media-preview, autoriser uniquement l'origine exacte du Worker Preview actuel (et localhost uniquement si un test local est réellement utilisé). Remplacer le placeholder hostname-preview-exact :

    [
      {
        "AllowedOrigins": ["https://<hostname-preview-exact>"],
        "AllowedMethods": ["PUT"],
        "AllowedHeaders": ["content-type"],
        "ExposeHeaders": ["ETag"],
        "MaxAgeSeconds": 3600
      }
    ]

Le navigateur doit pouvoir lire l'en-tête ETag de la réponse R2. Ne pas activer l'accès public du bucket et ne pas utiliser * pour les origines.

## 4. Contrôles HTTP Preview

Après migration, configuration des secrets et déploiement Preview :

- GET /api/health : HTTP 200.
- GET /api/private sans session Access : HTTP 401.
- GET /api/media/health avec session Access : HTTP 200 uniquement si D1, migration, R2 et signature sont prêts ; sinon HTTP 503 avec l'état de chaque dépendance.
- GET /api/private avec session Access autorisée : HTTP 200, {"status":"authenticated"}.
- POST /api/media/uploads avec session Access, mais sans bindings/secrets : HTTP 503 storage_not_configured.
- Après configuration : création de session HTTP 201 ; URL de partie HTTP 200 ; confirmation de partie HTTP 200 ; finalisation HTTP 200.

Ne pas tester sur l'URL Production.

## 5. Parcours Safari iPhone

1. Ouvrir le Preview dans Safari et s'authentifier avec Cloudflare Access.
2. Sélectionner une vidéo de Photos ou Fichiers.
3. Garder Safari au premier plan pendant le transfert.
4. Vérifier la progression jusqu'à 100 %, puis le message de confirmation.
5. Dans un second essai, couper le réseau pendant un upload, revenir dans Safari, rétablir le réseau et resélectionner exactement le même fichier.
6. Vérifier que seules les parties non confirmées sont renvoyées et que le fichier final est complet.
7. Vérifier dans R2 que l'objet se trouve sous private/owner/assets/ et que l'accès public est désactivé.
8. Vérifier dans D1 les lignes correspondantes de media_assets, upload_sessions et upload_parts.

Safari iOS peut suspendre un onglet en arrière-plan : l'application ne promet pas la poursuite du transfert en arrière-plan. La reprise est déclenchée lorsque l'utilisateur revient et resélectionne le fichier.

## 6. Limites de validation

La CI valide le typage, le lint, le format, les tests unitaires et le build. Le endpoint authentifié GET /api/media/health contrôle l'accès Worker → D1, la présence des tables de migration et l'accès Worker → R2. Elle ne prouve pas l'application de la migration distante, les permissions réelles R2/D1, la configuration CORS, ni le comportement Safari sur un appareil physique. Ces preuves doivent être consignées après les tests manuels.
