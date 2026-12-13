# EDS Studio — Feuille de route V1

**Version :** 2.0 — refonte simplifiée  
**Objectif :** produire rapidement des lots de clips courts à partir de vidéos et, si besoin, de pistes audio séparées.  
**Branche de travail :** `refonte/eds-studio-v1-2026-12-12`  
**État :** Phases 0 à 3 validées ; moteur natif FFmpeg sélectionné et validé par l'utilisateur ; Phase 4 — intégration et recette du moteur natif — en cours.

## Principes de développement

- Application personnelle, privée, à usage ponctuel.
- Une seule personne utilise le studio ; aucune architecture multi-utilisateurs.
- Découpage déterministe : manuel, par intervalles ou mixte.
- Aucune IA de détection ou de sélection des meilleurs moments.
- FFmpeg natif est le moteur de montage retenu. FFmpeg.wasm est écarté du parcours principal ; le prototype est conservé uniquement comme référence comparative.
- Priorité à un parcours complet qui produit réellement des fichiers, pas à l'infrastructure.
- Conserver le code fonctionnel ; supprimer uniquement après identification et tests.
- Les médias restent privés et temporaires.
- Publication manuelle, hors EDS Studio.
- Chaque phase suit obligatoirement : **Lancement → Vérification → Correction si besoin → Validation → Déploiement Preview**.
- La production ne sera mise en ligne qu'après audit final et validation explicite.

## Périmètre V1

EDS Studio doit permettre de :
1. importer une vidéo et éventuellement un fichier audio séparé ;
2. choisir les extraits manuellement, par intervalles, ou en combinant les deux ;
3. fixer une durée de 10 à 60 secondes ;
4. appliquer des phrases et templates visuels enregistrés ;
5. régler le cadrage, quelques filtres et le comportement audio ;
6. réutiliser certains passages pour créer des variantes ;
7. générer jusqu'à 50 clips par session lorsque les benchmarks le permettent ;
8. prévisualiser et corriger chaque clip ;
9. exporter individuellement ou en ZIP.

Hors périmètre : détection IA, comptes/campagnes, calendrier, analytics, synchronisation multi-utilisateurs, connexion ou publication automatique sur TikTok.

---

## Cycle obligatoire de chaque phase

Pour chacune des Phases 0 à 7 :

1. **Lancement** — lire les documents et le code concernés, confirmer le périmètre et établir le point de départ.
2. **Vérification** — contrôler le code, les tests, les critères d'acceptation et les cas limites.
3. **Corrige si besoin** — corriger les défauts constatés, puis rejouer les contrôles affectés.
4. **Validation** — consigner les preuves, le résultat de chaque critère et les limites non vérifiées.
5. **Déploiement** — publier la version validée en Preview, vérifier le build et le parcours de Preview. Ne pas déployer en Production à cette étape.

La phase suivante ne commence que lorsque la précédente est validée. Un contrôle CI vert ne remplace jamais un test manuel exigé.

## Phase 0 — Audit et simplification du socle

### Lancement
- Créer une branche de refonte à partir de la branche contenant le prototype d'upload.
- Relire `PROJECT_STATE.md`, `SPECIFICATIONS.md`, l'ancienne roadmap, le rapport d'audit, le frontend, le Worker et les tests.
- Établir l'inventaire exact du code réellement présent.

### Vérification
- Identifier les composants React, routes Worker, migrations, bindings, dépendances et tests.
- Vérifier les mécanismes de sécurité existants.
- Identifier les dépendances Cloudflare et les coûts potentiels.
- Séparer ce qui est déjà implémenté de ce qui n'existe que dans les anciennes spécifications.
- Confirmer que le périmètre supprimé n'est pas requis pour le workflow personnel.

### Corrige si besoin
- Réécrire les trois documents canoniques pour refléter le produit V1 simplifié.
- Retirer les objectifs de campagnes, comptes éditoriaux gérés dans l'app, calendrier, analytics, publication et IA de détection.
- Conserver temporairement les composants d'upload jusqu'à décision d'architecture.
- Ne supprimer aucune ressource distante ou migration existante pendant le cadrage.

### Validation
- Périmètre V1 cohérent entre les trois documents.
- Inventaire de l'existant et des manques vérifiable.
- Architecture légère et décisions encore ouvertes clairement identifiées.
- Aucun secret dans les fichiers ni modification Production.
- CI documentaire/applicative verte.

### Déploiement
- Déploiement Preview de la branche si Workers Builds l'effectue pour cette branche.
- Vérifier le résultat du build Preview.
- Aucun déploiement Production.

## Phase 1 — Import vidéo/audio et session de production

