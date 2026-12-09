# EDS Clip Factory — Spécifications fonctionnelles

**Version :** 1.0  
**Référence :** `PROJECT_STATE.md`  
**Priorité :** V1 cloud privée, mobile-first, génération simple par lots.

## 1. Objectif utilisateur

Permettre à l'administrateur du label de transformer rapidement un clip ou une combinaison vidéo + audio en plusieurs vidéos courtes verticales, à partir d'accroches mémorisées, puis de préparer leur diffusion sur cinq comptes éditoriaux affiliés.

L'interface doit être utilisable depuis un iPhone dans Safari. Les actions principales doivent être utilisables au tactile, sans dépendre d'un ordinateur.

## 2. Rôles et accès

### V1
- Un rôle : `owner`.
- Connexion obligatoire.
- Les routes API et les objets média sont privés.
- Une session expirée doit rediriger vers la connexion sans perdre les brouillons locaux lorsque possible.

### Sécurité
- Utiliser Cloudflare Access ou une authentification applicative robuste, selon le choix validé au démarrage.
- Ne pas considérer une URL difficile à deviner comme une authentification.
- Ne pas exposer les clés R2 dans le navigateur.
- Générer des URLs signées limitées à un seul objet, une action, un type de fichier et une durée courte.
- Limiter la taille, les types MIME et le débit des uploads.
- Garder le bucket R2 privé ; pas de domaine public ouvert aux originaux.

## 3. Navigation principale

1. **Accueil** — campagnes récentes, rendu en cours, espace de stockage et actions rapides.
2. **Créer** — choix entre `Clip seul` et `Vidéo + audio`.
3. **Bibliothèque** — artistes, morceaux, vidéos sources, audios, textes mémorisés.
4. **Campagnes** — lots, génération, validation et exports.
5. **Calendrier** — affectation et planification éditoriale sur les cinq comptes.
6. **Paramètres** — comptes, templates, règles de réutilisation, stockage et sécurité.

Sur écran étroit : navigation compacte, boutons pleine largeur si nécessaire, aucun tableau large non adapté au mobile. Prévoir un aperçu vidéo vertical en 9:16 et des contrôles tactiles suffisamment grands.

## 4. Gestion des artistes et morceaux

### Artiste
Champs :
- `id`
- `name` (obligatoire)
- `slug`
- `region` (facultatif, ex. 84)
- `bio_short` (facultatif)
- `label_affiliation` (par défaut Enfant du Sud)
- `created_at`, `updated_at`

### Morceau
Champs :
- `id`, `artist_id`
- `title`
- `release_status` : `released`, `unreleased`, `scheduled`, `private`
- `release_date` (facultatif)
- `audio_asset_id` (facultatif)
- `rights_status` : `confirmed`, `pending`, `restricted`
- `allowed_from`, `allowed_until` (facultatifs)
- `notes` (facultatif)

Un morceau `unreleased` ou `private` ne peut pas être affecté à une publication dont la date est antérieure à `allowed_from`, ni à une publication publique si son statut/droits n'autorisent pas la diffusion. Le système doit bloquer les cas évidents et afficher un avertissement pour les informations manquantes.

## 5. Gestion des médias

### Types
- `source_video` : clip complet ou autre vidéo source.
- `source_audio` : morceau audio séparé.
- `rendered_video` : export final.
- `thumbnail` : miniature/aperçu éventuel.

### Import navigateur
- Sélecteur de fichiers iOS et desktop.
- Afficher nom, taille, type, durée après analyse, progression et état.
- Upload direct vers R2 via URL temporaire générée côté serveur.
- Prévoir upload multipart/reprise pour les gros fichiers ; les fragments doivent pouvoir être réenvoyés en cas de réseau interrompu.
- Ne pas faire transiter un gros binaire par le Worker API.
- Valider format réel du fichier dans le pipeline serveur, pas seulement l'extension fournie par le navigateur.
- États : `selected`, `uploading`, `uploaded`, `analyzing`, `ready`, `failed`, `deleting`.
- En cas d'échec, présenter une action de reprise et une erreur compréhensible.
- Sur iOS, ne pas promettre un upload poursuivi en arrière-plan lorsque Safari suspend l'onglet : persister l'état multipart nécessaire et permettre la reprise lorsque l'utilisateur revient dans l'application. Afficher une consigne de garder l'application au premier plan pendant les gros imports.

### Formats V1
Entrées initiales : MP4, MOV, M4V, MP3, WAV, M4A, AAC. La compatibilité réelle doit être testée avec FFmpeg et les médias iPhone. Refuser proprement un format non pris en charge.

Les objets sont stockés sous des clés non devinables, par exemple :
`private/{ownerId}/assets/{assetId}/original.ext`.

