# EDS Clip Factory — PROJECT_STATE

**Version:** 1.0 — cadrage initial verrouillé  
**Statut :** spécifications validées pour démarrer l'implémentation, aucune fonctionnalité n'est réputée développée ou testée.  
**Propriétaire :** Enfant du Sud  
**Cible :** application web privée, responsive et utilisable depuis Safari sur iPhone.

## 1. Vision du produit

EDS Clip Factory est une plateforme web privée qui transforme les clips musicaux et les combinaisons vidéo + audio du label Enfant du Sud en lots de vidéos courtes prêtes à publier sur les comptes éditoriaux du label.

Le produit vise des formats simples de découverte musicale : accroche textuelle lisible, extrait vidéo en plein écran, audio choisi, identification éventuelle de l'artiste et du morceau. Il ne vise pas le montage vidéo professionnel, la génération vidéo par IA, ni la création de faux témoignages de fans.

L'utilisateur importe les médias depuis un navigateur, choisit les instructions textuelles à appliquer, génère un lot, valide le lot en une fois, peut modifier un élément individuellement, puis récupère les exports et les informations de publication.

## 2. Décisions verrouillées

| Sujet | Décision |
|---|---|
| Nom | EDS Clip Factory |
| Projet | Dépôt et application indépendants des autres projets |
| Accès | Application web privée, navigateur iPhone et ordinateur |
| Hébergement | Cloudflare, architecture cloud-first |
| Frontend | React + TypeScript + Vite, responsive, PWA installable en option |
| API | Cloudflare Workers (TypeScript) |
| Base de données | Cloudflare D1 (métadonnées uniquement) |
| Stockage médias | Cloudflare R2, bucket privé |
| Rendu vidéo | Cloudflare Containers exécutant FFmpeg |
| Orchestration | Cloudflare Workflows, avec tâches idempotentes et reprise sur erreur |
| Campagne | Jusqu'à 50 vidéos candidates par campagne |
| Validation | Validation batch du lot, avec retrait/refus individuel possible avant validation finale |
| Montage | Simple : extrait, cadrage, accroche, identification facultative, audio |
| Modes d'entrée | A. Clip seul ; B. vidéo + fichier audio séparé |
| Bibliothèque de textes | Accroches saisies par l'utilisateur, sauvegardées et réutilisables |
| Textes aléatoires | Tirage parmi les accroches actives et autorisées par l'utilisateur pour le lot |
| Édition | Texte modifiable par vidéo, puis nouveau rendu de cette seule vidéo |
| Comptes | 5 au lancement : 1 compte principal de label + 4 comptes éditoriaux affiliés |
| Cadence cible | 2 publications par jour et par compte ; le logiciel prépare, l'humain publie |
| Distribution V1 | Export et publication manuelle via les outils natifs TikTok ; aucune automatisation navigateur |
| Réutilisation inter-comptes | Autorisée dans le planning éditorial ; intervalle minimum demandé de 7 jours pour le même contenu/sa famille de variantes |
| Coût | Minimiser ; ne pas promettre 0 € : le rendu cloud exige Workers Paid et peut dépasser les quotas inclus |

## 3. Expérience centrale attendue

### Mode A — Clip seul

1. Importer un clip complet (exemple : 3 minutes).
2. Créer un projet lié à un artiste, un morceau et une campagne.
3. Choisir une durée cible, une quantité (par défaut 5, modifiable) et des passages.
4. Sélectionner une accroche enregistrée, saisir une accroche ou demander un tirage dans une sélection de textes mémorisés.
5. Générer les vidéos verticales.
6. Prévisualiser et valider/refuser le lot.
7. Ouvrir une vidéo pour modifier son texte et relancer uniquement son rendu.

La V1 ne prétend pas identifier automatiquement les meilleurs moments musicaux. Elle propose des segments selon des règles simples (positions saisies, plages définies, propositions réparties sur la durée), avec possibilité de correction manuelle.

### Mode B — Vidéo + audio séparés

1. Importer une vidéo et un fichier audio.
2. Choisir les plages de l'audio et les segments vidéo (ou demander des propositions simples).
3. Définir si l'audio original de la vidéo est coupé ou conservé à un niveau réglable.
4. Choisir la bibliothèque d'accroches à utiliser.
5. Générer plusieurs clips synchronisant les images et le fichier audio.
6. Prévisualiser, valider le lot et modifier chaque texte individuellement.

