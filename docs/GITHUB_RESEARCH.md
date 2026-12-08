# GITHUB_RESEARCH — EDS Clip Factory

**Document type:** Recherche technique préalable  
**Date:** 2026-12-06  
**Scope:** Projets open source comparables, architecture, réutilisation de code et licences  
**Status:** Référence de recherche — ne déclenche pas la phase 0

---

## 1. Objet

Ce document complète le pack de cadrage EDS Clip Factory. Il recense des projets GitHub publics qui présentent des mécanismes comparables à tout ou partie du système attendu.

Objectifs :

- repérer les mécanismes techniques déjà éprouvés ;
- identifier les dépôts utiles à examiner plus profondément ;
- distinguer inspiration architecturale et réutilisation effective de code ;
- éviter de reconstruire des mécanismes standards inutilement ;
- conserver l'architecture et les décisions fonctionnelles propres à EDS Clip Factory.

Cette recherche ne signifie pas que les projets cités ont été intégrés, installés, exécutés ou testés dans EDS. Les constats portent sur les métadonnées des dépôts, leurs README et, lorsque disponible, leurs fichiers de licence consultés le 6 décembre 2026.

## 2. Contexte EDS à préserver

Les choix fonctionnels et techniques du pack EDS restent la source de vérité. La recherche ne doit pas les modifier implicitement.

Les éléments structurants à conserver sont notamment :

- application privée et mobile-first, utilisable depuis Safari sur iPhone ;
- campagne de 50 vidéos candidates ;
- validation en batch, avec possibilité d'exclure des vidéos individuelles ;
- montage volontairement simple ;
- hébergement cloud des médias ;
- stockage média privé sur Cloudflare R2 ;
- métadonnées et états persistés dans Cloudflare D1 ;
- orchestration asynchrone par Cloudflare Workflows ;
- rendu FFmpeg hors du cycle d'exécution court d'un Worker, via le composant de calcul prévu dans le pack ;
- absence d'automatisation de connexion ou de publication TikTok lorsque le pack prévoit une publication manuelle.

Le dépôt EDS ciblé est `6hh7gb2bdv-art/EDS`, branche par défaut `main`. Ce document est ajouté à ce dépôt sans modifier les autres fichiers de spécifications et sans lancer la phase 0.

## 3. Projets examinés

### 3.1 Remotion

- Dépôt : https://github.com/remotion-dev/remotion
- Documentation : https://www.remotion.dev/docs/
- Licence : https://github.com/remotion-dev/remotion/blob/main/LICENSE.md
- Pertinence : élevée pour les compositions vidéo paramétrables et le rendu par lots.

Le projet documente la création de vidéos avec des composants et technologies web, des compositions réutilisables, des éléments, transitions, légendes, effets et des rendus programmatiques.

Pistes d'étude pour EDS :

- représenter chaque sortie vidéo comme une composition et un jeu de paramètres ;
- séparer le modèle visuel du contenu variable ;
- générer plusieurs variantes à partir d'une même composition ;
- formaliser un contrat de données stable pour les paramètres d'une vidéo.

Limites :

- Remotion est un framework de rendu/composition, pas à lui seul un système complet de campagne, stockage, authentification ou validation humaine ;
- son intégration doit être évaluée face au moteur FFmpeg et à l'architecture Cloudflare retenus dans le pack.

Licence :
La licence Remotion consultée le 6 décembre 2026 est une licence spécifique à deux niveaux, et non une licence MIT/Apache standard. Elle autorise l'utilisation gratuite, sous conditions d'éligibilité, notamment pour les individus et certaines petites structures. Certaines organisations à but lucratif qui ne satisfont pas aux critères doivent obtenir une licence entreprise. La licence interdit notamment de copier ou modifier le code pour vendre, louer, licencier, relicencier ou sous-licencier un dérivé de Remotion. Vérifier les conditions exactes et l'éligibilité avant toute incorporation ou utilisation durable.

**Décision de recherche :** étudier en priorité le modèle de composition et les interfaces de rendu. Ne pas adopter le code sans validation de licence.

### 3.2 FFmate