### Lancement
- Examiner l'upload R2/D1 existant : R2 joignable mais D1/migration/signataire non configurés en Preview.
- Comparer ce mécanisme à une session locale, cohérente avec l'usage personnel ponctuel.
- Définir les sources vidéo/audio et leur cycle de vie dans le navigateur.

### Vérification
- Le dépôt contenait un upload cloud multipart, mais il dépend de bindings/migration/secrets qui n'étaient pas validés.
- Pour le parcours V1, les fichiers n'ont pas besoin d'être stockés de façon permanente entre les sessions.
- L'import local évite une configuration cloud, des frais de transfert/stockage et la persistance métier prématurée.
- La compatibilité iPhone Safari, la sélection depuis Photos/Fichiers et la mémoire des gros médias nécessitent un essai réel sur appareil.

### Corrige si besoin
- Remplacer l'écran d'upload cloud par une session locale.
- Ajouter import multiple vidéo : MP4, MOV, M4V.
- Ajouter une piste audio séparée facultative : MP3, WAV, M4A, AAC.
- Afficher prévisualisation, nom, taille, durée et dimensions vidéo.
- Permettre le retrait d'une vidéo, et le remplacement/retrait de la piste audio.
- Valider format déclaré/extension et taille maximale de 2 Gio par fichier.
- Libérer les Object URLs lors du retrait et à la fermeture du composant.
- Indiquer explicitement que les fichiers restent dans l'onglet et doivent être sélectionnés à nouveau après fermeture ou rechargement.
- Ne pas configurer D1/R2 ou ajouter un service payant sans preuve qu'une session locale ne suffit pas.

### Validation
- Tests automatiques de validation média : présents.
- CI run #159 : format, lint, tests et build réussis.
- Interface locale implémentée dans `src/App.tsx`.
- Import depuis Photos/Fichiers sur iPhone Safari : en attente d'essai physique.
- Import sur navigateur desktop avec vrais médias : en attente d'essai.
- Gros fichiers et comportement mémoire : à mesurer sur les appareils cibles.

**État :** validée. L'utilisateur a confirmé les essais réels : import vidéo depuis Photos/Fichiers, lecture et métadonnées, import/lecture audio séparé, retrait puis ajout d'une source.

### Déploiement
- [x] Build Preview Cloudflare confirmé pour le commit `9116ecfbde040f86f0b73c09d28f96ea8e915e16` (build `b41a5ac9-5e54-49d0-ad8d-9482b8294671`).
- [x] Interface Preview chargée : titre EDS Studio, panneaux Vidéos/Piste audio et note sur la session locale visibles.
- [ ] Import réel depuis navigateur desktop.
- [ ] Import réel depuis Photos/Fichiers sur iPhone Safari.
- [ ] Vérification d'un fichier volumineux et du comportement mémoire.
- Aucun déploiement Production.

## Phase 2 — Moteur de découpage

### Lancement
- Format temporel unique : millisecondes entières.
- Moteur pur indépendant du rendu vidéo.
- Interface intégrée à la session d'import : manuel, intervalles, mixte.

### Vérification
- 11 tests unitaires couvrent les calculs manuels, intervalles, limites, chevauchements, tri mixte et timecodes.
- CI GitHub run #173 : format, lint, 34 tests et build réussis.
- Le build ne lance aucun moteur de rendu vidéo.

### Corrige si besoin
- Les plages sont bornées par la durée de la source.
- Les durées inférieures à 10 s et supérieures à 60 s sont refusées.
- Les séquences d'intervalles s'arrêtent à la limite source ; les passages incomplets ne sont pas ajoutés.
- Les chevauchements volontaires sont conservés.
- L'aperçu liste les timecodes et permet de retirer chaque passage.

### Validation
- [x] Moteur manuel implémenté.
- [x] Moteur par intervalles implémenté.
- [x] Combinaison mixte implémentée.
- [x] Tests unitaires calculs et limites.
- [x] CI format/lint/tests/build.
- [x] Preview du moteur vérifiée sur iPhone.
- [x] Essais utilisateur des trois modes sur un média réel : fonctionnement confirmé.
- [x] Vérification visuelle et tactile sur iPhone.

**État :** Phase 2 validée le 2026-12-12. L'utilisateur confirme que le découpage manuel, par intervalles et mixte fonctionne. Les extraits sont des plages planifiées ; ils ne sont pas encore des fichiers vidéo lisibles individuellement, car le rendu FFmpeg relève de la Phase 4.

### Déploiement
- Déployer uniquement en Preview après CI verte.
- Aucun moteur de rendu coûteux activé.
- Aucun déploiement Production.

## Phase 3 — Templates de phrases et habillage

