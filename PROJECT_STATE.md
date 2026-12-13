# EDS Studio — PROJECT_STATE

**Version :** 2.0 — refonte du périmètre V1  
**Statut :** Phases 0 à 3 validées ; moteur natif FFmpeg sélectionné le 2026-12-13 ; Phase 4 — intégration et recette — en cours  
**Propriétaire :** Enfant du Sud  
**Type :** application web privée, personnelle, utilisée ponctuellement pour produire des lots de clips  
**Branche de refonte :** `refonte/eds-studio-v1-2026-12-12`  
**Branche de base :** `phase-1/r2-private-upload-2026-12-11`

## 1. Vision validée

EDS Studio est un outil personnel de montage automatisé, comparable à un « CapCut automatisé » spécialisé dans la production de clips courts.

L'utilisateur importe une vidéo et éventuellement un audio séparé, définit les extraits manuellement, par intervalles, ou en combinant les deux modes, applique ses templates de phrases et ses paramètres visuels, génère des variantes, vérifie les résultats puis exporte les vidéos.

Le montage est déterministe : règles de découpage, presets et FFmpeg. **Aucune IA de détection des passages n'est requise.**

L'utilisateur gère lui-même la publication. EDS Studio ne se connecte pas aux réseaux sociaux.

## 2. Décisions produit verrouillées

| Sujet | Décision |
|---|---|
| Utilisateur | Un seul propriétaire |
| Accès | Application privée |
| Usage | Sessions ponctuelles, typiquement hebdomadaires |
| Entrées | Une ou plusieurs vidéos ; audio séparé facultatif |
| Découpage | Manuel, par intervalles et mode mixte |
| Durée | 10 à 60 secondes par clip |
| Quantité | Jusqu'à 50 clips par session, sous réserve de benchmark |
| Réutilisation | Un même passage peut être décliné en plusieurs variantes |
| Templates | Bibliothèque personnelle de phrases et styles |
| Montage | Recadrage vertical, texte, filtres simples, audio |
| Audio | Conservation, remplacement ou mixage réglable |
| Variantes | Combinaisons de passages, phrases, filtres et réglages |
| Export | MP4 individuel et ZIP groupé |
| Publication | Manuelle, hors application |
| IA | Aucune détection ou sélection IA des passages |
| Infrastructure | Minimale ; chaque service doit être justifié par un test |
| Production | Déploiement final seulement après audit et validation explicite |

Les variations de timing servent à produire des montages éditoriaux différents et contrôlés. Elles ne constituent pas un mécanisme de dissimulation de duplication ou de contournement des règles des plateformes. Les comptes affiliés au label ne doivent pas présenter de faux témoignages personnels comme des avis indépendants.

## 3. Inventaire technique vérifié à partir du dépôt

Base d'audit : commit `46c92fdb58b3b7e50236841ade60a54ef82a3ad0` de la branche `phase-1/r2-private-upload-2026-12-11`.

### Présent dans le dépôt
- Frontend React, TypeScript et Vite.
- Worker Cloudflare avec authentification Cloudflare Access/JWT.
- Interface existante d'import média.
- Upload multipart direct navigateur → R2 avec URLs temporaires signées.
- Persistance des métadonnées et états d'upload dans D1.
- Mécanisme de reprise d'upload en resélectionnant le même fichier.
- Tests unitaires d'authentification et test Worker de santé stockage.
- CI avec format, lint, tests et build.

### Pas encore implémenté dans l'état de code audité
- Timeline de découpage.
- Mode de sélection manuelle des passages dans l'interface.
- Découpage par intervalles.
- Combinaison des modes.
- Moteur FFmpeg.
- Génération MP4.
- Templates de phrases intégrés au rendu.
- Filtres et paramètres de cadrage.
- Remplacement et mixage audio dans un rendu.
- Gestion des variantes et génération en lot.
- Prévisualisation des rendus.
- Export ZIP.

### Éléments Cloudflare non confirmés dans l'audit précédent
- Application distante de la migration D1 Preview.
- Présence effective des secrets de signature R2 dans Preview.
- Règle CORS du bucket Preview.
- Fonctionnement réel de l'upload et de sa reprise depuis Safari iPhone.
- État précis de la politique Access et des protections des URLs Preview.
- Plan, dépenses, alertes et limites du compte.

Les déclarations de bindings dans le dépôt ne prouvent pas la configuration réelle du compte. Aucun statut de vérification manuelle ne doit être déduit de la CI.

## 4. Architecture cible provisoire

