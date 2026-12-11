# Publication des statistiques T3 2026

Date : 11 décembre 2026  
Commit : `4ccbbc5`  
Lot Hostinger : `stats-t3-20261211`  
État : **PUBLIÉ ET VÉRIFIÉ**

## Portée

- 240 fichiers publics ciblés : 214 pages HTML, 23 fichiers JSON et 3 scripts d’affichage des statistiques.
- 19 secteurs actifs, leurs pages FR/EN et les alias publics consommateurs des mêmes données.
- Aucun fichier de formulaire, API, vidéo, média hero, accès, `.htaccess`, redirection ou sitemap modifié.

## Procédure et récupération

- Inspection SSH des 240 fichiers avant écriture : aucune absence et aucune collision.
- Empreinte du lot : `f35c4a71b5d3b7e356e63fc863e9262afbc87a170c638c1b725b677862757f1d`.
- Publication atomique sous verrou exclusif avec copie privée de chaque version antérieure hors `public_html`.
- Sauvegarde privée Hostinger : `~/.codex-audit-backups/bilingual-release-stats-t3-20261211/`.
- Relecture après publication : 240/240 empreintes identiques au candidat, 0 divergence.

## Contrôles publics

- Rosemont Maison : HTTP 200, T3 affiché; le JSON public donne condo 125 / 563 200 $ / 40 jours et plex 65 / 950 000 $ / 39 jours. Maison : 19 ventes; prix et délai trimestriels restent `null` et l’interface indique que la donnée T3 n’est pas publiée.
- Laval Options FR et entrée EN : HTTP 200 et T3, sans T2 résiduel. JSON public : maison 547 / 630 000 $ / 36 jours; condo 236 / 439 999 $ / 57 jours; plex 65 / 890 000 $ / 58 jours.
- Ouest-de-l’Île, secteur composé : HTTP 200 en FR/EN, T3 affiché, JSON lié au périmètre Nord/Sud distinct.
- Captures publiques à 1440 × 900 et 390 × 844 : rendu lisible; vidéos hero toujours présentes; formulaires et CTA toujours présents dans le HTML publié.

## Preuves

- `docs/rapport-statistiques-t3-2026.md` : couverture, sources et lacunes.
- `qa/t3-market-audit-report.json` : audit statique global.
- `qa/t3-market-coverage.json` : couverture par secteur/type.
- `qa/t3-production/` : captures après publication.
- Preuves opérateur privées : `stats-t3-production-before.json`, `release-inspect/prepare/publish-stats-t3-20261211.json`, `stats-t3-production-after.json`.

## Limites connues

- La page d’entrée anglaise Rosemont `/en/secteurs/rosemont-la-petite-patrie/` n’existait pas dans le dernier `main`; les cinq sous-pages anglaises existantes ont été conservées et reliées aux données T3.
- Les métriques masquées par Centris pour volume insuffisant ne sont pas extrapolées : l’interface indique « Donnée T3 non publiée » / « Q3 data not published ».
- La vue mobile a été simulée avec Chrome à 390 × 844; aucun téléphone physique n’a été utilisé.
- Le validateur bilingue historique exige encore des schémas `VideoObject` sur des pages sans vidéo réelle; cette exigence obsolète n’a pas été satisfaite artificiellement.
