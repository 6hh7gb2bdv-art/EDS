# EDS Clip Factory — Feuille de route technique

**Ordre obligatoire :** sécuriser l'architecture et prouver le rendu cloud avant de développer toute l'interface.  
**Règle de livraison :** une phase n'est terminée que si ses tests passent, sa documentation est mise à jour et le déploiement est vérifié.

## Principes de développement

- Dépôt GitHub neuf et indépendant.
- Branche `main` protégée ; travail sur branches courtes et pull requests.
- Codex doit lire `PROJECT_STATE.md`, `SPECIFICATIONS.md` et `ROADMAP.md` avant toute modification.
- Pas de refonte opportuniste ni de fonctionnalité hors périmètre.
- Migrations D1 versionnées ; ne jamais modifier manuellement la base de production.
- Secrets uniquement dans Cloudflare secrets / variables sécurisées.
- Environnements `local`, `preview` et `production` séparés.
- Après chaque phase : tests, revue du diff, CI, déploiement preview et validation humaine.

## Phase 0 — Dépôt, sécurité et socle projet

### Objectif

Valider le socle applicatif, l'isolation Preview/Production, l'authentification réelle et les limites opérationnelles **sans créer de ressource Cloudflare payante**. La Phase 0 ne crée ni bucket R2, ni base D1, ni Container, ni Workflow métier.

### Travaux

- [x] Initialiser React + TypeScript + Vite avec Cloudflare Workers Static Assets.
- [x] Mettre en place conventions TypeScript, lint, format, tests et CI GitHub Actions.
- [x] Créer le Worker API et la configuration Worker Previews dans le dépôt.
- [x] Ajouter les tests unitaires de validation JWT Cloudflare Access.
- [ ] Protéger la branche `main` et exiger les contrôles CI requis.
- [ ] Vérifier dans Cloudflare les variables/secrets Access propres au Preview et leur portée.
- [ ] Vérifier qu'une politique Cloudflare Access protège effectivement les URL Preview ; vérifier explicitement les hostnames `workers.dev` et ne pas supposer que la protection du domaine de production s'y applique.
- [ ] Vérifier les réponses HTTP Preview : `/api/health`, `/api/private` sans identité, puis `/api/private` avec une session Access autorisée.
- [ ] Vérifier qu'aucune donnée ou ressource Production n'est liée à Preview et qu'aucun fallback Preview → Production n'existe.
- [ ] Effectuer les essais manuels Safari iOS et navigateur desktop sur l'URL Preview.
- [ ] Vérifier plan, facturation, alertes et limites de dépenses ; faire approuver un plafond mensuel avant tout service payant ou rendu.
- [ ] Documenter une procédure de rollback et l'état technique vérifié.

### Ressources et coûts

- Aucun bucket R2, binding R2, base D1, binding D1, Container ou Workflow métier n'est créé pendant cette phase.
- Les bindings de stockage Preview sont créés en Phase 1, uniquement après validation de la clôture Phase 0 et approbation explicite du budget.
- Les essais Phase 0 utilisent uniquement les routes et ressources déjà existantes, sans médias sensibles.
- Aucun déploiement Production n'est autorisé par la clôture Phase 0.

### Critères de sortie

- CI GitHub verte et build Worker Preview réussi.
- Branche `main` protégée avec contrôles requis.
- Authentification réelle Access vérifiée : accès anonyme refusé, accès autorisé accepté, session invalide refusée.
- URL Preview testée indépendamment en HTTP.
- Aucun secret dans Git ou bundle client.
- Isolation Preview/Production documentée et vérifiée.
- Essais iPhone Safari et desktop consignés.
- Plafond de dépenses approuvé et alertes configurées ou indisponibilités documentées.
- Rapport d'audit mis à jour avec preuves datées ; aucune validation manuelle déclarée sans essai réel.

## Phase 1 — Prototype de stockage cloud et import iPhone