### Lancement
- Définir le modèle local des phrases, catégories et styles.

### Vérification
- Tester création, modification, duplication, archivage, suppression et application à un clip/lot.
- Vérifier lisibilité, retours à la ligne, zones sûres verticales et textes longs.

### Corrige si besoin
- Ajouter la bibliothèque locale de phrases.
- Ajouter les variables explicitement supportées.
- Permettre la modification individuelle et la prévisualisation.
- Définir quelques presets sobres de texte.
- Garder des accroches promotionnelles honnêtes ; ne pas fabriquer de témoignages personnels fictifs.

### Validation
- Les phrases et styles persistent localement.
- Un template peut être appliqué à plusieurs clips.
- Une phrase peut être changée pour un seul clip.
- La prévisualisation reflète les paramètres de sortie.

### Déploiement
- Déployer en Preview et tester sur iPhone et desktop.

## Phase 4 — Intégration du moteur natif FFmpeg

**Décision validée par l'utilisateur le 13 décembre 2026 :** FFmpeg natif est le moteur de référence d'EDS Studio. FFmpeg.wasm n'est pas retenu pour le parcours principal en raison de ses performances nettement inférieures dans les benchmarks disponibles. Son prototype reste isolé comme preuve comparative, sans être intégré à l'application.

### Preuves disponibles
- Le prototype natif a généré des clips de 10, 15, 30 et 60 secondes à partir d'un média utilisateur MP4 H.264/AAC de 109,8 Mo.
- Les sorties ont été contrôlées : MP4 H.264/AAC, 1080 × 1920, 30 i/s, durée attendue, piste audio présente.
- Le cadrage horizontal ajustable a permis de conserver le sujet sur le média de test.
- Le prototype natif a aussi passé les tests Docker/CI sur une source synthétique, avec remplacement et mixage audio.
- FFmpeg.wasm a été mesuré dans Chromium headless sur source synthétique uniquement ; il est environ 14 fois plus lent dans la comparaison CI commune. Ce résultat n'est pas un test Safari iPhone.

### Lancement
- Prendre le prototype natif comme base d'intégration.
- Définir le contrat entre l'interface et le moteur : sources, segments, texte, cadrage, filtres, audio, progression, annulation et suppression des temporaires.
- Garder le moteur natif isolé du Worker principal jusqu'à validation de son exécution en environnement représentatif.

### Vérification
- Revalider le prototype natif sur le média utilisateur et vérifier le rapport de rendu, le cadrage, la synchronisation et la lecture.
- Vérifier les flux audio : conservation, remplacement et mixage avec niveaux contrôlés.
- Tester erreurs, annulation, répétition d'un job, nettoyage et limites de taille.
- Tester le format MOV/HEVC iPhone si disponible.
- Exécuter un smoke test et un benchmark dans l'environnement serveur cible (Cloudflare Container) avant de le retenir comme hébergement.
- Mesurer démarrage à froid, CPU, mémoire, disque temporaire, transfert et coût. Aucun test facturable sans accord explicite.
- Vérifier les licences et notices FFmpeg/paquets système utilisés dans l'image native.

### Corrections
- Corriger les écarts entre l'aperçu et le rendu final, notamment le cadrage.
- Épingler les versions FFmpeg et de l'image système.
- Ajouter des erreurs compréhensibles, progression, annulation et nettoyage garanti.
- Préserver les originaux ; limiter la durée de vie des médias et rendus temporaires.
- Ne pas ajouter D1, Workflows ou une ressource payante non validée.

### Validation
- Rendu réussi de clips 10, 15, 30 et 60 s sur médias représentatifs.
- Sorties conformes : ratio 9:16, résolution, codec, durée, son, synchronisation et texte.
- Audio source, remplacement et mixage vérifiés.
- Cadrage ajustable cohérent entre aperçu et fichier final.
- Annulation, erreurs, retries et nettoyage testés.
- Capacité et coût du moteur d'exécution cible mesurés et acceptés.
- Revue de sécurité et de licence documentée.

### Déploiement
- Intégrer le moteur natif derrière une interface de service isolée.
- Déployer et vérifier en Preview uniquement après réussite des contrôles et validation des coûts.
- Aucun Container payant ni déploiement Production n'est autorisé par la seule sélection du moteur.

**État :** moteur natif sélectionné ; Phase 4 reste ouverte jusqu'à intégration, validation de l'environnement d'exécution cible et recette Preview.

## Phase 5 — Variantes et génération en lot

### Lancement
- Définir le modèle d'une variante : source, segment, phrase, template, filtre et paramètres audio/visuels.