Choix ouverts jusqu'aux essais de Phase 1 et de Phase 4 :
- React/TypeScript/Vite existants pour l'interface.
- Worker pour les routes privées nécessaires.
- FFmpeg pour le montage.
- Moteur de rendu retenu : FFmpeg natif dans un environnement serveur isolé. FFmpeg.wasm reste un prototype comparatif non intégré.
- R2 temporaire uniquement si la solution retenue en a besoin.
- Stockage local des templates et préférences au départ.
- D1/Workflows/Containers seulement si un prototype démontre leur nécessité.

Aucune base de données métier, orchestration de campagne, gestion de comptes éditoriaux ou infrastructure multi-utilisateurs n'est prévue en V1.

## 5. Roadmap et progression

| Phase | Objet | État |
|---|---|---|
| 0 | Audit et simplification du périmètre et du socle | Validée |
| 1 | Import vidéo/audio et gestion de session | Validée : CI, Preview et essais Photos/Fichiers/audio/retrait confirmés |
| 2 | Découpage manuel, par intervalles et mixte | Validée : CI, Preview iPhone et essais des trois modes confirmés |
| 3 | Templates de phrases et habillage | Validée : création, édition et application groupée confirmées |
| 4 | Moteur de montage FFmpeg et audio/vidéo | En cours : FFmpeg natif sélectionné par l'utilisateur ; intégration, environnement cible et recette Preview à valider |
| 5 | Variantes et génération en lot | À venir |
| 6 | Prévisualisation et corrections individuelles | À venir |
| 7 | Export ZIP, stabilisation et tests finaux | À venir |
| Audit final | Sécurité, coût, rétention, recette et mise en ligne | À venir |

Chaque phase suit : **Lancement → Vérification → Corrections si besoin → Validation → Déploiement Preview**.

Aucune phase ne peut être marquée validée sur la seule base d'un build. Les essais réels nécessaires (notamment Safari iPhone, traitement de médias et export) doivent être consignés.

## 6. Garde-fous d'exploitation

- Ne jamais écraser les originaux.
- Pas d'accès public aux sources ou aux rendus par défaut.
- Ne pas commiter de secrets.
- Ne pas ajouter de service payant avant d'avoir mesuré et documenté son utilité et son coût.
- Prévoir suppression des sources et rendus temporaires.
- Afficher les échecs et permettre un nouveau rendu ciblé.
- Ne pas lancer un lot de 50 avant d'avoir mesuré un lot de référence.
- Toute phase validée doit être déployée en Preview.
- Aucun déploiement Production sans audit final et accord explicite.

## 7. Dernière preuve CI de la branche de base

La CI du commit `46c92fdb58b3b7e50236841ade60a54ef82a3ad0` a été rapportée réussie : format, lint, 17 tests unitaires et build TypeScript/Vite. Cette preuve concerne la branche de base avant les modifications documentaires de refonte ; la nouvelle branche doit repasser ses propres contrôles.

Le build Workers Preview de la branche de base a été rapporté réussi, mais ne prouve ni le fonctionnement HTTP réel, ni les bindings distants, ni un essai Safari.

## 8. Journal de la Phase 0 — refonte

- Branche créée : `refonte/eds-studio-v1-2026-12-12`.
- Base : `phase-1/r2-private-upload-2026-12-11`, commit `46c92fdb58b3b7e50236841ade60a54ef82a3`.
- Audit du dépôt et des documents de référence réalisé.
- Le périmètre historique « campagnes / comptes / calendrier / analytics / publication » est retiré du besoin V1.
- Les composants d'upload cloud ont été réévalués pendant la Phase 1 ; le prototype actuel privilégie l'import local.
- Aucun déploiement Production n'a été réalisé.

**Statut Phase 0 : validée.** Voir le rapport `docs/PHASE_0_REFONTE_AUDIT.md`.


## 9. Rapport de clôture Phase 0 — 2026-12-12

Rapport détaillé : [docs/PHASE_0_REFONTE_AUDIT.md](docs/PHASE_0_REFONTE_AUDIT.md).

La refonte documentaire a passé la CI GitHub run #149 et le déploiement Preview Cloudflare (build `4376a4a4-7139-4e3e-af2e-e58646a466f9`, version `24153089`). La Preview charge et `/api/health` retourne 200. La politique Cloudflare Access couvre les Preview URLs du Worker `eds`, requiert un membre du compte et fonctionne en default-deny. Le test HTTP automatisé de `/api/private` sans jeton annoncé reste non conclusif, car le navigateur ne révèle pas les en-têtes transmis et le résultat contredit le contrôle JWT présent dans le code et ses tests. L'ancien upload média est partiel : D1/migration/signataire indisponibles, R2 joignable ; sa pertinence sera tranchée en Phase 1.