### Travaux
- [ ] Créer un bucket R2 privé.
- [ ] Configurer CORS uniquement pour le domaine de preview et localhost de développement.
- [ ] Créer endpoint authentifié pour réserver un upload et produire des URLs temporaires.
- [ ] Implémenter upload direct navigateur → R2 ; ne pas faire transiter les fichiers lourds dans le Worker.
- [ ] Ajouter multipart/resume pour fichiers volumineux si validé par le prototype R2 S3-compatible.
- [ ] Enregistrer les métadonnées des médias dans D1.
- [ ] Implémenter contrôle MIME/taille, checksum quand disponible, clé non devinable et statut d'upload.
- [ ] Tester sur Safari iPhone avec un fichier vidéo issu de Photos et de Fichiers.
- [ ] Tester interruption réseau et reprise, y compris retour au premier plan sur Safari iOS.
- [ ] Vérifier multipart R2 : création et complétion signées côté serveur, parties UploadPart envoyées directement par le navigateur.

### Critères de sortie
- Upload réussi sur iPhone et desktop.
- Aucun bucket public.
- L'API ne reçoit pas le binaire vidéo complet.
- Les échecs d'upload peuvent être repris sans créer d'assets fantômes.

## Phase 2 — Spike FFmpeg dans Cloudflare Containers

### Travaux
- [ ] Créer une image Linux de rendu avec version FFmpeg épinglée.
- [ ] Déployer le Container via Workers Paid.
- [ ] Tester une vidéo 1080 × 1920, une source paysage, une source verticale et un clip iPhone HEVC si les médias fournis l'utilisent.
- [ ] Tester découpe, recadrage, texte, encodage H.264/AAC et export MP4.
- [ ] Lire les sources depuis R2 et déposer les rendus dans R2 sans exposer de secrets.
- [ ] Mesurer temps CPU, durée murale, mémoire, disque et coût pour 1, 5 puis 10 vidéos.
- [ ] Extrapoler prudemment le coût d'un lot de 50 ; ne pas extrapoler à partir d'un seul test sans marge.
- [ ] Tester annulation, timeout, erreur FFmpeg, arrêt/redémarrage du Container et nettoyage des fichiers temporaires.
- [ ] Vérifier qu'aucune donnée indispensable ne repose sur le disque éphémère du Container.
- [ ] Décider du type de Container (point de départ `standard-1`) et de la taille des sous-lots.

### Critères de sortie
- Le rendu cloud réel fonctionne de bout en bout.
- Un benchmark est archivé dans `docs/benchmarks/`.
- Le coût des Workflows (étapes + stockage persistant) est inclus dans l'estimation mensuelle.
- Une estimation de coût par 50 exports est documentée.
- La limite de dépenses et un mécanisme d'arrêt/limitation sont opérationnels.
- Si les coûts ou les limites sont inacceptables, réévaluer l'architecture avant de poursuivre.

## Phase 3 — Modèle de données et bibliothèque

### Travaux
- [ ] Écrire les migrations D1.
- [ ] Implémenter artistes et morceaux.
- [ ] Implémenter métadonnées des assets.
- [ ] Implémenter comptes (5 comptes éditoriaux configurables).
- [ ] Implémenter bibliothèque d'accroches, catégories, favoris, variables et statut actif.
- [ ] Implémenter projets/campagnes, capacité de 50 vidéos et compteurs.
- [ ] Ajouter audit events et suppression sécurisée.
- [ ] Ajouter validations de droits/statut de sortie des morceaux.

### Critères de sortie
- Les données persistent après reconnexion.
- Les contraintes de campagne et de droits sont testées.
- Les fichiers restent dans R2 ; D1 ne contient que métadonnées et object keys.

## Phase 4 — Générateur Mode A : clip seul

### Travaux
- [ ] Écran d'import et sélection d'un clip existant.
- [ ] Lecture/aperçu et timeline de sélection de segments.
- [ ] Saisie manuelle des timestamps.
- [ ] Proposition déterministe de cinq plages réparties dans le clip.
- [ ] Sélection d'un texte ou tirage sans doublon dans un pool actif.
- [ ] Paramètres de rendu/template sauvegardés.
- [ ] Création d'un batch et de render jobs idempotents.
- [ ] Rendu cloud FFmpeg.
- [ ] Écran de progression et erreurs récupérables.
- [ ] Grille d'aperçus de revue.

### Critères de sortie
- Un clip de trois minutes génère cinq exports corrects.
- Chaque vidéo conserve la relation avec son source clip, passage, texte et template.
- Aucun rendu ne modifie l'original.

## Phase 5 — Mode B : vidéo + audio

