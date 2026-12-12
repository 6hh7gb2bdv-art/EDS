# Prototypes FFmpeg — Phase 4

Deux prototypes indépendants sont conservés sous `prototypes/`. Ils ne modifient pas le moteur applicatif existant.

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

## Résultats encore manquants

- Le build et le rendu effectif du navigateur FFmpeg.wasm doivent être validés en CI puis dans un navigateur iPhone et un navigateur desktop.
- Pas de benchmark sur une vraie vidéo iPhone MOV/HEVC fournie par l'utilisateur dans cette session.
- Aucun test de construction Docker exécuté ici (Docker indisponible dans l'environnement de travail).
- Aucun test de rendu sur Cloudflare Containers et aucun coût cloud engagé.
- Le choix final d'architecture est donc volontairement différé.

## Point licence

Le paquet `@ffmpeg/core` 0.12.10 déclare GPL-2.0-or-later. Avant toute intégration/distribution de ce binaire dans l'application, faire valider les conséquences de licence et les obligations de fourniture du code source. Le prototype est isolé en attendant cette décision.
