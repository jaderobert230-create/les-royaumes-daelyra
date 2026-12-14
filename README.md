# Les Royaumes d’Aëlyra

Jeu d’aventure fantasy 3D pensé pour mobile et navigateur.

## Monde ouvert prévu

La direction du jeu est un vaste monde fantasy composé de six royaumes : Valdoria, Sylvaris, Khar-Dûm, Nérélys, Cendreval et Astrélys. Les régions seront reliées et ajoutées progressivement pour préserver les performances sur mobile. La vision, les ambiances, les donjons et l'ordre de réalisation sont décrits dans [WORLD_DESIGN.md](WORLD_DESIGN.md).

## Six royaumes et leurs cités

Une première version exploratoire du monde comprend les six régions accessibles par le menu **Voyager** dans le jeu : Valdoria, Sylvaris, Khar-Dûm, Nérélys, Cendreval et Astrélys. Chaque région dispose d'une capitale et de deux villages représentés par des décors 3D simplifiés. Consulte [ATLAS_DES_VILLES.md](ATLAS_DES_VILLES.md) pour la liste des localités et [WORLD_DESIGN.md](WORLD_DESIGN.md) pour la vision du monde.

**À noter :** les villes sont actuellement des décors de prototype. Les PNJ interactifs, maisons visitables, boutiques, quêtes locales, donjons complets et navigation maritime restent à programmer. Les six zones ne constituent pas encore un MMORPG finalisé.

## État actuel du prototype

- Client 3D jouable dans `index.html` (Three.js), avec déplacement tactile et clavier et caméra à la troisième personne.
- Six régions accessibles depuis le menu Voyager, avec capitales et villages représentés par des décors 3D simplifiés.
- Premiers PNJ visibles dans les localités : habitants, gardiens et marchands.
- Interaction avec les PNJ, première quête répétable de protection d'un village, progression et récompenses.
- Inventaire de départ avec potions de soin achetables contre des cristaux.
- Ennemis, attaques au corps à corps, magie, points de vie, mana, expérience et niveaux.
- Base de serveur WebSocket dans `server/` pour les connexions, positions et chat ; le serveur doit encore être déployé et ses systèmes de jeu doivent être étendus.

**Limites actuelles :** les PNJ et localités sont des premières représentations de prototype. Les dialogues scénarisés, les bâtiments intérieurs, les vrais stocks de boutique, l'équipement, les sauvegardes de compte, les combats synchronisés, les donjons complets et les voyages en bateau ne sont pas encore implémentés.

## Lancer le jeu

La version navigateur est publiée avec GitHub Pages :
https://jaderobert230-create.github.io/les-royaumes-daelyra/

## Lancer le serveur multijoueur

Prérequis : Node.js 20 ou plus.

Depuis le dossier `server` :

```bash
npm install
npm start
```

Le serveur écoute sur le port défini par `PORT` (8080 par défaut) et sert le client 3D depuis la racine du dépôt. Il fournit une base WebSocket (arrivée, départ, positions et chat).

**Important :** le client GitHub Pages actuel n'est pas encore relié à ce serveur. Il faut héberger le serveur Node.js séparément et configurer son adresse WebSocket dans le client avant de pouvoir jouer ensemble en ligne.

## Étapes restantes

Authentification et sauvegardes côté serveur, synchronisation des combats et monstres, zones/donjons, inventaire persistant, modèles et animations 3D, sécurité anti-triche, tests mobiles et déploiement du serveur. Le projet reste en développement : ce n'est pas encore un MMORPG complet prêt pour la production.

## Déploiement du serveur en ligne

Un modèle Render est fourni dans `render.yaml`. Pour le déployer, importer le dépôt dans Render et créer le service depuis le Blueprint. Render construira le serveur Node et utilisera `/health` pour vérifier son état. Une fois le serveur hébergé, le site servi par ce même serveur se connectera automatiquement au WebSocket.

GitHub Pages reste une publication statique séparée et ne peut pas héberger le processus Node/WebSocket. Le déploiement Render doit être effectué dans un compte d'hébergement appartenant au propriétaire du projet. Les offres gratuites et leurs conditions peuvent changer.
