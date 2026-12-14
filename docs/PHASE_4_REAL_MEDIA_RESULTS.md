# Phase 4 — résultats sur média réel

Date : 12 décembre 2026  
Branche : `refonte/eds-studio-v1-2026-12-12`  
Source : vidéo représentative fournie par l'utilisateur dans la conversation. Le fichier média n'est pas ajouté au dépôt.

## Source testée

- Conteneur : MP4
- Taille : 109 829 733 octets
- Durée : 183,4 s
- Vidéo : H.264 High, 910 × 512, 30 i/s, YUV420p
- Audio : AAC-LC, stéréo, 44,1 kHz
- Le fichier est inférieur à la limite prototype navigateur de 150 Mo, mais proche d'un cas lourd pour un appareil mobile.

## Rendu natif local

Moteur : FFmpeg 7.1.5. Paramètres alignés sur le prototype natif : H.264, preset `ultrafast`, CRF 28, YUV420p, AAC 128 kbit/s, 1080 × 1920, 30 i/s, texte de test `EDS STUDIO`, audio source conservé, cadrage horizontal `cropX=0,35`.

| Durée | Temps de rendu |        Taille MP4 | RSS max FFmpeg |
| ----: | -------------: | ----------------: | -------------: |
|  10 s |         2,13 s |  3 765 754 octets |    280 448 Kio |
|  15 s |         2,35 s |  5 128 170 octets |    280 856 Kio |
|  30 s |         5,29 s | 10 371 744 octets |    281 376 Kio |
|  60 s |         9,15 s | 21 855 763 octets |    281 956 Kio |

Les quatre sorties ont été contrôlées avec ffprobe :

- durée exacte attendue ;
- H.264, 1080 × 1920, 30 i/s ;
- piste audio AAC présente ;
- durée audio et vidéo de 60 s identique sur le rendu de 60 s.

Ces temps sont des mesures locales dans l'environnement de test, pas des garanties de performance sur un serveur Cloudflare ou sur tous les appareils.

## Contrôle visuel

Le texte de test est incrusté et lisible. Le recadrage 9:16 sans déformation fonctionne techniquement. Le point focal à 35 % conserve le visage dans le cadre sur l'image de contrôle.

**Défaut constaté :** le recadrage est centré automatiquement. Sur cette source paysage, le sujet se trouve décalé vers la gauche ; le cadrage central coupe une partie du visage. Le moteur ne doit donc pas imposer ce cadrage par défaut sans possibilité de correction.

Correction engagée dans les prototypes :

- ajout d'un curseur horizontal 0–100 % dans le prototype navigateur, avec centre à 50 % par défaut ;
- ajout du paramètre `cropX` (0–1) dans l'API native, avec validation de plage ;
- test FFmpeg local à 35 % : le visage est entièrement visible avec une marge latérale supérieure à celle du cadrage à 25 %.

À vérifier encore : le build CI des modifications, le comportement du curseur FFmpeg.wasm et la cohérence prévisualisation/rendu dans les navigateurs cibles. Le réglage devra ensuite être repris dans le parcours principal après sélection du moteur.

## FFmpeg.wasm — Chromium headless

Moteur : FFmpeg.wasm 0.12.15, core 0.12.10, single-thread. Environnement : Chromium 159.0.8154.6, Linux x64, GitHub Actions.

Cette exécution utilise une source **synthétique** H.264/AAC de 61 s, 1280 × 720, 30 i/s et 57 458 366 octets. Elle valide l'exécution du moteur dans Chromium, mais ne constitue pas un test sur la vidéo utilisateur.

| Durée |   Encodage |        Taille MP4 |
| ----: | ---------: | ----------------: |
|  10 s |  28 608 ms |  4 692 718 octets |
|  15 s |  42 411 ms |  7 002 512 octets |
|  30 s |  84 439 ms | 14 020 709 octets |
|  60 s | 168 646 ms | 28 058 815 octets |

Les quatre durées lues dans l'aperçu correspondent exactement aux durées demandées. Les sorties sont déclarées en H.264/AAC, 1080 × 1920, 30 i/s dans les journaux FFmpeg.

Tests audio sur des extraits de 10 s :

- Remplacement de l'audio : 28 252 ms, fichier de 4 697 342 octets.
- Mixage source + piste externe : 28 001 ms, fichier de 4 732 629 octets.

Le ratio de rendu mesuré est d'environ 0,36× la durée du clip : un rendu de 60 s prend environ 169 s. Les temps d'import rapportés sont d'environ 118 ms sur la source synthétique. La mémoire maximale n'est pas mesurée dans ce benchmark.

**Fin du job GitHub précédent :** les quatre rendus et les deux tests audio ont été réalisés et leurs six mesures enregistrées dans l'artefact JSON. Le job a ensuite échoué pendant le nettoyage avec `TypeError: browser.process is not a function` : la méthode était appelée sur l'objet `Browser` et non sur `BrowserServer`. Le runner a été corrigé pour utiliser `chromium.launchServer()`, se connecter via `chromium.connect()`, puis fermer le `BrowserServer` avec un délai maximal et un arrêt forcé de secours. La validation de cette correction est en cours dans GitHub Actions ; elle n'est pas considérée comme validée tant que le job n'a pas terminé avec succès.

**Média réel utilisateur :** FFmpeg.wasm n'a pas encore été exécuté sur le fichier de 109,8 Mo fourni dans la conversation. Le test Chromium précédent ne permet pas de valider Safari iPhone ni la consommation mémoire sur appareil.

## Limites restantes

- FFmpeg.wasm : exécution sur le média réel et mesures mémoire sur navigateur desktop à obtenir.
- Safari iPhone : essai réel requis ; non couvert par Chromium headless.
- Mémoire maximale : non mesurée sur le média réel.
- Remplacement et mixage audio : tests CI synthétiques verts, mais pas encore validés sur ce média réel.
- Annulation et erreurs en cours de traitement : à tester ; validation du nettoyage Playwright en cours dans le dernier run CI.
- Le RSS maximal du processus FFmpeg a été mesuré localement avec `/usr/bin/time` (environ 280–282 Mio sur ces quatre rendus). Cette mesure ne représente ni la mémoire totale d'un conteneur Cloudflare ni un coût cloud.

## Décision moteur — 13 décembre 2026

Le prototype FFmpeg natif a réussi les rendus réels de 10, 15, 30 et 60 secondes. Le cadrage horizontal a été ajusté à 35 % pour conserver le sujet.

**Décision utilisateur : FFmpeg natif est sélectionné comme moteur de référence V1.** FFmpeg.wasm est écarté du parcours principal ; les essais Safari iPhone liés au moteur wasm ne sont donc plus un critère de sélection. Les validations restantes portent sur l'intégration du moteur natif, son environnement serveur cible, le cadrage aperçu/rendu, les flux audio, l'annulation, le nettoyage, les coûts et les licences.

Aucun média utilisateur n'est stocké dans le dépôt. Aucun déploiement Production ni service Cloudflare payant supplémentaire n'a été activé.
