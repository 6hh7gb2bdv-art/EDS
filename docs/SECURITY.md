# Sécurité — Phase 0

## Modèle retenu

V1 est une application privée à administrateur unique. Le choix de fondation est **Cloudflare Access** plutôt qu'une authentification applicative développée sur mesure.

Cloudflare Access doit protéger le domaine de preview et l'application de production avec une politique restrictive limitée à l'identité de l'owner. Les routes API sont protégées à deux niveaux :

1. politique Cloudflare Access au niveau de l'application ;
2. vérification côté Worker du JWT signé présent dans `Cf-Access-Jwt-Assertion`, avec contrôle de l'émetteur, de l'audience et de l'expiration.

La vérification côté Worker ne remplace pas la configuration de la politique Access. Une requête anonyme ou un JWT invalide doit recevoir HTTP 401.

## Configuration requise

Worker variables/secrets :

- `ACCESS_TEAM_DOMAIN` : domaine d'équipe Cloudflare Access, sans protocole ;
- `ACCESS_AUD` : audience de l'application Access.

Ces valeurs ne doivent pas être commitées. Les secrets doivent être configurés séparément pour preview et production.

## Règles

- Aucun secret dans Git, le bundle client ou les logs.
- R2 privé ; aucun accès public aux originaux.
- Les futures URLs signées doivent être limitées à un objet, une méthode, un type de contenu et une durée courte.
- Les endpoints futurs doivent valider taille, type réel, propriétaire et droits.
- Les erreurs ne doivent pas révéler de secret, de chemin interne ou de contenu sensible.
- Les actions sensibles devront être journalisées.
- Toute route API non publique doit échouer en mode fermé si la configuration Access est absente.

## Limites de ce socle

La route `/api/health` est volontairement publique et ne retourne aucune donnée sensible. Les autres routes API ne sont pas encore implémentées et sont refusées sans validation Access.

Les applications Cloudflare Access, politiques d'identité, variables et secrets ne peuvent pas être provisionnés par ce commit ; ils nécessitent l'accès au compte Cloudflare et une configuration propre à chaque environnement.