- Dépôt : https://github.com/welovemedia/ffmate
- Documentation : https://docs.ffmate.io/
- Licence : https://github.com/welovemedia/ffmate/blob/main/LICENSE
- Pertinence : très élevée pour la conception du moteur de tâches média.

Le README décrit notamment :

- API REST de soumission et de gestion de tâches FFmpeg ;
- interface de supervision ;
- file d'attente intégrée, priorités et limitation de concurrence ;
- presets ;
- webhooks ;
- scripts avant/après traitement ;
- watchfolders ;
- possibilité de faire fonctionner plusieurs instances.

Pistes d'étude pour EDS :

- machine à états des tâches ;
- transitions, erreurs et reprise ;
- limitation du nombre de rendus concurrents ;
- séparation entre API, service de tâches, moteur FFmpeg et persistance ;
- notifications de fin et d'échec ;
- presets de rendu.

Limites :

- stack et architecture différentes de celles d'EDS : application Go, API, interface séparée, base SQLite/PostgreSQL et moteur FFmpeg externe ;
- ne pas introduire automatiquement PostgreSQL, Go, une infrastructure cluster ou des composants supplémentaires dans EDS.

Licence :
AGPL-3.0. Une réutilisation ou modification distribuée, et certaines utilisations du logiciel modifié sur réseau, peuvent entraîner des obligations de mise à disposition du code source correspondant. Ne pas copier de code FFmate dans EDS sans analyse de compatibilité et validation juridique adaptée.

**Décision de recherche :** référence d'architecture prioritaire. Inspiration conceptuelle recommandée ; intégration directe du code non retenue à ce stade.

### 3.3 StreamPot

- Dépôt : https://github.com/StreamPot/StreamPot
- Documentation : https://docs.streampot.io/
- Licence : https://github.com/StreamPot/StreamPot/blob/main/LICENSE
- Pertinence : élevée pour l'interface entre une application et un moteur de transformation média.

Le README décrit une infrastructure de transformation de média permettant notamment le découpage d'une vidéo, la suppression ou l'extraction de l'audio, le transcodage, la soumission d'un job depuis un serveur et la récupération du statut et de l'URL de sortie.

L'exemple d'API illustre un enchaînement source → position de départ → durée → fichier de sortie → exécution → statut du job.

Pistes d'étude pour EDS :

- contrat d'entrée/sortie d'un job de rendu ;
- représentation d'une opération média ;
- séparation de la soumission et de l'exécution ;
- suivi du statut par identifiant de job ;
- URL de résultat et gestion de la sortie.

Limites :

- le projet est indiqué comme étant à un stade précoce dans son README ;
- il s'agit d'une référence d'API et de transformation, pas d'un système complet de campagnes de 50 vidéos.

Licence :
MIT. La licence permet la réutilisation, la modification et la distribution sous réserve de conserver les mentions de copyright et le texte de licence dans les copies ou parties substantielles.

**Décision de recherche :** meilleure référence candidate pour étudier un contrat de traitement vidéo. Examiner la maturité, les dépendances, les tests et la sécurité avant de reprendre du code.

### 3.4 ShortsGenerator

- Dépôt : https://github.com/leamsigc/ShortsGenerator
- Licence : https://github.com/leamsigc/ShortsGenerator/blob/main/LICENSE
- Pertinence : élevée pour l'expérience utilisateur d'un outil de création de vidéos courtes.

Le README décrit notamment :

- frontend Nuxt et backend Python/Flask ;
- génération et régénération vidéo ;
- sélection de formats ;
- templates de sous-titres ;
- import d'images ;
- gestion de musiques ;
- bibliothèque et configuration de voix ;
- endpoints distincts pour génération, script, extraction de frame, annulation et audio ;
- historique/gestion de vidéos et planification sociale selon les intégrations configurées.

Pistes d'étude pour EDS :

- organisation des écrans de création ;
- séparation des opérations de génération et régénération ;
- états d'interface pendant les traitements ;
- expérience de sélection et de configuration des éléments d'une vidéo ;
- présentation des rendus et des actions disponibles.

Limites :

- périmètre beaucoup plus large que le montage simple retenu pour EDS ;
- présence d'intégrations, de dépendances IA, TTS, médias de stock et de planification qui ne doivent pas être importées sans besoin explicite ;
- stack différente de celle d'EDS.

