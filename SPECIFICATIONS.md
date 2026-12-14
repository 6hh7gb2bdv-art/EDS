# EDS Studio — Spécifications fonctionnelles V1

**Version :** 2.0 — refonte du périmètre  
**Produit :** outil web personnel de préparation et de montage automatique de clips courts  
**Référence :** `PROJECT_STATE.md` et `docs/ROADMAP.md`

## 1. Objectif

EDS Studio transforme une ou plusieurs vidéos sources, avec éventuellement une piste audio séparée, en un lot de clips courts prêts à être vérifiés puis exportés.

Le fonctionnement doit être mécanique, prévisible et contrôlable. L'utilisateur choisit les passages ou définit les règles de découpage. Le logiciel applique les paramètres de montage et produit les fichiers.

**Aucune IA ne détecte, ne classe ni ne sélectionne automatiquement les meilleurs moments.** Aucun agent conversationnel ou système d'analyse éditoriale n'est requis pour la V1.

L'application est destinée à un seul utilisateur, pour des sessions de production ponctuelles. La publication sur les plateformes reste manuelle et extérieure à EDS Studio.

## 2. Principes non négociables

- Un utilisateur propriétaire ; pas de multi-tenant ni de gestion d'équipe.
- Interface privée, utilisable sur iPhone Safari et ordinateur.
- Montage automatisé par paramètres explicites, presets et FFmpeg.
- Aucun original n'est écrasé.
- Aucun média n'est public par défaut.
- Pas de connexion aux comptes sociaux et pas de publication automatique.
- Pas de détection IA de moments ou de génération de contenu par IA.
- Pas de fausses expériences personnelles ou de témoignages présentés comme indépendants. Les templates sont des accroches éditoriales et promotionnelles dont le caractère affilié doit rester honnête.
- Les rendus et sources temporaires sont supprimables ; politique de rétention simple et visible.
- Ne pas ajouter de service cloud, base de données ou orchestration complexe sans nécessité démontrée par un prototype.

## 3. Parcours utilisateur principal

1. Ouvrir une nouvelle session de production.
2. Importer une vidéo, ou plusieurs vidéos si le lot le nécessite.
3. Importer éventuellement un fichier audio distinct.
4. Choisir les passages en mode manuel, par intervalles, ou avec une combinaison des deux.
5. Définir la durée de sortie entre 10 et 60 secondes.
6. Choisir les phrases et templates visuels à appliquer.
7. Choisir les options audio, le cadrage et les filtres.
8. Définir les variantes à produire, avec la possibilité de réutiliser un même passage.
9. Lancer la génération en lot.
10. Prévisualiser, corriger ou supprimer individuellement les résultats.
11. Télécharger les clips individuellement ou dans une archive ZIP.
12. Terminer la session et supprimer les médias temporaires si souhaité.

## 4. Import des médias

### Vidéo
- Formats à prendre en charge après tests : MP4, MOV et M4V.
- Afficher le nom, le type, la taille et la durée lorsque celle-ci peut être lue.
- Permettre de prévisualiser la vidéo.
- Valider les fichiers réels au-delà de leur seule extension.
- Gérer les erreurs d'import et éviter les doublons accidentels.

### Audio séparé
- Formats à tester : MP3, WAV, M4A et AAC.
- L'audio séparé est facultatif.
- Permettre de prévisualiser la piste et de sélectionner son point de départ.
- Ne pas boucler automatiquement une piste ou une vidéo sans option explicite.

### Stockage et durée de conservation
- Privilégier le traitement local lorsque les performances sur l'appareil le permettent.
- Si le rendu serveur est nécessaire, utiliser un stockage temporaire privé avec suppression/rétention documentée.
- R2 peut être conservé pour l'upload temporaire si le prototype prouve que c'est le meilleur compromis.
- D1 n'est pas obligatoire : les préférences et templates peuvent être conservés localement tant qu'aucune synchronisation multi-appareil n'est nécessaire.
- La création ou la conservation de ressources cloud payantes doit être justifiée par une mesure réelle.