### Travaux
- [ ] Import et sélection d'une vidéo source.
- [ ] Import et sélection d'un fichier audio distinct.
- [ ] Timeline simple pour plages vidéo et audio.
- [ ] Audio original muet par défaut, options de mixage contrôlées.
- [ ] Génération de plusieurs couples de segments.
- [ ] Application d'accroches mémorisées.
- [ ] Rendu FFmpeg avec mapping audio explicite.
- [ ] Tests de synchronisation, niveau audio et durées.

### Critères de sortie
- Cinq vidéos sont générées avec le bon fichier audio et des segments vérifiés.
- Aucun bouclage automatique non demandé.
- Les paramètres sont modifiables et historisés.

## Phase 6 — Batch, édition individuelle et campagnes 50

### Travaux
- [ ] Validation globale du batch.
- [ ] Exclusion/refus individuel avant validation.
- [ ] Édition de texte sur un export précis.
- [ ] Nouveau rendu ciblé sans refaire le reste du lot.
- [ ] Versionner les paramètres et exports.
- [ ] Gérer jusqu'à 50 candidates par campagne.
- [ ] Reprendre un batch partiellement échoué sans rejouer les jobs réussis.
- [ ] Afficher les statuts et erreurs par élément.

### Critères de sortie
- Le lot peut être validé en une action.
- Une seule vidéo peut être corrigée et rerendue.
- La capacité 50 est appliquée côté serveur, pas seulement dans l'interface.

## Phase 7 — Comptes, réutilisation et calendrier éditorial

### Travaux
- [ ] Préconfigurer les cinq comptes et leurs lignes éditoriales.
- [ ] Affecter une ou plusieurs vidéos approuvées à un compte.
- [ ] Créer `creative_family_id` et relier les variantes.
- [ ] Appliquer l'espacement minimal de sept jours entre publications inter-comptes de la même famille.
- [ ] Afficher les conflits et dates disponibles.
- [ ] Ajouter une dérogation avec confirmation et journal d'audit.
- [ ] Générer fichiers, légendes, hashtags et manifestes de publication.
- [ ] Ajouter actions copier/télécharger utilisables sur iPhone.
- [ ] Saisie manuelle de l'URL/date/heure de publication réelle.

### Critères de sortie
- Deux publications quotidiennes par compte peuvent être préparées.
- Les réutilisations sont visibles et traçables.
- Le planning respecte sept jours par défaut et ne promet pas une optimisation algorithmique.

## Phase 8 — Analytics manuels, durcissement et pilote réel

### Travaux
- [ ] Saisie/import manuel des vues, likes, commentaires, partages, favoris et abonnements lorsqu'ils sont disponibles.
- [ ] Comparaison par accroche, morceau, passage, format et compte.
- [ ] Tests de charge et limites de concurrence de rendu.
- [ ] Audit permissions, URLs signées, CORS, suppression et secrets.
- [ ] Politique de rétention et suppression des vieux rendus approuvée.
- [ ] Tests iPhone réels et navigateurs desktop.
- [ ] Pilote d'une semaine avec un artiste et une campagne limitée.
- [ ] Revue des résultats, coûts et temps réellement passé.

### Critères de sortie
- Aucun défaut bloquant connu.
- Dépenses réelles documentées.
- Procédure de sauvegarde/restauration vérifiée.
- Validation humaine avant extension à tous les comptes.

## Ordre de priorité recommandé

1. Phase 0.
2. Phase 1.
3. Phase 2 — le spike cloud FFmpeg est un point de décision obligatoire.
4. Phase 3.
5. Phase 4.
6. Phase 6 — finaliser batch/édition après premier mode fonctionnel.
7. Phase 5.
8. Phase 7.
9. Phase 8.

## Definition of Done commune

Une tâche est terminée lorsque :

- le comportement attendu est implémenté ;
- les tests adaptés passent ;
- les erreurs et cas limites sont traités ;
- les migrations et contrats API sont documentés ;
- les critères d'accessibilité mobile sont vérifiés lorsque concernés ;
- le diff a été relu ;
- la CI est verte ;
- `PROJECT_STATE.md` et ce document reflètent l'état réel ;
- aucune affirmation de validation manuelle n'est faite sans test manuel réel.
