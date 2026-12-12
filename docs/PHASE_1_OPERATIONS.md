# Phase 1 — import local des sources vidéo/audio

**Branche :** `refonte/eds-studio-v1-2026-12-12`  
**Périmètre :** import et prévisualisation locale, sans upload cloud.

## Décision d'architecture

L'ancien prototype multipart Cloudflare R2 + métadonnées D1 est conservé dans l'historique Git, mais n'est pas utilisé par le nouveau parcours d'import. Le contrôle précédent en Preview avait montré R2 joignable, mais D1 indisponible, migration manquante et signataire S3 absent.

Pour un outil personnel utilisé ponctuellement, l'import dans une session de navigateur est plus léger : pas de bucket, pas de migration, pas de secrets S3 à configurer, pas de frais de stockage ou d'orchestration. Les fichiers ne sont pas transférés au Worker ni vers R2.

Cette décision ne garantit pas encore que les très gros fichiers seront confortables sur iPhone ; cela doit être testé sur appareil réel.

## Fonctionnalités présentes

### Vidéos

- Import multiple.
- Formats filtrés : MP4, MOV, M4V.
- Prévisualisation dans le navigateur avec lecture native.
- Affichage du nom, de la taille, de la durée et des dimensions lorsqu'elles sont disponibles.
- Retrait d'une vidéo.
- Détection des doublons simples par nom, taille et date de modification.

### Audio séparé

- Une piste audio facultative.
- Formats filtrés : MP3, WAV, M4A, AAC.
- Prévisualisation et durée lorsque disponible.
- Remplacement ou retrait de la piste.

### Validation locale

- Fichier vide refusé.
- Taille supérieure à 2 Gio refusée.
- Extensions non prises en charge refusées.
- Type MIME déclaré incompatible refusé.
- Les MIME vides ou génériques `application/octet-stream` restent acceptés lorsque l'extension correspond, pour éviter de bloquer certains fichiers iOS.

### Cycle de vie

- Les médias sont représentés par des Object URLs locales.
- Les Object URLs sont libérées lors du retrait et au démontage de l'interface.
- Les fichiers ne sont pas persistés après fermeture/rechargement de la page.
- L'utilisateur doit re-sélectionner les fichiers à chaque nouvelle session.
- Aucun upload cloud n'est déclenché par le composant d'import.

## Fichiers principaux

- `src/App.tsx` : interface de session et import local.
- `src/styles.css` : présentation responsive.
- `src/media-files.ts` : règles de validation des fichiers.
- `src/media-files.test.ts` : tests unitaires de validation.
- `index.html` : titre et description EDS Studio.

## Contrôles effectués

- CI GitHub run #159 : format check, lint, unit tests et build réussis.
- Tests unitaires de validation média : extensions, formats vidéo/audio, MIME générique/vide, type incompatible, fichier vide, taille supérieure à 2 Gio et extension inconnue.
- Le contrôle automatique ne remplace pas un essai de vrai fichier sur iPhone Safari.

## Essais manuels restant à effectuer

### Ordinateur

1. Ouvrir la Preview de la branche.
2. Importer une vidéo MP4.
3. Vérifier la prévisualisation, la lecture, la durée, la résolution et la taille.
4. Ajouter une deuxième vidéo.
5. Importer un audio MP3 ou WAV et vérifier la lecture.
6. Retirer une vidéo puis remplacer/retirer l'audio.
7. Recharger la page : vérifier que les sources ne sont plus présentes, conformément au comportement de session locale.

### iPhone Safari

1. Ouvrir la Preview dans Safari.
2. Importer une vidéo depuis Photos.
3. Vérifier l'aperçu, la durée et la fluidité de la page.
4. Importer séparément une piste audio depuis Fichiers.
5. Tester un média de taille représentative.
6. Fermer puis rouvrir l'onglet et vérifier que l'interface demande bien une nouvelle sélection.
7. Signaler toute fermeture de Safari, blocage ou manque de mémoire.

Ne pas prétendre avoir effectué ces essais tant qu'ils ne l'ont pas été sur les appareils réels.

## Critères de sortie de la Phase 1

- [x] Interface d'import vidéo locale.
- [x] Import audio séparé facultatif.
- [x] Aperçus et métadonnées.
- [x] Validation des types et tailles.
- [x] Nettoyage des Object URLs.
- [x] Tests unitaires et CI verte.
- [x] Preview du commit `9116ecfbde040f86f0b73c09d28f96ea8e915e16` vérifiée (build `b41a5ac9-5e54-49d0-ad8d-9482b8294671`).
- [ ] Import réel sur navigateur desktop.
- [ ] Import réel depuis Photos/Fichiers sur iPhone Safari.
- [ ] Compatibilité des tailles de fichiers cibles vérifiée.

La Phase 1 n'est entièrement validée qu'après les trois derniers essais manuels.

## Déploiement Preview vérifié

- CI GitHub run #162 : réussie.
- Build Cloudflare Preview : `b41a5ac9-5e54-49d0-ad8d-9482b8294671`.
- Commit : `9116ecfbde040f86f0b73c09d28f96ea8e915e16`.
- Version : `refonte/eds-studio-v1-2026-12-12`.
- Interface chargée ; titre et deux panneaux d'import vérifiés ; note de stockage local confirmée.
- Aucun fichier sélectionné pendant le test. Aucun déploiement Production.
