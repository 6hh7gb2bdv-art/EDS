# Phase 4 — intégration du moteur FFmpeg natif

Date de cadrage : 14 décembre 2026  
Branche : `refonte/eds-studio-v1-2026-12-12`  
Décision moteur : FFmpeg natif, validé par l'utilisateur le 13 décembre 2026.

## Architecture livrée dans le code

```text
Interface React
  |
  | POST /api/render/jobs/:id/{video,audio,render}
  | DELETE /api/render/jobs/:id
  v
Worker EDS
  - vérifie le JWT Cloudflare Access
  - ne relaie que Content-Type et le JWT Access
  - proxy en flux vers FFMPEG_SERVICE_URL (HTTPS uniquement)
  |
  v
Worker de rendu isolé
  - vérifie à nouveau le JWT Access
  - relaie vers le Durable Object Container
  |
  v
Container Node 22 + FFmpeg natif
  - réception en flux
  - fichiers temporaires par job
  - rendu MP4 H.264/AAC
  - suppression demandée par le client et purge TTL
```

Le proxy du Worker EDS est désactivé par défaut : tant que la variable `FFMPEG_SERVICE_URL` n'est pas définie, l'API retourne `503 render_service_unavailable`. Aucun endpoint public de rendu n'est activé par défaut.

## Fonctions intégrées à l'interface

- Rendu individuel d'un extrait planifié.
- Vidéo source et audio séparé envoyés en flux.
- Conservation de l'audio source, remplacement ou mixage.
- Cadrage horizontal réglable de 0 à 100 %.
- Transmission du texte et du preset : Éditorial, Impact ou Minimal.
- Téléchargement du MP4 généré.
- Nettoyage du job temporaire après récupération du résultat.
- Limite actuelle : 250 Mo par source vidéo/audio et 10 à 60 secondes par extrait.
- Le rendu est individuel ; la génération en lot reste Phase 5.

Les rendus utilisent 1080 × 1920, H.264/AAC et 30 i/s. Les presets sont traduits en paramètres FFmpeg dédiés. Un extrait sans texte n'ajoute pas de texte par défaut.

## Développement local sans Cloudflare Containers

Prérequis : Node.js 22, Docker Desktop et un navigateur moderne.

1. Construire l'image native :

```bash
docker build -t eds-native-ffmpeg prototypes/native
```

2. Lancer le service en le publiant uniquement sur l'interface locale :

```bash
docker run --rm -p 127.0.0.1:8787:8787 eds-native-ffmpeg
```

3. Dans un second terminal, installer les dépendances si nécessaire puis lancer l'interface :

```bash
npm ci --legacy-peer-deps
npm run dev
```

4. Ouvrir `http://localhost:5173`, importer une source de moins de 250 Mo, préparer un extrait et lancer le rendu.

Vite relaie localement `/api/render/*` vers `127.0.0.1:8787`. Le serveur natif hors Docker écoute par défaut sur `127.0.0.1` ; le conteneur écoute sur son interface interne. Pour un essai Safari sur le même réseau local, ouvrir l'adresse LAN du serveur Vite : le proxy reste sur la machine hôte et le port FFmpeg n'est pas exposé au réseau.

Alternative sans Docker : installer FFmpeg et ffprobe localement, lancer `npm run dev:render` dans un terminal et `npm run dev` dans l'autre.

## Configuration distante — non activée

Pour un test Preview distant, il faudra :

1. déployer le Worker/Container de rendu isolé ;
2. vérifier que sa politique Access accepte uniquement le JWT attendu ;
3. définir `FFMPEG_SERVICE_URL` dans l'environnement Preview du Worker EDS ;
4. exécuter un rendu de contrôle et mesurer démarrage à froid, CPU, mémoire, disque et coût.

Le déploiement Cloudflare Container nécessite un compte Workers Paid. Cette intégration n'active pas le service et n'autorise aucune dépense. Aucune valeur `FFMPEG_SERVICE_URL` n'est définie dans le dépôt. Aucun rendu n'a été exécuté dans Cloudflare Container. Aucun déploiement Production n'a été demandé.

## Limites et critères encore ouverts

- Vérifier le formatage, lint, tests unitaires et build sur la branche.
- Exécuter le parcours local complet avec Docker et un média réel.
- Vérifier le MP4 : durée, codecs, résolution, FPS, lecture, texte, cadrage et audio.
- Tester le remplacement et le mixage audio sur un média réel.
- Tester MOV/HEVC iPhone et Safari iPhone.
- Tester erreurs d'upload, échec FFmpeg et suppression des jobs.
- La progression fine et l'annulation d'un rendu ne sont pas encore implémentées.
- La génération de plusieurs clips dans un même job n'est pas encore optimisée : le parcours actuel recrée un job et renvoie la source pour chaque extrait.
- Revue de licence FFmpeg native à documenter avant distribution.
- Validation du coût et de la capacité Cloudflare Container requise avant tout déploiement distant.

**État :** intégration applicative locale et proxy Worker écrits ; recette automatique et manuelle en cours ; service Cloudflare Container non déployé.
