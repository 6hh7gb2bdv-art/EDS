# Phase 4 — Protocole de benchmark FFmpeg

## Objectif

Comparer un rendu local dans le navigateur (FFmpeg.wasm) à un rendu serveur isolé (Cloudflare Containers avec FFmpeg natif) avant de choisir l'architecture V1.

Aucun choix ne sera fait sur la seule base de benchmarks publiés. Les mesures doivent être réalisées sur des fichiers représentatifs et sur les appareils cibles.

## Garde-fous

- Les originaux ne sont jamais modifiés.
- Les médias de test restent privés et temporaires.
- Aucun Container, service payant supplémentaire, binding, migration ou ressource Cloudflare ne sera activé sans accord budgétaire explicite.
- Aucun déploiement Production.
- Ne pas faire transiter un fichier média complet dans un Worker classique pour le traiter.
- Version FFmpeg et paramètres d'encodage doivent être épinglés et consignés.

## Matrice de tests

| Source | Variantes à couvrir |
|---|---|
| Vidéo verticale | MP4 H.264, 1080 × 1920 |
| Vidéo paysage | MP4 H.264, 1920 × 1080 |
| Source iPhone | MOV/HEVC, si disponible |
| Audio | Audio original conservé |
| Audio séparé | Remplacement puis mixage avec niveaux contrôlés |
| Durées | 10, 15, 30 et 60 secondes |
| Habillage | Texte incrusté, retours à la ligne et zones sûres |
| Cadrage | Recadrage 9:16 sans déformation |
| Filtres | Un filtre simple, puis aucun filtre |

## Mesures obligatoires

Pour chaque moteur et fichier :
- temps d'initialisation et téléchargement du moteur ;
- durée totale du rendu et ratio temps de rendu / durée du clip ;
- mémoire maximale et stabilité ;
- taille du MP4 ;
- résolution, ratio, codec et fréquence d'images ;
- synchronisation audio/vidéo et niveaux audio ;
- lisibilité et position du texte ;
- comportement en cas d'annulation, d'erreur et de fermeture de page ;
- coût marginal estimé par clip et par lot.

Sur FFmpeg.wasm, mesurer séparément iPhone Safari et ordinateur. Le mode multithread ne sera testé que si l'isolation cross-origin et les contraintes de compatibilité sont correctement configurées.

Sur Cloudflare Containers, commencer par le plus petit type d'instance capable de terminer le rendu ; mesurer CPU actif, mémoire provisionnée, disque temporaire, démarrage à froid, transfert vers R2 et coût estimé. Ne pas lancer de benchmark facturable avant accord.

## Critères de décision

Le moteur retenu doit :
1. fonctionner sur iPhone Safari et desktop, directement ou via une architecture de repli explicite ;
2. traiter les sources vidéo et audio demandées sans altérer l'original ;
3. produire un MP4 lisible, synchronisé et conforme au cadrage ;
4. permettre l'annulation et le nettoyage des fichiers temporaires ;
5. présenter un coût mesuré et acceptable pour l'usage personnel ;
6. permettre ensuite une génération en lot sans dépasser les limites mémoire et de stockage.

## État initial

- CI et build du commit de base `84e71d97adf65ba58879862fc64db86bb9755b37` : verts.
- Preview Cloudflare de ce commit : build réussi.
- Prototype FFmpeg : non implémenté.
- Mesures sur médias représentatifs : non effectuées.
- Architecture : non choisie.
