# Les Royaumes d’Aëlyra

**MMORPG fantasy 3D en développement**, jouable depuis un navigateur sur ordinateur et mobile.

## Jouer en ligne

**Adresse publique :** https://royaumes-daelyra-qrbz.onrender.com

Le serveur Render héberge le client 3D et le serveur temps réel. Ouvre cette adresse dans le navigateur de ton téléphone ou de ton ordinateur.

## Le monde

Le projet vise un vaste univers fantasy composé de six royaumes :

- **Valdoria** — Auréval
- **Sylvaris** — Lunebois
- **Khar-Dûm** — Kar-Granit
- **Nérélys** — Nacreval
- **Cendreval** — Noircendre
- **Astrélys** — Astre-Cime

Chaque royaume possède des villages et des environnements propres. Dans cette version, les royaumes sont des zones distinctes accessibles par le voyage ; le monde continu reste à développer.

## Fonctionnalités du prototype

- Monde 3D avec caméra à la troisième personne.
- Commandes tactiles pour mobile et clavier pour ordinateur.
- Six royaumes, villages, décors et personnages non joueurs.
- Ennemis, attaques, magie, points de vie, mana, expérience et niveaux.
- Quête de départ, cristaux, potions et inventaire.
- Comptes joueurs et sauvegarde des personnages via le serveur.
- Chat et synchronisation multijoueur de base.
- Donjons avec portail, arène, trois vagues d'ennemis, boss et coffre de récompenses.

## État du projet

Le jeu est **accessible en ligne en version prototype**. Il n'est pas encore un MMORPG complet prêt pour une sortie commerciale. Les zones, les combats et les donjons sont des premières versions jouables. Le monde ouvert continu, les grandes villes détaillées, les animations avancées, les combats multijoueurs synchronisés plus poussés, les systèmes d'équipement complets, les raids et l'optimisation approfondie restent à construire et à tester.

## Technologies

- Client : HTML, CSS, JavaScript et Three.js.
- Serveur : Node.js et WebSocket.
- Comptes et sauvegardes : PostgreSQL lorsque `DATABASE_URL` est configurée.
- Hébergement : Render.

## Développement local

Prérequis : Node.js 20 ou plus.

Depuis la racine du dépôt :

```bash
npm install --prefix server
npm start --prefix server
```

Le serveur utilise le port fourni par la variable `PORT` (8080 par défaut) et sert le client depuis la racine du dépôt. Ne publie jamais de mot de passe ni d'URL de connexion contenant des identifiants dans le dépôt.

## Dépôt

https://github.com/jaderobert230-create/les-royaumes-daelyra
