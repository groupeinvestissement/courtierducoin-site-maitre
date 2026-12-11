# Couverture des statistiques immobilières — T3 2026

Sources primaires : pages Centris officielles, consultées le 11 décembre 2026. Les variations sont comparées au même trimestre de 2025.

## Résumé des corrections

- Les valeurs T2 ont été remplacées par les valeurs réellement publiées pour le 3e trimestre 2026 (juillet à septembre), et non simplement réétiquetées.
- Les 19 secteurs actifs, leurs pages d’entrée et leurs sous-pages FR/EN ont été audités; les alias publics Verdun, Île-des-Sœurs et Ouest-de-l’Île Nord/Sud ont aussi été synchronisés parce qu’ils consomment les mêmes JSON.
- Rosemont–La Petite-Patrie contenait des chiffres T2 déjà présentés comme T3 (374 ventes résidentielles, 229 condos, 114 plex, 31 maisons). Ils ont été remplacés par les chiffres T3 Centris : 209 ventes résidentielles, 125 condos, 65 plex et 19 maisons.
- Le prix médian et le délai unifamilial T3 de Rosemont ne sont pas publiés par Centris; le site affiche désormais « Donnée T3 non publiée » et garde le cumul 4 trimestres clairement séparé.
- Les pages Laval et Vaudreuil qui avaient des champs statistiques sans lien `data-market-data` ont été reconnectées à leur JSON T3.
- Les secteurs composés restent scindés selon les géographies publiées. Aucune médiane ou moyenne combinée n’a été inventée.

## Sources et traçabilité