## 5. Découpage vidéo — deux modes obligatoires

### Mode A : sélection manuelle
L'utilisateur définit pour chaque extrait :
- la source ;
- le point de début ;
- le point de fin ;
- éventuellement le point de départ de la piste audio séparée.

L'interface doit permettre une sélection précise via une timeline et/ou des champs temporels. La précision réellement atteignable doit être testée avec les codecs et keyframes des médias pris en charge.

### Mode B : découpage par intervalles
L'utilisateur configure explicitement :
- le point de départ du découpage ;
- la durée de chaque extrait ;
- l'intervalle ou le pas entre deux débuts d'extraits ;
- le nombre d'extraits à créer ;
- éventuellement la limite de fin.

Le moteur calcule les plages sans analyse sémantique ou détection IA.

### Mode C : combinaison
L'utilisateur peut ajouter à un même lot :
- des passages manuellement sélectionnés ;
- des passages créés par la règle d'intervalles ;
- des duplications volontaires de certains passages pour fabriquer des variantes.

### Contraintes
- Durée finale visée : 10 à 60 secondes par clip.
- Vérifier que les points de coupe restent dans la durée disponible.
- Refuser ou signaler les plages impossibles.
- Ne pas boucler la vidéo automatiquement pour atteindre la durée demandée.
- Afficher la liste des passages calculés avant le rendu.

## 6. Templates de phrases et habillage

L'utilisateur peut :
- créer, modifier, dupliquer, classer, archiver et supprimer ses phrases ;
- organiser les phrases en catégories ;
- choisir une phrase précise ou appliquer une sélection à un lot ;
- modifier le texte d'un clip après application ;
- enregistrer des styles d'habillage réutilisables.

Paramètres de texte :
- contenu et retours à la ligne ;
- position dans l'image ;
- taille, police disponible, graisse et couleur ;
- contour, ombre ou cartouche ;
- largeur maximale et alignement ;
- durée d'apparition et de disparition ;
- marges de sécurité pour l'interface verticale.

Les textes doivent être intégrés au fichier final. Leur modification après génération déclenche le rendu du clip concerné, sans reconstruire le reste du lot.

Les templates sont des outils de rédaction promotionnelle. Ils ne doivent pas inventer une expérience vécue, une réaction personnelle ou une découverte indépendante. Les comptes affiliés au label ne doivent pas se présenter comme des avis spontanés de tiers.

## 7. Montage et rendu

### Paramètres de sortie
- Format vertical 9:16.
- Cible de sortie : MP4, 1080 × 1920 lorsque la source et les ressources le permettent.
- Encodage cible : H.264 et AAC.
- Respecter la durée et les plages choisies.
- Préserver l'original.
- Aucun filigrane automatique.

### Audio
Trois comportements :
1. conserver l'audio original de la vidéo ;
2. remplacer l'audio original par la piste importée ;
3. mixer les deux avec réglages de volume.

La synchronisation et le niveau sonore doivent être contrôlés. Pas de bouclage automatique sans choix explicite.

### Filtres et cadrage
- Quelques presets simples et reproductibles.
- Recadrage vertical configurable : remplissage/cadrage, ajustement ou position manuelle lorsque disponible.
- Les paramètres sont visibles et modifiables avant rendu.
- Pas de montage complexe, d'effets génératifs ou d'amélioration IA.

## 8. Variantes et génération par lot

- Une session peut générer de 1 à 50 clips.
- Un passage peut être réutilisé plusieurs fois.
- Une variante peut associer un passage, une phrase, un style visuel, un filtre et des paramètres audio différents.
- Les micro-ajustements de début/fin sont des paramètres créatifs explicites ; ils ne constituent pas une fonction de dissimulation de duplication ni de contournement des règles d'une plateforme.
- L'utilisateur peut prévisualiser le récapitulatif du lot avant génération.
- Une erreur sur un clip ne doit pas obliger à refaire les rendus déjà réussis.
- Les fichiers ont des noms déterministes et compréhensibles.

