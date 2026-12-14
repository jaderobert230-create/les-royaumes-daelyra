# Les Royaumes d’Aëlyra

Jeu d’aventure fantasy 3D pensé pour mobile et navigateur.

## État actuel

- Client 3D jouable dans `index.html` (Three.js).
- Déplacement tactile et clavier, caméra à la troisième personne.
- Ennemis, attaques, magie, points de vie, mana, expérience et cristaux.
- Première base de serveur WebSocket dans `server/` pour connecter plusieurs joueurs.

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
