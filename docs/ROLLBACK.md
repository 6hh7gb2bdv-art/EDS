# Procédure de rollback — Phase 0

## Déploiement Worker

1. Identifier le dernier déploiement preview ou production connu comme sain.
2. Suspendre les modifications et noter le commit courant.
3. Depuis Cloudflare Dashboard, revenir au déploiement Worker précédent via l'historique des déploiements, ou redéployer le commit Git précédent après revue.
4. Vérifier la page statique et `GET /api/health`.
5. Vérifier qu'une route API privée retourne 401 sans identité Access et fonctionne uniquement après authentification.
6. Consigner le commit, le déploiement restauré, l'heure et le résultat.

## Configuration

- Ne jamais supprimer une base D1 ou un bucket R2 pour effectuer un rollback.
- Ne pas modifier les données de production pendant la phase 0.
- Restaurer les variables/secrets à partir du gestionnaire Cloudflare, jamais d'un fichier commité.
- Les migrations D1 futures devront avoir une stratégie de compatibilité/rollback documentée avant application.

## Limite actuelle

Aucun déploiement ni ressource Cloudflare n'est encore créé par le dépôt. Cette procédure doit être vérifiée sur l'environnement preview dès que l'accès Cloudflare et les identifiants de ressources seront fournis.