D1 ne stocke que les métadonnées et les clés d'objet, jamais le contenu binaire.

## 6. Bibliothèque d'accroches mémorisées

### Fonctionnalités
- Créer une accroche manuellement.
- Modifier, archiver, réactiver ou supprimer une accroche.
- Organiser par catégorie : découverte, régional, punchline, exclusivité, actualité, autre.
- Marquer une accroche comme favorite.
- Ajouter des variables permises : `{artist}`, `{track}`, `{region}`.
- Prévisualiser le rendu sur une vidéo verticale.
- Choisir une accroche précise ou un groupe d'accroches autorisées pour une campagne.
- Option `Tirage aléatoire` : choisir parmi les accroches activées et autorisées, sans doublon dans un même lot sauf demande explicite.
- Enregistrer une accroche créée pendant une campagne dans la bibliothèque.

### Règles éditoriales
- Ne pas générer de témoignage fictif présenté comme vécu par un fan.
- Les phrases de type « j'ai découvert ce gars » ne sont utilisables que si le compte et le contexte ne prétendent pas à une expérience personnelle fictive ; préférer une formulation éditoriale honnête si le compte est label-affilié.
- Les mentions de département, ville, date de sortie, exclusivité ou popularité doivent être rattachées à des données validées ou écrites/confirmées par l'utilisateur.

## 7. Templates de vidéo

### Principes
- Montage simple uniquement.
- Ratio cible : 9:16.
- Export cible : 1080 × 1920, MP4, H.264 + AAC.
- Durée cible configurable ; preset initial 12–25 secondes.
- Texte intégré dans des zones sûres (ne pas placer l'accroche sous les contrôles TikTok ou au bord de l'écran).
- Le texte doit rester lisible sur petits écrans.
- Identification artiste/titre facultative et contrôlable.
- Aucun filigrane ajouté automatiquement.

### Paramètres sauvegardés du template
- Texte/variable et position.
- Police autorisée, taille, graisse, couleur, contour/ombre.
- Largeur max et alignement.
- Fond ou cartouche facultatif.
- Marges de sécurité.
- Option afficher artiste/titre.
- Paramètres d'encodage.

La V1 peut proposer 3 à 5 templates sobres, dont un modèle principal « accroche + extrait ». Les huit accroches d'exemple ne nécessitent pas huit moteurs de montage distincts.

## 8. Mode A — Clip seul

