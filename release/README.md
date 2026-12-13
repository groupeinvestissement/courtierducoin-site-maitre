# Vérification du site Courtier du Coin

`public-files.json` associe le site versionné à la version des fichiers publics distribués dans GitHub Releases. Chaque entrée indique le chemin relatif à la racine web, sa taille et son SHA-256. Les fichiers `git` sont vérifiés dans le checkout. Les fichiers `release` indiquent aussi leur archive `.tar` dans `bundle`. Les archives portent les chemins web relatifs qui figurent au manifeste. Une entrée comme `assets/video/accueil-fr/exemple.mp4` reste identique dans l’archive et dans le site.

Une modification volontaire du site met à jour les entrées correspondantes du manifeste. Une nouvelle version de médias reçoit son propre identifiant `asset_release` et conserve les sommes de contrôle de ses fichiers. Garder les archives déjà publiées intactes permet de reproduire une version passée.

## Vérifier une version

Depuis la racine du dépôt, exécuter `python3 -B release/verify_site.py --require-tracked`. Le contrôle compare les fichiers Git au manifeste et examine les deux accueils, les annuaires, les 38 fiches de secteur, les 189 lecteurs de campagne attendus, les 19 sources de données et les 88 guides. Une vidéo locale peut changer de nom ou d’emplacement quand son fichier figure au manifeste. Les pages dont la capsule demeure en préparation suivent la liste des lecteurs attendus.

Après avoir placé les archives d’une version dans un même répertoire, ajouter `--bundles /chemin/vers/les/archives` pour lire et vérifier chaque membre sans extraire les fichiers. Le contrôle GitHub habituel valide le manifeste et le checkout. La lecture complète des archives reste une étape distincte.

## Publication

Le contrôle GitHub **Verify Courtier du Coin** doit réussir avant la fusion vers `main`. Garder le déploiement Git automatique désactivé dans Hostinger et publier uniquement le lot vérifié, avec les archives associées. La vérification publique des pages et des flux médias se fait après publication depuis le domaine approuvé.