Aucun code applicatif, réglage Cloudflare ou ressource Production n'a été modifié. Phase 0 est validée pour le recadrage et le socle Preview, avec les limites opérationnelles documentées ci-dessus.

## 10. Journal de la Phase 1 — import local

- L'ancienne interface d'upload multipart R2/D1 a été remplacée dans le frontend par un modèle de session locale.
- Import de plusieurs vidéos : MP4, MOV, M4V ; import audio distinct facultatif : MP3, WAV, M4A, AAC.
- Prévisualisation vidéo/audio, taille, durée, dimensions vidéo, retrait/remplacement des sources.
- Validation du type/extension et de la taille (2 Gio maximum par fichier), avec tests unitaires dédiés.
- Les fichiers restent dans la mémoire de la session navigateur via des Object URLs ; ils ne sont pas envoyés vers Cloudflare et ne sont pas conservés après fermeture/rechargement.
- CI GitHub run #159 réussie : format, lint, tests unitaires et build.
- Les essais réels iPhone Safari et navigateur desktop, dont import depuis Photos/Fichiers et comportement de fichiers volumineux, ne sont pas encore consignés.
- La décision de ne pas configurer D1/R2/signataire pour le parcours V1 est provisoire et fondée sur le besoin d'une session locale ; une reprise persistante/stockage distant sera considérée seulement si les essais révèlent un besoin.

**Statut Phase 1 :** prototype frontend et tests automatiques réussis ; validation manuelle et déploiement Preview du commit final restent à effectuer.

## 11. Preuves de déploiement Phase 1

- CI GitHub run #162 : réussie (format, lint, tests unitaires, build) sur le commit `9116ecfbde040f86f0b73c09d28f96ea8e915e16`.
- Cloudflare Workers Preview build ID : `b41a5ac9-5e54-49d0-ad8d-9482b8294671`.
- Commit déployé : `9116ecfbde040f86f0b73c09d28f96ea8e915e16`.
- Version : `refonte/eds-studio-v1-2026-12-12`.
- URL Preview : https://refonte-eds-studio-v1-2026-12-12-eds.6hh7gb2bdv.workers.dev/.
- Contrôle visuel Preview : titre EDS Studio, panneaux Vidéos et Piste audio, résumé de session et note de conservation locale affichés.
- Aucun média importé pendant le contrôle ; aucun changement Production.

**Validation Phase 1 :** CI et déploiement/affichage Preview confirmés. Import réel depuis un navigateur desktop et Safari iPhone non encore testé ; Phase 1 reste ouverte jusqu'à ces essais.

## 12. Validation manuelle Phase 1 — 2026-12-12

L'utilisateur a confirmé les quatre essais sur l'interface Preview :
- Importer une vidéo depuis Photos ou Fichiers : réussi.
- Vérifier sa lecture et ses métadonnées : réussi.
- Importer un audio séparé et vérifier sa lecture : réussi.
- Retirer une source puis en ajouter une autre : réussi.

**Statut Phase 1 : validée.** CI, build Preview, affichage de l'interface et essais fonctionnels réels confirmés. La session locale et l'absence de persistance après fermeture/rechargement restent le comportement prévu.

## 13. Phase 2 — moteur de découpage

- Moteur pur dans `src/clip-planner.ts`, temps normalisés en millisecondes entières.
- Mode manuel : une plage début/fin.
- Mode intervalles : départ, durée, pas, nombre maximum et arrêt automatique à la limite source.
- Mode mixte : assemblage et tri des plages manuelles et calculées.
- Contrôle strict des durées de 10 à 60 secondes et des limites de la vidéo.
- Chevauchements volontaires conservés ; suppression individuelle des passages.
- Aperçu des timecodes avant rendu ; aucun moteur FFmpeg ni rendu coûteux activé.
- 11 tests unitaires dédiés au moteur ; CI run #173 réussie, 34 tests au total, lint et build validés.
- Preview affichée et vérifiée sur iPhone ; l'utilisateur confirme le bon fonctionnement des modes manuel, intervalles et mixte.
- Les extraits sont des plages planifiées et non des fichiers vidéo autonomes ; leur lecture individuelle dépendra du rendu implémenté en Phase 4.

**Statut Phase 2 : validée le 2026-12-12.**

## 14. Phase 3 — bibliothèque de phrases et habillage (validée)