## 9. Édition et export

### Prévisualisation
- Grille ou liste des clips du lot.
- Lecture individuelle.
- Affichage des paramètres appliqués.
- Modification du passage, du texte, du filtre ou de l'audio lorsque possible.
- Suppression ou nouveau rendu d'un seul clip.

### Export
- MP4 individuel.
- Export groupé ZIP.
- Nom de fichier lisible, sans caractères invalides.
- Archive contenant uniquement les clips sélectionnés et, si utile, un manifeste texte simple.
- Téléchargement vérifié sur Safari iOS et ordinateur.

La publication, la planification, la gestion des comptes sociaux et les statistiques restent hors de l'application.

## 10. Architecture technique — choix à prouver

L'architecture n'est pas figée avant le prototype de moteur.

Composants envisagés :
- React + TypeScript + Vite pour l'interface existante.
- Worker Cloudflare pour servir l'application et sécuriser les opérations qui nécessitent un backend.
- FFmpeg comme moteur de découpage et d'encodage.
- Traitement local/FFmpeg.wasm à évaluer face à un rendu serveur isolé.
- R2 uniquement si un transfert/stockage temporaire est nécessaire au mode de rendu retenu.
- Persistance locale pour les préférences et templates en première intention.
- Pas de D1, Workflows ou Containers métier par défaut : leur ajout doit être justifié par les tests de faisabilité, performances et coûts.

Le prototype doit comparer les contraintes iPhone Safari, la taille des fichiers, la mémoire, les délais de rendu, la fiabilité et le coût. Aucun choix d'infrastructure ne doit reposer uniquement sur une préférence théorique.

## 11. Hors périmètre V1

- Détection ou sélection IA des meilleurs passages.
- Analyse de musique, paroles, émotions ou viralité.
- Génération vidéo, voix ou images par IA.
- Comptes TikTok ou réseaux sociaux dans l'application.
- Publication automatique, calendrier ou automatisation navigateur.
- Gestion de campagnes marketing, artistes, morceaux ou statistiques de publication.
- Gestion multi-utilisateurs.
- Tableau de bord analytique.
- Collaboration et rôles.
- Infrastructure cloud dimensionnée pour un grand public.
- Montage professionnel complexe.

## 12. Critères d'acceptation V1

### Import
- Importer une vidéo et, en option, une piste audio distincte.
- Prévisualiser les médias.
- Reprendre ou signaler proprement un import interrompu.
- Parcours vérifié sur iPhone et ordinateur.

### Découpage
- Découpage manuel correct.
- Découpage par intervalles correct.
- Combinaison des deux dans un même lot.
- Durées de 10 à 60 secondes respectées.
- Les passages répétés produisent les variantes attendues.

### Montage
- Texte correctement intégré et lisible dans le cadre vertical.
- Filtres et cadrages appliqués.
- Audio conservé, remplacé ou mixé selon le choix.
- Durée, synchronisation et lecture vérifiées.

### Lot et export
- Générer 1, 5, 15 et 50 clips selon les capacités mesurées.
- Corriger un clip sans relancer les autres.
- Export MP4 individuel.
- Export ZIP vérifié sur iPhone et ordinateur.

### Sécurité et exploitation
- Application privée.
- Secrets uniquement côté serveur.
- Fichiers temporaires privés et supprimables.
- Aucun déploiement Production avant audit final et validation humaine.
- Coûts et rétention documentés avant activation d'un rendu serveur payant.

## 13. Règle de mise à jour documentaire

Chaque phase suit obligatoirement le cycle :

1. Lancement.
2. Vérification du résultat et des critères.
3. Corrections si nécessaire.
4. Validation documentée.
5. Déploiement Preview.

La phase suivante ne commence qu'après validation de la précédente. La mise en ligne Production intervient seulement après la Phase 7, l'audit final et l'accord explicite du propriétaire.