### Vérification
- Tester plusieurs clips issus du même passage.
- Tester différentes phrases et différents presets visuels.
- Tester ajustements de début/fin configurés par l'utilisateur.
- Tester lots de 1, 5, 15 clips, puis 50 seulement après benchmark.

### Corrige si besoin
- Ajouter la composition des variantes et la file de rendu.
- Ajouter progression par clip, états d'erreur et relance ciblée.
- Garantir qu'un clip réussi ne soit pas recalculé lors d'un retry.
- Contrôler concurrence, mémoire, espace disque et coût.
- Garder les différences éditoriales explicites ; aucun mécanisme ne doit viser à masquer le caractère répété du contenu ou contourner les règles des plateformes.

### Validation
- Un lot produit exactement les variantes demandées.
- Une variante utilise les bons passages, phrases, filtres et réglages audio.
- Une erreur isolée n'annule pas les rendus réussis.
- Le plafond de 50 est compatible avec les benchmarks mesurés.

### Déploiement
- Déployer en Preview et exécuter des lots de test représentatifs.

## Phase 6 — Prévisualisation et corrections individuelles

### Lancement
- Construire l'écran de revue du lot.

### Vérification
- Tester lecture, ordre, chargement, navigation tactile et affichage des paramètres.
- Tester correction d'un seul clip et nouveau rendu ciblé.

### Corrige si besoin
- Ajouter grille ou liste verticale de prévisualisation.
- Permettre de changer texte, passage, cadrage, filtre et audio lorsque le moteur le permet.
- Ajouter suppression d'une variante et relance individuelle.
- Conserver le lien entre source, paramètres et fichier rendu.

### Validation
- Tous les clips du lot sont prévisualisables.
- Une modification n'altère pas les autres clips.
- La version active est clairement identifiée.
- Fonctionnement vérifié sur iPhone et desktop.

### Déploiement
- Déployer en Preview et valider le parcours de revue complet.

## Phase 7 — Export, stabilisation et recette V1

### Lancement
- Implémenter l'export individuel et groupé.

### Vérification
- Tester MP4 individuels, archive ZIP, noms de fichiers, tailles, intégrité et téléchargement.
- Tester lots représentatifs de 1, 5, 15 et 50 fichiers selon la capacité réellement mesurée.
- Tester la suppression des temporaires et la récupération après erreur.

### Corrige si besoin
- Corriger téléchargement iOS, création ZIP, mémoire, progression, nettoyage et messages d'erreur.
- Simplifier le parcours jusqu'à : importer → découper → personnaliser → générer → vérifier → exporter.
- Mettre à jour README et procédures d'exploitation.

### Validation
- Une session complète fonctionne sur iPhone et ordinateur.
- Les MP4 s'ouvrent et sont synchronisés.
- Le ZIP contient exactement les fichiers sélectionnés.
- Les fichiers temporaires peuvent être supprimés.
- CI, tests média et tests manuels sont consignés.

### Déploiement
- Déployer la V1 candidate en Preview et exécuter la recette finale.

## Audit final et mise en ligne Production

### Audit
- Revue complète du périmètre et des flux.
- Revue sécurité : Access, Worker, stockage, URLs signées, CORS et secrets.
- Revue des fichiers temporaires, rétention et suppression.
- Revue des dépendances, limites et coûts réels.
- Tests iPhone Safari et desktop.
- Test de bout en bout avec une vraie session et un lot représentatif.
- Vérification rollback et restauration si une donnée persistante est utilisée.
- Relecture de tous les diffs et de la CI.

### Corrections
- Corriger tout défaut bloquant ou critique.
- Rejouer les tests affectés.
- Ne pas masquer les limites non résolues.

### Validation
- Tous les critères V1 sont prouvés.
- Coûts et ressources externes connus.
- Aucun média ou secret exposé.
- Rapport d'audit daté.
- Accord explicite du propriétaire pour la mise en ligne.

### Mise en ligne
- Déployer Production uniquement après accord explicite.
- Vérifier l'application en production et conserver la procédure de rollback.
- Ne pas activer de fonctions inutiles ni de ressources payantes non approuvées.

## Definition of Done

Une phase est terminée uniquement lorsque :
- le comportement attendu est implémenté ;
- les contrôles adaptés sont exécutés et réussis ;
- les défauts constatés sont corrigés ;
- les cas limites sont traités ou documentés ;
- le diff est relu ;
- la CI est verte ;
- les documents canoniques sont mis à jour ;
- les preuves manuelles requises sont consignées ;
- la version est déployée et vérifiée en Preview.

Un déploiement Preview réussi ne vaut pas validation Production. Aucun déploiement Production n'est implicite dans la clôture d'une phase.