Licence :
MIT selon le fichier LICENSE consulté. Conserver copyright et texte de licence pour toute partie de code réutilisée.

**Décision de recherche :** référence UX secondaire. Ne pas importer son périmètre de fonctionnalités.

### 3.5 LosslessCut

- Dépôt : https://github.com/mifi/lossless-cut
- Licence : https://github.com/mifi/lossless-cut/blob/master/LICENSE
- Pertinence : moyenne à élevée pour l'ergonomie de sélection et de découpage.

Le README présente une interface graphique multiplateforme reposant sur FFmpeg et des opérations rapides de découpage audio/vidéo, dont le trimming sans réencodage dans les cas pris en charge.

Pistes d'étude pour EDS :

- ergonomie de choix des points de coupe ;
- visualisation de la durée et des segments ;
- contrôles de lecture/prévisualisation ;
- séparation entre sélection d'un extrait et encodage de sortie.

Limites :

- application de bureau et non application web mobile-first ;
- objectif d'édition plus général que celui d'EDS ;
- certaines opérations sans réencodage ne seront pas adaptées aux transformations de format ou de composition d'EDS.

Licence :
GPL-2.0 selon le fichier LICENSE consulté. Ne pas copier de code dans EDS sans analyse des implications de la GPL. L'observation du comportement et l'inspiration UX sont préférables à ce stade.

**Décision de recherche :** inspiration UX pour la sélection d'extraits, pas un socle logiciel.

### 3.6 Video-transcode-queue

- Dépôt : https://github.com/n1207n/video-transcode-queue
- Licence : non confirmée dans le contrôle effectué ; vérifier le fichier de licence et les dépendances avant toute réutilisation.
- Pertinence : référence d'architecture, faible pour une adoption directe.

Le README décrit un exemple d'infrastructure de téléchargement/transcodage vidéo avec React, API REST en Go, PostgreSQL, Redis, producteurs/consommateurs de tâches et transcodeur.

Pistes d'étude :

- séparation UI/API/queue/worker ;
- traitement asynchrone découplé ;
- circulation des tâches de l'API vers les consommateurs.

Limites :

- architecture orientée Kubernetes/Helm/Minikube ;
- dépendances d'infrastructure non nécessaires au périmètre EDS ;
- ancienneté et compatibilité actuelles à réévaluer.

**Décision de recherche :** référence de séparation des responsabilités uniquement. Ne pas reprendre son infrastructure.

## 4. Synthèse — correspondance des besoins

| Besoin EDS                          | Référence principale  | Usage prévu                    |
| ----------------------------------- | --------------------- | ------------------------------ |
| Modèle de composition vidéo         | Remotion              | Étudier                        |
| Variantes d'un template             | Remotion              | Adapter le concept             |
| Découpage et transformation FFmpeg  | StreamPot             | Examiner contrat et opérations |
| États des tâches et gestion de file | FFmate                | Étudier l'architecture         |
| Concurrence et reprises             | FFmate                | Adapter au modèle Workflows    |
| Interface de création de Shorts     | ShortsGenerator       | Inspiration UX                 |
| Choix visuel d'un extrait           | LosslessCut           | Inspiration UX                 |
| Séparation API/queue/worker         | Video-transcode-queue | Référence conceptuelle         |

## 5. Orientation technique recommandée

Conserver le socle Cloudflare décrit dans les spécifications EDS. Ne pas remplacer cette architecture par les stacks rencontrées dans les dépôts analysés.

Flux logique à préserver :

1. Application web mobile-first.
2. API Worker : authentification, autorisation, validation et orchestration.
3. D1 : campagnes, vidéos, paramètres, statuts et historique.
4. R2 privé : sources, fichiers intermédiaires nécessaires et exports.
5. Workflows : orchestration des lots, progression, reprises et contrôles.
6. Environnement de rendu prévu par les spécifications : FFmpeg, hors du cycle court d'un Worker.
7. Retour d'état et présentation des rendus pour validation humaine.

Le schéma détaillé reste celui de l'architecture technique du pack. Ce document ne constitue pas une autorisation à changer les services, les bindings, les schémas ou les décisions verrouillées.

## 6. Principes de réutilisation du code

