# Phase 1 — Préparation du prototype d'upload direct vers R2

**Statut :** conception préparatoire uniquement. Aucun bucket, binding, secret, endpoint ou transfert réel n'a été créé ou testé.

Ce document prépare le prototype de la Phase 1 de [`ROADMAP.md`](ROADMAP.md), en appliquant les décisions de [`PROJECT_STATE.md`](../PROJECT_STATE.md) et [`SPECIFICATIONS.md`](../SPECIFICATIONS.md). Les contrats et paramètres marqués « proposition » restent à valider pendant l'implémentation.

## Contraintes non négociables

- Le navigateur envoie directement les octets à R2 avec une URL temporaire signée.
- Le Worker ne reçoit et ne transmet que des requêtes de contrôle JSON; aucun gros binaire ne transite par lui.
- Le bucket R2 reste privé. Une URL signée est une capacité temporaire, limitée à un objet et une opération.
- D1 ne contient que métadonnées, états, clés d'objet et état de reprise; jamais le contenu vidéo ou audio.
- Toutes les routes de contrôle requièrent une identité Access vérifiée. Le code actuel vérifie un JWT, mais ne retourne pas encore un identifiant propriétaire à utiliser dans les autorisations.
- La sélection iOS doit rester au premier plan. La reprise est offerte au retour dans l'application; aucun upload en arrière-plan n'est promis.

## Flux cible

1. Le navigateur transmet au Worker des métadonnées de fichier et une clé d'idempotence, jamais le fichier.
2. Le Worker authentifie le propriétaire, valide les métadonnées, réserve un asset D1 et construit une clé R2 aléatoire côté serveur.
3. Le Worker crée une URL signée `PutObject` pour un petit upload, ou initie un multipart via l'API S3 de R2 et conserve son identifiant dans D1.
4. Le navigateur envoie directement le fichier ou les parties vers l'URL R2. Il lit l'`ETag` exposé par CORS pour chaque partie.
5. Le Worker vérifie l'état distant via l'API S3, termine ou annule le multipart et met à jour D1. Les réponses et écritures D1 ne transportent que des métadonnées.
6. Après confirmation d'upload, l'asset passe à `uploaded`. Il ne passe à `ready` qu'après une validation réelle du média par le pipeline serveur ultérieur.

## Contrats HTTP proposés

Les noms sont des propositions de conception, pas des décisions verrouillées.