Le moteur doit garder la synchronisation, respecter les plages sélectionnées et éviter de tronquer l'audio ou la vidéo de façon imprévisible.

## 4. Modèle éditorial et comptes

Comptes initiaux proposés :

1. **Enfant du Sud** — compte officiel du label, nouveautés et artistes.
2. **EDS Découvertes** — présentation d'artistes et nouveaux talents.
3. **EDS 84/13** — scène locale et régionale.
4. **EDS Sélections** — extraits, passages et sélections musicales.
5. **EDS Radar** — nouveautés, sorties et extraits d'exclusivités autorisées.

Les comptes secondaires doivent afficher clairement leur affiliation au label. Les textes à la première personne ne doivent pas inventer une découverte, une expérience ou une réaction personnelle. Le ton peut rester spontané, mais les affirmations doivent être vraies et validées.

## 5. Règle de réutilisation et d'espacement

Le système doit permettre de réutiliser un même contenu éditorial sur plusieurs comptes contrôlés par le label. Chaque rendu appartient à une **famille créative** qui relie ses variantes à un même extrait/source.

- Règle par défaut : au moins 7 jours entre deux publications de la même famille créative sur des comptes différents.
- Le planning doit afficher les conflits et proposer la prochaine date disponible.
- L'administrateur peut modifier la règle pour une campagne, avec avertissement explicite.
- Un décalage de quelques secondes n'est pas considéré comme une transformation éditoriale suffisante à lui seul. Le système ne doit pas générer des micro-décalages dans le but de contourner la détection de contenus répétitifs.
- L'intervalle de sept jours est une règle de planification choisie par le label ; ce n'est pas une garantie d'amélioration de portée ni une validation par TikTok.

## 6. Architecture cible

```text
Navigateur iPhone / ordinateur
        |
        v
Cloudflare Workers (frontend + API privée)
        |                |                 |
        v                v                 v
       D1               R2              Workflows
  métadonnées       médias privés        orchestration
                                          |
                                          v
                                   Cloudflare Container
                                      FFmpeg
                                          |
                                          v
                                   R2 : vidéos rendues
```

### Répartition des responsabilités

- **Workers Static Assets + React/Vite :** interface web, routes API, authentification/autorisation et génération d'URL temporaires.
- **D1 :** artistes, morceaux, comptes, textes, campagnes, jobs, vidéos, affectations de publication et métriques. Ne jamais y stocker des fichiers vidéo/audio.
- **R2 :** fichiers originaux, fichiers audio, aperçus éventuels et rendus. Le bucket doit rester privé.
- **Presigned URLs :** upload direct navigateur → R2 pour ne pas faire transiter les gros fichiers dans le corps d'une requête Worker. Prévoir CORS limité au domaine de l'application, expiration courte, type MIME contrôlé et clé d'objet générée côté serveur.
- **Workflows :** orchestration durable des campagnes et lots, progression, reprises et traitement par sous-lots.
- **Containers :** image Linux contenant une version épinglée de FFmpeg ; récupère les sources depuis R2, effectue les rendus et dépose les résultats dans R2.

Ne pas utiliser les Workers comme moteur FFmpeg : les Workers ont des limites CPU/mémoire et les requêtes de rendu ne doivent pas bloquer l'interface. Les Containers sont disponibles sur Workers Paid. La taille initiale de conteneur doit être testée ; point de départ recommandé pour le prototype : `standard-1` (0,5 vCPU, 4 GiB RAM, 8 GB disque), à réduire/augmenter après benchmark.

## 7. Contraintes budgétaires et capacité

Le projet doit être développé avec une limite de dépenses configurée avant les tests de rendu.

Références de prix consultées le 6 décembre 2026 :