Aucun code externe ne doit être copié directement sur la seule base de ce rapport.

Avant toute incorporation d'un fichier, d'un module ou d'un extrait de code :

1. identifier précisément le dépôt, le chemin du fichier, la révision/commit et l'auteur ;
2. vérifier la licence présente à la révision concernée, ainsi que les licences des dépendances ;
3. vérifier la compatibilité avec la distribution et l'hébergement prévus pour EDS ;
4. conserver les notices, copyrights et textes de licence requis ;
5. documenter la provenance du code dans un registre de dépendances et d'attributions ;
6. isoler et tester l'intégration ;
7. demander une validation spécifique si la licence est copyleft, duale, absente, modifiée ou ambiguë.

Classification initiale de cette recherche :

| Projet                | Licence observée                  | Position                                                                     |
| --------------------- | --------------------------------- | ---------------------------------------------------------------------------- |
| StreamPot             | MIT                               | Réutilisation envisageable après audit technique et conservation des notices |
| ShortsGenerator       | MIT                               | Réutilisation envisageable après audit technique et conservation des notices |
| Remotion              | Licence spécifique à deux niveaux | Vérifier l'éligibilité et les conditions ; pas d'incorporation automatique   |
| FFmate                | AGPL-3.0                          | Inspiration conceptuelle ; pas de copie directe sans analyse approfondie     |
| LosslessCut           | GPL-2.0                           | Inspiration UX ; pas de copie directe sans analyse approfondie               |
| Video-transcode-queue | Non confirmée                     | Aucune réutilisation de code tant que la licence n'est pas établie           |

Le caractère personnel ou non commercial du projet ne neutralise pas les obligations des licences.

## 7. Travail à effectuer pendant la phase 0

Cette recherche fournit des pistes, pas des validations techniques. La phase 0 devra notamment :

- comparer les besoins EDS aux interfaces et abstractions repérées ;
- choisir le contrat de données d'un job de rendu ;
- définir les états et transitions autorisés d'une vidéo et d'un batch ;
- définir l'idempotence, les reprises, l'annulation et les erreurs ;
- déterminer les limites de concurrence et la stratégie de reprise ;
- confirmer le rôle de Workflows et du moteur de rendu ;
- vérifier le traitement sécurisé des fichiers et des URL R2 ;
- contrôler la compatibilité mobile et les prévisualisations ;
- établir une décision documentée sur l'usage éventuel de Remotion ou d'un moteur FFmpeg direct ;
- produire une décision technique argumentée, sans importer des fonctionnalités qui ne figurent pas dans les spécifications.

## 8. Consigne à Codex

Avant de développer une fonction de traitement vidéo ou de batch :

1. lire ce document et les spécifications EDS ;
2. consulter les dépôts cités uniquement pour la fonction pertinente ;
3. examiner le code source réel, ses tests, son historique et sa licence ;
4. préférer une implémentation indépendante inspirée des principes observés lorsque la copie n'est pas nécessaire ;
5. ne pas ajouter de dépendance ni changer d'infrastructure sans justification écrite et validation ;
6. ne pas élargir le périmètre fonctionnel ;
7. ne pas démarrer une phase suivante sans respecter les critères de sortie de la roadmap.

## 9. Références

- Remotion : https://github.com/remotion-dev/remotion
- Remotion License : https://github.com/remotion-dev/remotion/blob/main/LICENSE.md
- FFmate : https://github.com/welovemedia/ffmate
- FFmate License : https://github.com/welovemedia/ffmate/blob/main/LICENSE
- StreamPot : https://github.com/StreamPot/StreamPot
- StreamPot License : https://github.com/StreamPot/StreamPot/blob/main/LICENSE
- ShortsGenerator : https://github.com/leamsigc/ShortsGenerator
- ShortsGenerator License : https://github.com/leamsigc/ShortsGenerator/blob/main/LICENSE
- LosslessCut : https://github.com/mifi/lossless-cut
- LosslessCut License : https://github.com/mifi/lossless-cut/blob/master/LICENSE
- Video-transcode-queue : https://github.com/n1207n/video-transcode-queue

---

**Fin du document.**  
**Aucune phase de développement n'a été exécutée par cette recherche.**