- Bibliothèque personnelle stockée localement dans le navigateur.
- Catégories et presets typographiques (Éditorial, Impact, Minimal).
- Création, modification, duplication, archivage et restauration des phrases.
- Application groupée à tous les extraits planifiés, puis ajustement indépendant par extrait.
- Prévisualisation du texte avec les paramètres du preset.
- Tests unitaires de persistance et des opérations de bibliothèque ; CI et build validés.
- L'utilisateur a confirmé la validation fonctionnelle de la Phase 3 le 2026-12-12.

**Statut Phase 3 : validée le 2026-12-12.**

## 15. Phase 4 — prototypes FFmpeg et mesures intermédiaires

**Périmètre :** intégrer FFmpeg natif côté serveur isolé, sélectionné par l'utilisateur le 2026-12-13. FFmpeg.wasm est conservé comme prototype comparatif et ne sera pas intégré au parcours principal.

### Prototypes créés
- `prototypes/browser` : application Vite autonome, moteur FFmpeg.wasm épinglé, import vidéo et audio, découpe 10–60 s, recadrage 9:16, texte incrusté, aperçu, téléchargement et chronométrage.
- `prototypes/native` : API Node 22 + FFmpeg natif, upload en flux, découpe 10–60 s, sortie H.264/AAC, recadrage 9:16, texte, conservation/remplacement/mixage audio, mesures et suppression du dossier temporaire.
- `prototypes/native/cloudflare` : Worker/Container isolé, non relié au Worker de l'application principale et non déployé.
- `docs/PHASE_4_PROTOTYPES.md` : procédure locale, versions, résultats et limites.
- `.github/workflows/phase4-prototypes.yml` : build navigateur et smoke/benchmark Docker natif sur médias synthétiques.

### Mesures intermédiaires
- FFmpeg natif local : 10 s = 1 251 ms ; 15 s = 1 708 ms ; 30 s = 3 457 ms ; 60 s = 7 041 ms.
- Source synthétique paysage H.264/AAC de 61 s ; sortie H.264/AAC 1080 × 1920.
- Remplacement et mixage audio testés sur source synthétique ; génération MP4 vérifiée par ffprobe.
- CI prototype : build FFmpeg.wasm réussi ; build image Docker, démarrage du conteneur local GitHub Actions, quatre rendus et contrôles audio/résolution/durée réussis.
- Ces mesures ne sont pas un benchmark Cloudflare ni un test sur média iPhone réel.

### Limites avant décision
- Aucun fichier vidéo personnel réel n'a été benchmarké dans cette session.
- Aucun test FFmpeg.wasm en exécution sur Safari iPhone ou desktop n'est encore consigné.
- Aucun rendu sur Cloudflare Containers ; aucune ressource payante activée.
- Compatibilité MOV/HEVC, mémoire maximale, stabilité longue durée, coût cloud et contraintes de licence restent à confirmer.

### Résultats mesurés et limites

- FFmpeg natif sur le média réel de 109,8 Mo : rendus de 10, 15, 30 et 60 s, H.264/AAC 1080 × 1920, texte incrusté, cadrage horizontal ajusté à 35 %, RSS FFmpeg d'environ 280–282 Mio ; rapport détaillé dans `docs/PHASE_4_REAL_MEDIA_RESULTS.md`.
- FFmpeg.wasm 0.12.15/core 0.12.10 : exécution Chromium headless sur source synthétique H.264/AAC de 61 s ; rendus 10/15/30/60 s, aperçu avec durées exactes, remplacement audio et mixage réussis. Les performances sont autour de 0,36× temps réel. Source et limites distinguées du test média réel.
- Le premier job wasm a produit les six sorties, puis a échoué pendant le nettoyage Playwright (`browser.process is not a function`). Le runner a été corrigé avec `BrowserServer` et la validation CI du nettoyage reste en cours.
- FFmpeg.wasm sur le fichier réel utilisateur, Safari iPhone, mesure mémoire wasm, MOV/HEVC, annulation et stabilité sur appareil restent à valider.
- Aucun test de rendu Cloudflare Containers et aucun coût cloud engagé. Le paquet `@ffmpeg/core` déclare GPL-2.0-or-later ; revue de licence requise avant intégration/distribution.

**Décision utilisateur (2026-12-13) : FFmpeg natif sélectionné comme moteur de référence.** Le prototype a réussi les rendus 10/15/30/60 s sur un média réel de 109,8 Mo. FFmpeg.wasm est écarté du parcours principal. La Phase 4 reste en cours : intégration applicative, exécution sur l'environnement serveur cible, validation coût/licence, tests d'annulation/nettoyage et déploiement Preview restent à effectuer. Aucun Container payant ni Production n'est activé.