- Cloudflare Workers Paid : plan à partir de 5 USD/mois ; nécessaire pour Cloudflare Containers.
- Containers : 375 vCPU-minutes, 25 GiB-heures mémoire et 200 GB-heures disque inclus par mois dans le plan Workers Paid ; dépassements facturés à l'usage.
- Workflows : disponibles sur Free et Paid, mais les étapes et le stockage persistant sont facturés depuis le 10 août 2026 ; le plan Paid inclut 500 000 étapes/mois et 1 GB-mois de stockage Workflow, puis des frais peuvent s'appliquer.
- R2 Standard : 10 GB-mois de stockage, 1 million d'opérations Class A et 10 millions Class B inclus par mois ; au-delà, stockage Standard annoncé à 0,015 USD/GB-mois. Pas de frais d'egress R2.
- D1 Free : limite indiquée à 500 MB par base ; le volume de métadonnées du projet devrait rester faible, mais le quota doit être surveillé.

Le stockage gratuit peut être dépassé rapidement si les originaux et rendus sont conservés sans politique de rétention. Les coûts doivent être mesurés avec un vrai lot de référence. Le plan Workers Paid ne rend pas les rendus illimités ni gratuits : le temps CPU, la mémoire réservée, le disque et les étapes Workflows sont à surveiller. Aucun tarif ne doit être hardcodé dans l'application : afficher les consommations estimées/mesurées à partir de paramètres configurables. Configurer un spending limit avant d'activer les rendus.

## 8. Périmètre V1

Inclus :

- Authentification privée d'un administrateur (prévoir extension multi-utilisateur, mais ne pas la construire sans besoin confirmé).
- Interface responsive et utilisable sur Safari iOS.
- Import et reprise d'upload autant que possible.
- Bibliothèque d'artistes, morceaux, clips, audios et médias.
- Bibliothèque d'accroches mémorisées, catégories et activation/désactivation.
- Mode Clip seul.
- Mode Vidéo + audio.
- Segments manuels et propositions simples de segments.
- Templates simples d'habillage texte.
- Génération jusqu'à 50 éléments candidats par campagne.
- File de rendu, progression et reprise sur erreur.
- Validation batch, retrait individuel et correction texte par vidéo.
- Règles d'affectation aux 5 comptes et espacement de 7 jours par famille créative.
- Export MP4, légende, hashtags et manifeste de publication.
- Historique des exports/publications saisi manuellement.
- Sauvegarde des métadonnées et journal d'événements.

## 9. Hors périmètre V1

- Publication automatique sur TikTok ou automatisation de navigateur/mobile.
- Connexion et stockage des mots de passe TikTok.
- Réseau de faux comptes de fans ou simulation de réactions indépendantes.
- Génération vidéo IA, avatars, voix synthétiques ou montage complexe.
- Détection IA du meilleur passage musical ; la V1 reste assistée et déterministe.
- Analytics automatiques avancés non disponibles via les sources officielles autorisées.
- Application native iOS/Android.
- Collaboration multi-utilisateur avancée.
- Monétisation ou gestion de distribution musicale.

## 10. Principes non négociables

1. Les originaux ne sont jamais écrasés ni modifiés.
2. Aucun fichier ne devient public par défaut.
3. Toutes les clés et secrets restent côté serveur ou dans les secrets Cloudflare ; jamais dans le frontend ou Git.
4. Toute génération doit être idempotente et traçable.
5. Les erreurs de rendu doivent être visibles et relançables.
6. La suppression d'un original doit avertir des projets/rendus dépendants.
7. Les vidéos doivent être contrôlées avant export final.
8. Les droits d'utilisation et dates de sortie des morceaux inédits doivent être enregistrés.
9. Le système ne doit pas inventer de témoignage, de lieu, de statut de sortie ou d'affirmation sur l'artiste.
10. La V1 doit rester simple : texte + extrait + audio, pas de fonctionnalités décoratives.

## 11. État de développement

| Domaine | État |
|---|---|
| Cadrage produit | Défini dans ce document |
| Spécifications fonctionnelles | À implémenter selon `SPECIFICATIONS.md` |
| Architecture cloud | Cible définie, à valider par prototype et coûts réels |
| Dépôt GitHub | À créer |
| Authentification | À développer |
| Stockage R2 | À configurer |
| Base D1 | À créer et migrer |
| Pipeline FFmpeg | À prototyper et benchmarker |
| Interface web | À développer |
| Tests et CI | À mettre en place |
| Publication TikTok | Manuelle en V1 |

