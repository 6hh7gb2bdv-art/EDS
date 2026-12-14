# Prototypes FFmpeg — Phase 4

Deux prototypes indépendants sont conservés sous `prototypes/`. Décision utilisateur du 13 décembre 2026 : FFmpeg natif est retenu comme moteur de référence ; FFmpeg.wasm est conservé uniquement pour comparaison et ne rejoint pas le parcours principal.

## A. Navigateur — FFmpeg.wasm

Dossier : `prototypes/browser`.

- FFmpeg.wasm 0.12.15, core 0.12.10, util 0.12.2 (versions épinglées).
- Import vidéo MP4/MOV/M4V et piste audio séparée.
- Découpe 10–60 s, conversion H.264/AAC, recadrage 9:16 en 1080 × 1920 et texte incrusté.
- Prévisualisation, téléchargement MP4, chronométrage et volume d'entrée/sortie.
- Limite de sécurité du prototype : 150 Mo par fichier, pour éviter de saturer la mémoire d'un navigateur mobile.
- Cœur WebAssembly chargé à la demande ; moteur single-thread, donc pas de prérequis `SharedArrayBuffer`.

Lancement local :

```bash
cd prototypes/browser
npm install
npm run dev
```

Ouvrir l'URL locale fournie par Vite, charger le moteur puis choisir un clip de test. L'onglet doit rester ouvert jusqu'à la fin du rendu.

## B. Serveur — FFmpeg natif

Dossier : `prototypes/native`.

- Image Docker Node 22 + FFmpeg natif + polices DejaVu.
- API HTTP : `GET /health`, `POST /jobs/:id/video`, `POST /jobs/:id/audio`, `POST /jobs/:id/render`, `DELETE /jobs/:id`.
- Import streaming, limite de 250 Mo par source, plages de 10–60 s.
- H.264/AAC, recadrage 9:16, incrustation texte, conservation/remplacement/mixage audio.
- Mesures : temps de rendu, temps serveur, tailles entrée/sortie, codecs, durée générée et RSS du processus après rendu.
- Les fichiers de jobs vivent dans le répertoire temporaire du conteneur et doivent être supprimés via l'endpoint DELETE.

Test local natif sans Docker :

```bash
node prototypes/native/server.mjs
```

Dans un autre terminal :

```bash
chmod +x prototypes/native/benchmark.sh
./prototypes/native/benchmark.sh /chemin/vers/video.mp4
# Avec une piste audio séparée : ajouter /chemin/vers/audio.m4a
```

La commande attend une vidéo d'au moins 60 secondes et génère les sorties 10, 15, 30 et 60 secondes ainsi que des rapports ffprobe.

## Cloudflare Containers

Le Worker isolé est dans `prototypes/native/cloudflare`. Il utilise le Durable Object Container API (politique `default`), un profil `basic` (1 vCPU fractionnaire / 1 Gio RAM / 4 Go disque) et une seule instance. Il n'est pas connecté au Worker principal `eds`.

Déploiement non exécuté : il requiert Docker local, le compte Cloudflare Workers Paid et l'accord de consommation. Le profil `basic` est préparé pour le test, pas activé dans le compte. Le Worker de prototype ne doit pas être publié en accès public sans appliquer la politique Cloudflare Access.

## Mesure native locale — 12 décembre 2026

Machine de test : environnement Linux du banc, FFmpeg 7.1.5, Node 22.16.0. Source de test générée (pas un média utilisateur) : vidéo paysage H.264 1280 × 720, 30 i/s, audio AAC, 61 secondes, 57 459 225 octets. Encodage de sortie : H.264/AAC, 1080 × 1920.

| Durée du clip | Temps FFmpeg |  Taille de sortie |
| ------------: | -----------: | ----------------: |
|          10 s |     1 251 ms |  4 710 335 octets |
|          15 s |     1 708 ms |  7 028 556 octets |
|          30 s |     3 457 ms | 14 051 859 octets |
|          60 s |     7 041 ms | 28 109 323 octets |

Tests complémentaires sur une source de 12 secondes : conservation audio, remplacement par une piste audio séparée et mixage audio — tous ont généré un MP4 lisible de 10 secondes.

## Décision moteur et résultats validés / manquants

- Build et exécution FFmpeg.wasm single-thread validés dans Chromium headless sur une source synthétique H.264/AAC de 61 s : rendus de 10, 15, 30 et 60 s, aperçu lisible avec durée exacte, remplacement audio et mixage. Les temps sont consignés dans `docs/PHASE_4_REAL_MEDIA_RESULTS.md`.
- Le premier job Chromium a produit les six sorties, puis a échoué lors du nettoyage Playwright à cause d'un appel à `browser.process()` sur le mauvais objet. Le runner utilise maintenant `BrowserServer` ; le succès de cette correction reste à confirmer par la clôture du job CI.
- FFmpeg.wasm n'a pas encore été exécuté sur la vidéo réelle de 109,8 Mo fournie par l'utilisateur. Aucune mesure de mémoire maximale du moteur wasm n'est disponible.
- Le test Chromium headless ne valide pas Safari iPhone ni un navigateur desktop physique. FFmpeg.wasm n'étant pas retenu, ce test n'est plus un critère de sélection ; la recette Safari du parcours applicatif natif reste nécessaire.
- Compatibilité MOV/HEVC iPhone non testée.
- Le prototype natif a réussi les rendus 10/15/30/60 s sur le média réel ; les temps, tailles, RSS et vérifications de sortie sont consignés dans le rapport média réel.
- Le build Docker et les tests natifs ont réussi dans GitHub Actions. Aucun rendu n'a été exécuté sur Cloudflare Containers et aucun coût cloud n'a été engagé.
- **Décision utilisateur : FFmpeg natif sélectionné.** Le choix du moteur est clos ; le choix et la validation de son environnement d'exécution restent ouverts.
- Première intégration applicative écrite : client de rendu, génération individuelle, réglage audio/cadrage, téléchargement MP4, proxy Worker Access et service natif isolé. Détails et procédure locale : `docs/PHASE_4_NATIVE_INTEGRATION.md`.
- Le proxy distant reste désactivé tant que `FFMPEG_SERVICE_URL` n'est pas configurée. Le test Cloudflare Container n'a pas été exécuté ; aucun coût cloud supplémentaire n'a été engagé.

## Point licence

Le paquet `@ffmpeg/core` 0.12.10 du prototype navigateur déclare GPL-2.0-or-later ; ce moteur n'est pas sélectionné et n'est pas intégré. Le binaire FFmpeg natif et ses options de compilation/distribution nécessitent une revue de licence distincte avant distribution de l'application.