| Route                                   | Contrat proposé                                                                                                                                                                                                    |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POST /api/uploads`                     | Réserve un asset. Corps JSON : `clientUploadId`, type média, nom, MIME déclaré, taille, checksum optionnel. Retourne `assetId`, mode, paramètres de reprise et URL signée pour le `PUT` simple, ou état multipart. |
| `GET /api/uploads/{assetId}`            | Retourne l'état de la réservation et les parties reconnues, après vérification de propriété. Sert à reprendre sans exposer de clé R2.                                                                              |
| `POST /api/uploads/{assetId}/part-urls` | Signe uniquement les numéros de parties attendus et autorisés pour cette session multipart. Retourne des URLs `UploadPart` à durée courte et les en-têtes exacts à envoyer.                                        |
| `POST /api/uploads/{assetId}/parts/ack` | Reçoit les numéros, tailles et `ETag` obtenus par le navigateur. Sert à persister le progrès; l'état R2 reste la source de vérité lors d'une reprise.                                                              |
| `POST /api/uploads/{assetId}/complete`  | Vérifie les parties via `ListParts`, la séquence, les tailles et les ETags, puis appelle `CompleteMultipartUpload` côté serveur. Pour un `PUT` simple, vérifie l'objet avec `HeadObject`. Opération idempotente.   |
| `POST /api/uploads/{assetId}/abort`     | Appelle `AbortMultipartUpload` côté serveur, marque la session annulée et permet le nettoyage. Opération idempotente.                                                                                              |

Les réponses d'erreur sont JSON, sans URL signée, secret, chemin interne ou détail de credential dans les logs. Les corps de toutes les routes restent petits et bornés.

## Modèle de métadonnées proposé

Les migrations sont versionnées. Les noms et types exacts seront revus dans le diff de code avant implémentation.

### `media_assets`

- `id` : identifiant aléatoire stable.
- `owner_id` : identifiant interne dérivé de l'identité Access vérifiée; son mapping au claim `sub` reste à confirmer.
- `asset_type` : `source_video` ou `source_audio` dans cette phase.
- `original_filename`, `declared_mime_type`, `expected_size_bytes`.
- `object_key` : clé générée côté serveur, unique et non devinable.
- `status` : états du contrat fonctionnel (`selected`, `uploading`, `uploaded`, `analyzing`, `ready`, `failed`, `deleting`).
- `checksum_algorithm`, `checksum_value` : nullables et renseignés seulement si une méthode validée est utilisée.
- `created_at`, `updated_at`, `uploaded_at`, `deleted_at` en UTC ISO-8601.

### `upload_sessions`

- `id`, `asset_id`, `mode` (`single` ou `multipart`), `state`.
- `provider_upload_id` pour les sessions multipart; conservé côté serveur.
- `part_size_bytes`, `expected_part_count`, `expires_at`.
- `created_at`, `updated_at`, `completed_at`, `aborted_at`.

### `upload_parts` (si nécessaire après le prototype)

- `asset_id`, `part_number`, `size_bytes`, `etag`, `state`, `updated_at`.
- Cette table est un index de reprise, pas une preuve suffisante : réconcilier avec `ListParts` côté R2 avant complétion.

Aucun champ D1 ne contient un `Blob`, une séquence d'octets ou un contenu média. Ne pas traiter un ETag multipart comme un checksum de fichier entier sans vérification.

## Signature et sécurité

- Utiliser AWS Signature Version 4 avec un client S3 compatible côté Worker; Cloudflare documente `aws4fetch` et l'AWS SDK comme options pour signer une URL R2.
- Les identifiants R2 sont des secrets Preview côté serveur uniquement. Ils ne sont jamais compilés dans Vite, renvoyés au navigateur ni inscrits dans Git.
- Limiter chaque URL à un seul bucket, une seule clé, une méthode et une durée courte configurable. Signer le `Content-Type` lorsque le protocole l'exige et envoyer exactement les mêmes en-têtes.
- Ne jamais accepter du navigateur une clé objet, un `uploadId` arbitraire ou un propriétaire arbitraire. Retrouver ces valeurs depuis la session D1 autorisée.
- Ne pas journaliser les query strings des URLs signées; les traiter comme des bearer tokens.
- Une URL présignée peut être réutilisée jusqu'à son expiration; ne pas la présenter comme un jeton à usage unique. Utiliser une clé unique par réservation et rendre les reprises/complétions idempotentes. Tester une éventuelle condition d'écriture avant de s'y fier.
- La taille maximale applicative et la durée d'expiration ne sont pas définies par les documents. Elles restent des paramètres à fixer avant le déploiement Preview.

## Validation des fichiers

- Formats V1 déclarés par les spécifications : MP4, MOV, M4V, MP3, WAV, M4A et AAC.
- Refuser une taille nulle, une taille au-dessus de la limite applicative, un type déclaré non autorisé, une extension incohérente et toute tentative de chemin fourni par le client.
- Le navigateur fournit une validation d'ergonomie uniquement. Le Worker vérifie les métadonnées de réservation et la taille finale de l'objet via les métadonnées R2.
- Ne pas marquer un média `ready` sur la seule foi de son extension, MIME déclaré ou ETag. La vérification réelle du conteneur et des codecs revient à l'analyse serveur/FFmpeg de la Phase 2.
- Un asset non encore analysé reste `uploaded` ou `analyzing`, sans être sélectionnable pour un rendu.

## Protocole multipart / reprise

1. Réserver l'asset et l'enregistrement de session de façon idempotente.
2. Le Worker initie `CreateMultipartUpload` et conserve le `uploadId` côté serveur.
3. Le Worker signe des URLs `UploadPart` pour un ensemble borné de numéros. Le navigateur envoie chaque partie directement à R2.
4. CORS doit laisser le navigateur lire `ETag`. Après chaque partie réussie, il persiste numéro, ETag et taille dans IndexedDB et envoie un accusé JSON au Worker.
5. Au retour dans Safari, vérifier l'asset, la taille et l'identité du fichier sélectionné. Si le handle de fichier n'est plus disponible, demander une nouvelle sélection avant de réenvoyer seulement les parties manquantes.
6. Avant de compléter, le Worker appelle `ListParts`, confronte les ETags, l'ordre et les tailles, puis exécute `CompleteMultipartUpload`. Une complétion répétée retourne l'état final sans créer de doublon. Une nouvelle écriture du même numéro de partie remplace la précédente; en cas d'accusé perdu, relire l'état distant avant de décider quelles parties renvoyer.
7. En cas d'abandon explicite ou d'échec définitif, appeler `AbortMultipartUpload` et marquer la session. Une politique de nettoyage des sessions incomplètes sera définie avec la rétention.

Cloudflare documente des parties de 5 MiB minimum sauf la dernière, jusqu'à 10 000 parties; ces limites de service ne fixent pas la limite produit. Le seuil entre `PutObject` et multipart, la taille des parties et la concurrence restent configurables et seront choisis après essai sur fichiers et appareils réels.

## CORS Preview

- Configurer uniquement l'origine exacte du Worker Preview et les origines localhost nécessaires au développement; aucune origine générique `*`.
- Autoriser `PUT` et uniquement les en-têtes envoyés par le protocole signé.
- Exposer `ETag` afin que le JavaScript puisse lire le résultat des parties.
- Les appels de contrôle vers le Worker restent same-origin; ils ne nécessitent pas d'ouverture CORS supplémentaire sur R2.
- L'origine Preview effective est inconnue tant que Workers Builds et le déploiement Preview ne sont pas vérifiés. Ne pas configurer le CORS à l'aveugle.

## Scénarios de validation à exécuter

### Unitaires

- Auth absent, invalide ou autre propriétaire : refus avant toute signature ou mutation.
- Formats, MIME déclarés, extensions, tailles zéro et dépassement de limite.
- Génération de clés serveur, idempotence d'une réservation, transition d'états et erreurs de session.
- Numéros/tailles de parties hors limites, partie manquante, ETag absent, URL expirée, double completion/abort.
- Vérifier que les handlers de contrôle ne lisent ni ne relaient un corps binaire.

### Intégration avec un vrai bucket Preview

- Bucket privé : pas de lecture anonyme d'un objet; une URL signée autorise uniquement la méthode et la clé prévues.
- `OPTIONS`/pré-vol CORS depuis les seules origines autorisées; origine inconnue refusée; `ETag` lisible en JavaScript.
- `PUT` direct, vérification de taille, complétion D1, upload multipart, reprise de parties, expiration, abort et nettoyage.
- Contrôler que les requêtes vers le Worker restent de petits JSON et que les octets média partent du navigateur vers R2.

### Safari iOS et desktop

- Sélection depuis Photos et Fichiers; progression sur un fichier vidéo réel.
- Interruption réseau pendant un `PUT` simple puis multipart; retour au premier plan et reprise.
- Suspensions Safari : aucun arrière-plan promis; tester la reprise avec le même fichier puis après nouvelle sélection.
- Réseau mobile, erreurs CORS, URL expirée, double clic/retry, rechargement et perte d'accusé ETag.
- Vérifier un navigateur desktop courant et un fichier audio accepté.

Aucun de ces essais réels n'a été exécuté dans le cadre de ce document.

## Décisions et blocages externes

- Connexion Cloudflare authentifiée et accès au Dashboard/Workers Builds.
- Vérification des noms de Workers, commandes Preview/Production, hostname Preview et politique Access avant tout déploiement.
- Vérification des ressources et bindings existants avant toute création; bucket Preview seulement, bucket toujours privé.
- Plafond de dépenses, limite applicative de taille, seuil multipart, taille des parties/concurrence, TTL des URLs et rétention des sessions abandonnées.
- Méthode de checksum réellement prise en charge pour les fichiers complets et les parties.
- Correspondance entre claim Access vérifié et `owner_id`.

## Références techniques consultées

- [R2 presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)
- [R2 upload objects et multipart](https://developers.cloudflare.com/r2/objects/upload-objects/)
- [R2 S3 API compatibility](https://developers.cloudflare.com/r2/api/s3/api/)
- [R2 CORS](https://developers.cloudflare.com/r2/buckets/cors/)
- [R2 limits](https://developers.cloudflare.com/r2/platform/limits/)
- [Wrangler environments](https://developers.cloudflare.com/workers/wrangler/environments/)
- [Workers Builds configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)

Les documents officiels cités décrivent les capacités du service; ils ne constituent pas une preuve de configuration ou de test sur le compte EDS.