**Important pour Codex :** ce document décrit l'état visé et les décisions. Il ne constitue pas une preuve que les éléments listés sont déjà implémentés. Mettre à jour ce fichier à la fin de chaque phase, sans marquer comme terminé un élément non testé.

## 12. Références techniques officielles

- Cloudflare Workers limits : https://developers.cloudflare.com/workers/platform/limits/
- Cloudflare Containers overview : https://developers.cloudflare.com/containers/
- Cloudflare Containers pricing : https://developers.cloudflare.com/containers/platform/pricing/
- Cloudflare Containers limits : https://developers.cloudflare.com/containers/platform/limits/
- Cloudflare R2 pricing : https://developers.cloudflare.com/r2/pricing/
- R2 presigned URLs : https://developers.cloudflare.com/r2/api/s3/presigned-urls/
- R2 browser CORS : https://developers.cloudflare.com/r2/buckets/cors/
- Cloudflare Workflows pricing : https://developers.cloudflare.com/workflows/reference/pricing/
- Cloudflare Workflows limits : https://developers.cloudflare.com/workflows/reference/limits/
- Cloudflare D1 limits : https://developers.cloudflare.com/d1/platform/limits/
- Workers Static Assets : https://developers.cloudflare.com/workers/static-assets/
- Workers Workflows / background work guidance : https://developers.cloudflare.com/workers/best-practices/


## 13. État opérationnel — 2026-12-11

Cette section complète les décisions initiales sans déclarer terminée une phase dont les preuves manuelles et Cloudflare ne sont pas encore disponibles.

### Phase 1 — prototype privé D1/R2

- Branche de travail : `phase-1/r2-private-upload-2026-12-11`.
- Base Preview déclarée : `eds-clip-factory-db-preview`, ID `7f15b46e-e9c1-4ad7-8c8d-9f30eee92953`.
- Bucket Preview déclaré : `eds-clip-factory-media-preview`.
- Les bindings D1 (`DB`) et R2 (`MEDIA`) sont déclarés dans `wrangler.jsonc` sous `previews`. La configuration de migration D1 dédiée pointe vers la même base.
- Le Worker implémente la réservation d'upload, la génération d'URL S3 présignées de 15 minutes, le multipart en parties de 8 MiB, la confirmation ETag, la complétion idempotente et l'annulation.
- L'interface permet la sélection d'un média, l'envoi direct navigateur → R2, la progression et la reprise au retour dans Safari en resélectionnant le même fichier.
- D1 conserve les métadonnées, les sessions et les ETags ; le binaire ne transite pas par l'API Worker.
- Une route privée `GET /api/media/health` vérifie la présence des tables de migration et la connectivité des bindings D1/R2 ainsi que la configuration du signataire.
- La CI GitHub sur le commit `060876f3cc0aaa052f4cbfd0c77ff1ea85408a71` (run #147) a réussi : format, lint, 17 tests unitaires et build TypeScript/Vite. La route `GET /api/media/health` est également couverte par un test Worker simulant les bindings ; cela ne remplace pas un test réel dans Cloudflare.

### Éléments non validés

- La migration `0001_media_storage.sql` n'a pas été appliquée sur la base distante : les secrets GitHub Actions `CLOUDFLARE_API_TOKEN` et `CLOUDFLARE_ACCOUNT_ID` étaient absents lors de l'exécution du workflow.
- Les variables/secrets Worker Preview `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID` et `R2_SECRET_ACCESS_KEY` ne sont pas confirmés.
- La règle CORS R2 n'est pas configurée/contrôlée dans le compte.
- Le déploiement Preview de la dernière version n'est pas attesté par une preuve Cloudflare exploitable dans ce contrôle.
- Aucun test réel de transfert ou de reprise n'a été exécuté depuis Safari iPhone ; aucun fichier réel n'a été importé.
- Le bucket doit rester privé. Aucune configuration Production n'a été modifiée.

La Phase 0 reste ouverte selon le rapport d'audit. La Phase 1 est en cours et ne peut pas être déclarée terminée avant migration distante, vérification Worker → D1/R2, configuration CORS/secrets, déploiement Preview et essais Safari/desktop consignés.