- [Centris — Rosemont/La Petite-Patrie](https://www.centris.ca/fr/outils/statistiques-immobilieres/montreal-ile/montreal-rosemont-la-petite-patrie)
- [Centris — Laval](https://www.centris.ca/fr/outils/statistiques-immobilieres/laval)
- [Centris — Vaudreuil-Soulanges](https://www.centris.ca/fr/outils/statistiques-immobilieres/vaudreuil-soulanges)
- [APCIQ — Baromètre résidentiel T3 2026](https://apciq.ca/barometre-residentiel/)
- Le manifeste `sources/centris-t3-2026-manifest.json` relie chaque copie source locale à son URL officielle.
- Le fichier `sources/centris-t3-2026.json` contient l’extraction structurée de 27 profils Centris.

## Vérifications

- Audit T3 : 23 fichiers de marché, 293 pages HTML inspectées, 274 pages reliées à un fichier de données et 197 pages contenant des champs statistiques; 0 erreur et 0 avertissement.
- Liens : 114 pages principales, 711 cibles locales, 0 lien manquant, 0 fragment invalide.
- Rendu navigateur local : Rosemont, Laval Options et Ouest-de-l’Île sur ordinateur; Rosemont Maison et Laval Options anglais sur mobile. Toutes les valeurs attendues ont été rendues, aucun tiret dynamique n’est resté et aucun débordement horizontal n’a été mesuré.
- Les validateurs Laval, Vaudreuil Master et Vaudreuil Parity passent après mise à jour de leurs assertions T3.
- Le validateur bilingue historique demande encore des schémas `VideoObject` pour des vidéos non publiées; ce contrôle est obsolète et n’a pas été utilisé pour réintroduire de faux objets vidéo.

| Secteur / portée officielle | Ventes résidentielles | Maison (ventes / prix / délai) | Condo (ventes / prix / délai) | Plex (ventes / prix / délai) |
|---|---:|---|---|---|
| Ahuntsic-Cartierville | 185 | 44 / 917 500 $ / 31 j | 70 / 420 000 $ / 52 j | 71 / 935 000 $ / 42 j |
| Anjou | 59 | 15 / non publié / non publié | 25 / non publié / non publié | 19 / non publié / non publié |
| Saint-Léonard | 59 | 18 / non publié / non publié | 15 / non publié / non publié | 26 / non publié / non publié |
| CDN/NDG — contexte | 181 | 42 / 1 289 500 $ / 50 j | 99 / 562 000 $ / 71 j | 40 / 944 500 $ / 60 j |
| Côte-Saint-Luc | 53 | 25 / non publié / non publié | 28 / non publié / non publié | 0 / non publié / non publié |
| ile-des-soeurs | 166 | 22 / non publié / non publié | 123 / 617 000 $ / 61 j | 21 / non publié / non publié |
| Lachine | 80 | 19 / non publié / non publié | 39 / 375 000 $ / 65 j | 22 / non publié / non publié |
| LaSalle | 127 | 22 / non publié / non publié | 60 / 449 500 $ / 93 j | 45 / 880 000 $ / 35 j |
| Laval | 848 | 547 / 630 000 $ / 36 j | 236 / 439 999 $ / 57 j | 65 / 890 000 $ / 58 j |
| Le Plateau-Mont-Royal | 197 | 16 / non publié / non publié | 150 / 575 000 $ / 48 j | 31 / 1 200 000 $ / 76 j |
| Le Sud-Ouest | 268 | 15 / non publié / non publié | 206 / 512 500 $ / 69 j | 47 / 860 000 $ / 49 j |
| Longueuil | 283 | 116 / 625 000 $ / 35 j | 116 / 398 500 $ / 47 j | 51 / 840 000 $ / 58 j |
| Mercier–Hochelaga-Maisonneuve | 205 | 25 / non publié / non publié | 103 / 415 000 $ / 43 j | 77 / 800 000 $ / 65 j |
| NDG–Montréal-Ouest | 181 | 42 / 1 289 500 $ / 50 j | 99 / 562 000 $ / 71 j | 40 / 944 500 $ / 60 j |
| Ouest-de-l’Île — Nord (Pierrefonds-Roxboro) | 127 | 95 / 635 000 $ / 33 j | 28 / non publié / non publié | 4 / non publié / non publié |
| Ouest-de-l’Île — Sud (Pointe-Claire) | 95 | 64 / 759 500 $ / 29 j | 31 / 582 500 $ / 78 j | 0 / non publié / non publié |
| Ouest-de-l’Île — Nord | 127 | 95 / 635 000 $ / 33 j | 28 / non publié / non publié | 4 / non publié / non publié |
| Ouest-de-l’Île — Sud | 95 | 64 / 759 500 $ / 29 j | 31 / 582 500 $ / 78 j | 0 / non publié / non publié |
| Outremont / Westmount / VMR | 36 | 9 / non publié / non publié | 23 / non publié / non publié | 4 / non publié / non publié |
| Repentigny | 174 | 122 / 598 000 $ / 34 j | 49 / 320 000 $ / 59 j | 3 / non publié / non publié |
| Rosemont–La Petite-Patrie | 209 | 19 / non publié / non publié | 125 / 563 200 $ / 40 j | 65 / 950 000 $ / 39 j |
| Saint-Laurent | 177 | 61 / 880 000 $ / 40 j | 100 / 463 500 $ / 75 j | 16 / non publié / non publié |
| vaudreuil-soulanges | 485 | 368 / 629 600 $ / 44 j | 99 / 390 000 $ / 62 j | 16 / non publié / non publié |
| Verdun / L’Île-des-Sœurs | 166 | 22 / non publié / non publié | 123 / 617 000 $ / 61 j | 21 / non publié / non publié |
| Verdun | 166 | 22 / non publié / non publié | 123 / 617 000 $ / 61 j | 21 / non publié / non publié |
| Ville-Marie | 311 | 10 / non publié / non publié | 289 / 442 500 $ / 92 j | 12 / non publié / non publié |
| Villeray / Saint-Michel / Parc-Extension | 126 | 20 / non publié / non publié | 47 / 586 500 $ / 51 j | 59 / 880 000 $ / 43 j |

## Lacunes publiées

74 métriques trimestrielles de prix médian ou délai sont masquées par Centris pour volume insuffisant. Le site affiche « Donnée T3 non publiée » et ne recycle aucune valeur T2.

- Anjou — Maison — prix médian : Donnée T3 non publiée.
- Anjou — Maison — délai moyen : Donnée T3 non publiée.
- Anjou — Condo — prix médian : Donnée T3 non publiée.
- Anjou — Condo — délai moyen : Donnée T3 non publiée.
- Anjou — Plex — prix médian : Donnée T3 non publiée.
- Anjou — Plex — délai moyen : Donnée T3 non publiée.
- Saint-Léonard — Maison — prix médian : Donnée T3 non publiée.
- Saint-Léonard — Maison — délai moyen : Donnée T3 non publiée.
- Saint-Léonard — Condo — prix médian : Donnée T3 non publiée.
- Saint-Léonard — Condo — délai moyen : Donnée T3 non publiée.
- Saint-Léonard — Plex — prix médian : Donnée T3 non publiée.
- Saint-Léonard — Plex — délai moyen : Donnée T3 non publiée.
- Côte-Saint-Luc — Maison — prix médian : Donnée T3 non publiée.
- Côte-Saint-Luc — Maison — délai moyen : Donnée T3 non publiée.
- Côte-Saint-Luc — Condo — prix médian : Donnée T3 non publiée.
- Côte-Saint-Luc — Condo — délai moyen : Donnée T3 non publiée.
- Côte-Saint-Luc — Plex — prix médian : Donnée T3 non publiée.
- Côte-Saint-Luc — Plex — délai moyen : Donnée T3 non publiée.
- ile-des-soeurs — Maison — prix médian : Donnée T3 non publiée.
- ile-des-soeurs — Maison — délai moyen : Donnée T3 non publiée.
- ile-des-soeurs — Plex — prix médian : Donnée T3 non publiée.
- ile-des-soeurs — Plex — délai moyen : Donnée T3 non publiée.
- Lachine — Maison — prix médian : Donnée T3 non publiée.
- Lachine — Maison — délai moyen : Donnée T3 non publiée.
- Lachine — Plex — prix médian : Donnée T3 non publiée.
- Lachine — Plex — délai moyen : Donnée T3 non publiée.
- LaSalle — Maison — prix médian : Donnée T3 non publiée.
- LaSalle — Maison — délai moyen : Donnée T3 non publiée.
- Le Plateau-Mont-Royal — Maison — prix médian : Donnée T3 non publiée.
- Le Plateau-Mont-Royal — Maison — délai moyen : Donnée T3 non publiée.
- Le Sud-Ouest — Maison — prix médian : Donnée T3 non publiée.
- Le Sud-Ouest — Maison — délai moyen : Donnée T3 non publiée.
- Mercier–Hochelaga-Maisonneuve — Maison — prix médian : Donnée T3 non publiée.
- Mercier–Hochelaga-Maisonneuve — Maison — délai moyen : Donnée T3 non publiée.
- Ouest-de-l’Île — Nord (Pierrefonds-Roxboro) — Condo — prix médian : Donnée T3 non publiée.
- Ouest-de-l’Île — Nord (Pierrefonds-Roxboro) — Condo — délai moyen : Donnée T3 non publiée.
- Ouest-de-l’Île — Nord (Pierrefonds-Roxboro) — Plex — prix médian : Donnée T3 non publiée.
- Ouest-de-l’Île — Nord (Pierrefonds-Roxboro) — Plex — délai moyen : Donnée T3 non publiée.
- Ouest-de-l’Île — Sud (Pointe-Claire) — Plex — prix médian : Donnée T3 non publiée.
- Ouest-de-l’Île — Sud (Pointe-Claire) — Plex — délai moyen : Donnée T3 non publiée.
- Ouest-de-l’Île — Nord — Condo — prix médian : Donnée T3 non publiée.
- Ouest-de-l’Île — Nord — Condo — délai moyen : Donnée T3 non publiée.
- Ouest-de-l’Île — Nord — Plex — prix médian : Donnée T3 non publiée.
- Ouest-de-l’Île — Nord — Plex — délai moyen : Donnée T3 non publiée.
- Ouest-de-l’Île — Sud — Plex — prix médian : Donnée T3 non publiée.
- Ouest-de-l’Île — Sud — Plex — délai moyen : Donnée T3 non publiée.
- Outremont / Westmount / VMR — Maison — prix médian : Donnée T3 non publiée.
- Outremont / Westmount / VMR — Maison — délai moyen : Donnée T3 non publiée.
- Outremont / Westmount / VMR — Condo — prix médian : Donnée T3 non publiée.
- Outremont / Westmount / VMR — Condo — délai moyen : Donnée T3 non publiée.
- Outremont / Westmount / VMR — Plex — prix médian : Donnée T3 non publiée.
- Outremont / Westmount / VMR — Plex — délai moyen : Donnée T3 non publiée.
- Repentigny — Plex — prix médian : Donnée T3 non publiée.
- Repentigny — Plex — délai moyen : Donnée T3 non publiée.
- Rosemont–La Petite-Patrie — Maison — prix médian : Donnée T3 non publiée.
- Rosemont–La Petite-Patrie — Maison — délai moyen : Donnée T3 non publiée.
- Saint-Laurent — Plex — prix médian : Donnée T3 non publiée.
- Saint-Laurent — Plex — délai moyen : Donnée T3 non publiée.
- vaudreuil-soulanges — Plex — prix médian : Donnée T3 non publiée.
- vaudreuil-soulanges — Plex — délai moyen : Donnée T3 non publiée.
- Verdun / L’Île-des-Sœurs — Maison — prix médian : Donnée T3 non publiée.
- Verdun / L’Île-des-Sœurs — Maison — délai moyen : Donnée T3 non publiée.
- Verdun / L’Île-des-Sœurs — Plex — prix médian : Donnée T3 non publiée.
- Verdun / L’Île-des-Sœurs — Plex — délai moyen : Donnée T3 non publiée.
- Verdun — Maison — prix médian : Donnée T3 non publiée.
- Verdun — Maison — délai moyen : Donnée T3 non publiée.
- Verdun — Plex — prix médian : Donnée T3 non publiée.
- Verdun — Plex — délai moyen : Donnée T3 non publiée.
- Ville-Marie — Maison — prix médian : Donnée T3 non publiée.
- Ville-Marie — Maison — délai moyen : Donnée T3 non publiée.
- Ville-Marie — Plex — prix médian : Donnée T3 non publiée.
- Ville-Marie — Plex — délai moyen : Donnée T3 non publiée.
- Villeray / Saint-Michel / Parc-Extension — Maison — prix médian : Donnée T3 non publiée.
- Villeray / Saint-Michel / Parc-Extension — Maison — délai moyen : Donnée T3 non publiée.
