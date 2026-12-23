# Courtier du Coin

Ce dépôt contient la version publique de référence de Courtier du Coin mise à jour le 23 décembre 2026 (UTC). Le manifeste `release/public-files.json` identifie chaque fichier, son empreinte SHA-256 et son emplacement. Les médias qui dépasseraient la taille utile du dépôt sont regroupés dans les versions GitHub `production-2026-12-13` (socle) , `production-2026-12-23` (delta Succession) et `production-2026-12-23-video-ux` (delta audio et lecteurs).

## Reconstituer le site public

Depuis le dépôt Git au tag `production-2026-12-23-video-ux`, télécharger les douze archives du socle et l’archive delta dans le même dossier, puis créer une arborescence de vérification. Ne pas utiliser le tag du 13 décembre pour restaurer les nouvelles pages.

```shell
gh release download production-2026-12-13 --pattern 'public-assets-*.tar' --dir archives-production
gh release download production-2026-12-23 --pattern 'public-assets-13.tar' --dir archives-production
gh release download production-2026-12-23-video-ux --pattern 'public-assets-14.tar' --dir archives-production
python3 tools/materialiser-production.py archives-production site-production-a-verifier
```

Choisir une destination qui n’existe pas encore. L’outil vérifie les empreintes de tous les fichiers et assemble uniquement les chemins du manifeste. Les configurations Bigin et SMTP, les documents privés de livraison et les sauvegardes du serveur se rétablissent depuis la sauvegarde privée Hostinger selon les droits du compte.

## Mettre la production à jour

- Garder le déploiement Git automatique désactivé dans Hostinger. La fonction de publication Git de hPanel peut remplacer les fichiers du dossier public par ceux de la branche et effacer les médias hébergés séparément.
- Faire passer le contrôle GitHub sur les changements du site et régénérer explicitement le manifeste pour chaque nouvelle version. Le contrôle vérifie les deux accueils, les lecteurs de campagne attendus, les formulaires, les guides et les dépendances recensées.
- Comparer l’arborescence reconstruite à Hostinger. Publier le lot approuvé par remplacement ciblé avec sauvegarde et contrôle des empreintes. Vérifier ensuite les pages, les médias et les formulaires en production.

`release/verification.json` résume les vérifications publiques effectuées avant cette publication GitHub. Les anciens générateurs et notes de déploiement restent disponibles comme références historiques.