### Écran de création
Champs :
- Clip source (obligatoire).
- Artiste et morceau (facultatif mais recommandé).
- Campagne (obligatoire ; créer à la volée possible).
- Nombre de vidéos à générer (défaut 5 ; minimum 1 ; maximum restant jusqu'à 50 dans la campagne).
- Durée cible (preset 12–25 s, modifiable).
- Source des passages : sélection manuelle ou propositions simples.
- Accroche : texte manuel, texte mémorisé précis ou tirage aléatoire dans une sélection.
- Template visuel.
- Compte(s) cible(s) à proposer pour la distribution (pas de publication automatique).

### Sélection des passages
- L'utilisateur peut saisir `start_time` et `end_time` pour chaque passage.
- L'interface pourra afficher une timeline simple avec aperçu vidéo et poignées de sélection si faisable sur mobile.
- Le bouton `Proposer 5 passages` propose des fenêtres réparties sur la source, en excluant les durées insuffisantes ; l'utilisateur peut les ajuster.
- Ne pas prétendre reconnaître les passages les plus viraux ou les meilleures punchlines.
- Contrôler que chaque segment reste dans la durée source.

### Génération
- Créer un `render_batch` et N `render_jobs`.
- Chaque job contient source, in/out, accroche résolue, template versionné et paramètres audio/vidéo.
- Le disque d'un Container est éphémère : les fichiers temporaires ne sont jamais la source de vérité. Les checkpoints et résultats doivent être persistés dans D1/R2/Workflow.
- Chaque résultat reçoit un aperçu et un statut.
- Un retry ne doit pas créer de doublon de résultat.

## 9. Mode B — Vidéo + audio séparés

### Écran de création
Champs :
- Vidéo source (obligatoire).
- Audio source (obligatoire).
- Artiste/morceau/campagne.
- Nombre de vidéos (défaut 5, maximum selon capacité de campagne).
- Durée cible.
- Plages audio : sélection manuelle ou propositions réparties.
- Plages vidéo : sélection manuelle ou propositions réparties.
- Comportement audio original de la vidéo : muet par défaut ; option conserver/mixer si droits et besoin.
- Bibliothèque d'accroches à utiliser.
- Template.

### Règles de synchronisation
- L'audio choisi est la piste principale par défaut.
- Si l'audio original est conservé, son niveau doit être contrôlable et le mixage doit éviter l'écrêtage.
- Si le clip source est plus court que l'audio, ne pas boucler automatiquement sans choix explicite.
- Si la vidéo est plus courte que la durée cible, proposer un recadrage de durée ou refuser le job ; ne pas répéter en boucle par défaut.
- Les offsets audio et vidéo sont conservés dans les paramètres de génération.

## 10. Campagnes et limite de 50 vidéos

Une campagne regroupe jusqu'à 50 vidéos candidates dans la V1.

- `campaign_capacity = 50` par défaut, non modifiable dans la V1 sans paramètre administrateur.
- Le compteur affiche `x / 50` dès la création du lot.
- Plusieurs lots de génération peuvent alimenter la même campagne.
- Le système doit refuser un lot qui dépasserait la capacité restante et expliquer combien de vidéos peuvent encore être créées.
- Un rendu supprimé/refusé libère ou non la capacité selon une règle explicite : recommandation V1, seules les vidéos conservées comme candidates comptent dans le plafond ; conserver l'historique des rendus supprimés.

## 11. Validation batch et retouche individuelle

### États
`draft` → `queued` → `processing` → `review` → `approved` / `partially_approved` → `exported`.

Un élément peut être `rejected` sans rejeter le reste du lot.

### Validation globale
- Écran de revue avec grille des aperçus.
- Bouton `Valider le lot`.
- Possibilité de décocher/refuser certains éléments avant validation.
- Afficher nombre validé, refusé, en erreur.
- Exiger une confirmation avant d'approuver un lot qui contient un morceau inédit ou un média avec droits `pending`.

### Modification d'une vidéo
- Ouvrir l'élément.
- Modifier l'accroche/texte, les retours à la ligne et éventuellement le passage.
- Sauvegarder comme nouvelle version des paramètres.
- Relancer le rendu de cet élément uniquement.
- Conserver l'ancienne version et l'historique des paramètres.
- Afficher clairement la version active.

## 12. Réutilisation entre comptes et calendrier

### Comptes
5 comptes configurés par l'administrateur, avec nom affiché, identifiant TikTok, rôle éditorial, bio/mention d'affiliation et état actif/inactif. Ne pas stocker les mots de passe TikTok.

### Affectations
Une vidéo approuvée peut recevoir plusieurs `publication_assignments`, un par compte/date.

### Règle des sept jours
- Chaque vidéo est liée à une `creative_family_id`.
- Lorsqu'une affectation est prévue sur un autre compte, le calendrier vérifie la dernière publication de cette famille.
- Par défaut, imposer 7 × 24 heures entre deux publications de la même famille sur des comptes différents.
- Afficher la date la plus tôt autorisée.
- L'administrateur peut déroger avec confirmation et journaliser le motif.
- Les modifications de quelques secondes dans le point de coupe sont enregistrées comme variante mineure ; elles ne doivent pas être présentées comme une méthode pour tromper les mécanismes anti-spam.

Le calendrier est un outil de préparation. La publication réelle est effectuée manuellement dans l'application TikTok ou TikTok Studio. L'utilisateur marque ensuite la publication comme effectuée et peut saisir l'URL/date/heure réelles.

### Cadence
Cible éditoriale : 2 publications/jour/compte (10 par jour sur cinq comptes). Cette cible n'est pas une obligation technique et doit pouvoir être ajustée. Un contrôle de charge doit avertir lorsque le planning est irréaliste.

## 13. Export et publication manuelle

Pour chaque publication préparée :
- Fichier MP4 téléchargeable.
- Légende proposée, modifiable.
- Hashtags proposés, modifiables et non obligatoires.
- Compte cible.
- Date cible.
- Notes éditoriales et mention de transparence si nécessaire.
- Bouton copier la légende.
- Statut : `ready`, `scheduled_manually`, `published`, `skipped`, `failed`.

V1 ne doit pas se connecter aux comptes TikTok, stocker leurs identifiants, automatiser le scroll, simuler des actions utilisateur ou publier sans consentement. Une intégration API officielle ne pourra être étudiée que dans une phase future distincte après vérification des règles et autorisations actuelles.

## 14. Architecture asynchrone du rendu

### Cycle de vie
1. Worker vérifie l'authentification, les quotas, les métadonnées et les droits.
2. Le navigateur envoie directement les fichiers à R2 via URLs temporaires.
3. Worker confirme l'upload et crée les enregistrements D1.
4. L'utilisateur lance un batch ; Worker crée un workflow.
5. Workflow découpe le lot en jobs idempotents.
6. Container récupère les sources depuis R2 et rend le sous-lot.
7. Container envoie chaque résultat vers R2.
8. Worker/Workflow met à jour D1 et la progression.
9. Le navigateur interroge le statut ou reçoit un événement de progression.
10. La revue est accessible lorsque le lot est en `review`.

### Résilience
- Identifiant unique de batch et de job.
- Clé d'idempotence pour empêcher les doubles exports lors des retries.
- Reprise des jobs échoués sans relancer les jobs réussis, y compris si un Container est arrêté ou redémarré par la plateforme.
- Timeout, nombre de retries et erreurs catégorisées.
- Journal d'événements.
- Suppression du répertoire temporaire après rendu.
- Limite de concurrence et contrôle des dépenses.

## 15. Modèle de données minimal

Tables recommandées :

- `users`
- `artists`
- `tracks`
- `media_assets`
- `accounts`
- `text_presets`
- `text_categories`
- `templates`
- `campaigns`
- `render_batches`
- `render_jobs`
- `rendered_videos`
- `creative_families`
- `publication_assignments`
- `publication_events`
- `metrics_snapshots`
- `audit_events`

Les relations, index et contraintes doivent être documentés dans des migrations D1 versionnées. Les timestamps sont en UTC ISO-8601 ; l'interface les affiche selon le fuseau local (Europe/Paris par défaut, configurable).

## 16. Écrans minimums

### Accueil
- Campagnes actives.
- Rendements en cours et erreurs.
- Stockage utilisé / quota indicatif.
- Boutons `Créer depuis un clip` et `Créer avec vidéo + audio`.

### Bibliothèque
- Filtres par artiste/type/statut.
- Aperçu vidéo/audio.
- Détails techniques (durée, taille, résolution, codec si disponibles).
- Droits et statut de sortie.

### Accroches
- Liste/recherche/catégories.
- Création et édition rapide.
- Activation et sélection par lot.

### Génération
- Workflow en étapes courtes.
- Barre de progression d'upload et de rendu.
- Aperçu des segments et du texte.
- Récapitulatif avant génération.

### Revue batch
- Grille verticale des 50 éléments maximum.
- Validation globale et exclusion individuelle.
- Modification d'un texte et nouveau rendu ciblé.

### Calendrier
- Vue semaine et liste mobile.
- Filtres par compte, artiste, campagne et famille créative.
- Conflits de fenêtre de 7 jours.
- État prévu/réel.

## 17. Critères d'acceptation V1

### Accessibilité
- Application utilisable sur Safari iOS récent et navigateur desktop courant.
- Parcours de création réalisable sur iPhone sans écran horizontal obligatoire.
- Un upload volumineux interrompu par la mise en veille/suspension Safari peut reprendre au retour dans l'application ; aucun fonctionnement en arrière-plan iOS n'est promis.
- Upload d'un fichier vidéo depuis Photos/Fichiers avec progression.
- Reprise d'upload après interruption lorsque la stratégie multipart est activée.

### Mode A
- Import d'un clip de 3 minutes.
- Proposition ou sélection de cinq segments.
- Application d'une accroche mémorisée.
- Génération de cinq MP4 valides.
- Modification d'une accroche et rerendu de cette seule vidéo.

### Mode B
- Import d'une vidéo et d'un audio distinct.
- Choix d'un segment audio et d'un segment vidéo.
- Génération de cinq vidéos avec la piste audio souhaitée.
- Vérification de la synchronisation, de la durée et du niveau audio.

### Campagne et batch
- Création d'une campagne jusqu'à 50 vidéos.
- Refus clair en cas de dépassement.
- Validation globale et exclusion d'un seul élément.
- Les jobs réussis ne sont pas relancés lors d'un retry du batch.

### Planning
- Cinq comptes paramétrés.
- Deux affectations quotidiennes par compte possibles.
- Une même famille créative ne peut être planifiée sur deux comptes à moins de 7 jours sans dérogation confirmée.
- L'historique des publications est conservé.

### Sécurité et coûts
- Les médias ne sont pas publics par défaut.
- Aucune clé secrète dans le code client.
- Aucun rendu ne démarre sans contrôle de quota et de capacité.
- Les dépenses Cloudflare sont plafonnées/alertées avant le pilote.

## 18. Découpage des tests

- Unitaires : résolution d'accroches, limites campagne, calcul des intervalles, variables de textes, construction des paramètres FFmpeg.
- Intégration : D1, URLs signées R2, CORS, workflow, container, transfert R2.
- Média : durée, résolution, ratio, codecs, audio, synchronisation, lisibilité du texte, absence de clipping.
- E2E : création campagne, Mode A, Mode B, validation batch, édition d'une vidéo, affectation compte, export.
- Mobile : Safari iOS, sélection de vidéo depuis Photos/Fichiers, upload interrompu/repris, navigation pendant rendu.

## 19. Hors périmètre

Pas de publication automatique TikTok, de navigateur piloté, de rotation d'identités, de fausse activité de fans, de scraping, de génération IA de clips, ni de détection prétendument intelligente des passages les plus viraux dans la V1.
