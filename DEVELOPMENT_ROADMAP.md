# Progression de développement — Les Royaumes d’Aëlyra

Ce document suit les systèmes réellement présents et les étapes nécessaires pour aller vers le MMORPG visé.

## Fonctionnalités présentes dans le prototype
- Déplacement sur mobile et clavier, caméra à la troisième personne.
- Six régions de démonstration, chacune avec une capitale et deux villages représentés par des décors simplifiés.
- PNJ de base dans les localités : habitants, gardiens et marchands.
- Interaction de proximité avec les PNJ.
- Quête de base : éliminer trois esprits corrompus pour obtenir des cristaux et de l'expérience.
- Inventaire rudimentaire avec deux potions au départ ; les marchands vendent une potion contre cinq cristaux.
- Combats simples, magie, points de vie, mana, expérience, niveaux et cristaux.
- Serveur WebSocket de base pour connexions, positions, chat et état de présence.

## Prochaines étapes techniques
1. **Comptes et sauvegardes** : première version ajoutée — inscription/connexion serveur, mots de passe hachés avec scrypt et sauvegarde des statistiques et quêtes. Reste à ajouter un stockage persistant d'hébergement, la récupération de compte et les sessions durables.
2. **Monde et navigation** : régions plus grandes, chemins entre les royaumes, limites de zone, chargement progressif, côtes et navigation maritime.
3. **Villes vivantes** : dialogues propres à chaque PNJ, horaires et routines, bâtiments visitables, auberges, forgerons, marchands et tableaux de quêtes.
4. **Combat** : classes et compétences, ciblage, cooldowns, butin, ennemis spécialisés, boss et synchronisation serveur.
5. **Donjons** : groupes, portes, mécanismes, récompenses, instances et réapparition des boss.
6. **Multijoueur** : serveur hébergé, validation serveur des actions, groupes, invitations, chat modéré, persistance et protection anti-triche.
7. **Production mobile** : modèles et animations 3D optimisés, sons, menus tactiles, performances, tests sur plusieurs appareils et accessibilité.

## État de livraison
Le dépôt contient un prototype jouable en évolution. Il ne s'agit pas encore d'un MMORPG complet : aucun déploiement multijoueur public ni stockage persistant garanti en production, combat synchronisé complet ou monde final n'est garanti à ce stade. Chaque étape doit être implémentée et testée avant d'être annoncée comme terminée.
