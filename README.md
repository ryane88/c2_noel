# C2 Noël bientôt ? · En attendant, on bouge !

Calendrier de l’avent du C2, du 1er au 24 décembre 2026, à l’heure de Toronto. Site statique en français québécois. Chaque porte propose une course, un entraînement Concept2 et un défi du lutin. Les trois activités peuvent être enregistrées le même jour. Chaque date compte une seule fois dans la progression sur 24 jours. Les portes 2 à 24 ouvrent la veille à 21 h, heure de Toronto. Les 24 courses totalisent **83 km**.

## Essayer sur son appareil

Depuis la racine du dépôt, lancer :

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory docs
```

Ouvrir [le mode démo](http://127.0.0.1:8765/?demo=1). La date réglable permet d’essayer toutes les portes. Les comptes, codes et courses de démonstration restent dans ce navigateur. Pour essayer le code de récupération, fermer sa session dans la démo puis entrer le nom et le code choisi dans **Mon accès**. Ce code de démo ne fonctionne pas dans un autre navigateur. Le mode démo fonctionne uniquement sur une adresse de boucle locale et ne contacte jamais Supabase.

## Mettre en ligne

1. Créer un **projet Supabase dédié** sur le forfait gratuit. Appliquer les migrations de `supabase/migrations/` dans l’ordre, une seule fois chacune. Pour une installation C2 existante, appliquer uniquement la migration des trois défis. La migration utilise les rôles et le schéma Auth déjà provisionnés par Supabase.
2. Dans **Authentication**, autoriser les nouvelles inscriptions et activer le fournisseur **Email**. Désactiver **Confirm email** dans ce projet dédié. Le site crée un identifiant technique sous `c2-noel.invalid`. Il ne demande ni n’envoie de courriel. À l’inscription, le participant peut choisir un code privé de 6 à 64 caractères pour retrouver son compte avec son nom. Sans code, le navigateur garde la session et le mot de passe technique est généré aléatoirement. Les anciens codes de 64 caractères fonctionnent encore en laissant le nom vide. Sans ce code ou une session encore ouverte, il n’existe aucun lien de réinitialisation par courriel. Les inscriptions publiques restent soumises aux limites d’Auth. Ajouter les adresses de production et de développement à la configuration Auth du projet selon les besoins.
3. Renseigner `SUPABASE_URL` et `SUPABASE_PUBLISHABLE_KEY` dans `docs/config.js` à l’aide de la boîte **Connect** du projet. Utiliser uniquement la clé **publiable**. Ne jamais utiliser les clés secrètes ni la clé service-role. Vérifier que l’API de données expose le schéma `public`.
4. Pousser le dépôt vers un **nouveau** dépôt GitHub, par exemple `c2-noel`. Dans **Settings → Pages**, choisir **Deploy from a branch → main → /docs**. Le dossier `docs/` est la racine du site et ne requiert aucune compilation. [Configuration GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
5. Ouvrir l’adresse Pages. Vérifier l’état avant le 1er décembre, puis faire un essai sur une journée ouverte avec deux navigateurs. Créer un nom, choisir un code privé, noter, corriger ou annuler un défi et retrouver le compte dans l’autre navigateur. Utiliser un projet de préproduction ou le mode démo pour faire ce test avant la première date réelle.

### Partage et accès

Le tableau public affiche le nom choisi, les totaux par type de défi et le nombre de jours complétés. Les dates individuelles, les identifiants Auth et les codes ne figurent pas dans ce tableau. Supabase limite l’écriture et la lecture des courses détaillées au profil authentifié, et utilise son horloge en heure de Toronto pour refuser l’inscription à une course future. Les courses passées restent modifiables après Noël.

Le projet dédié est important, car la confirmation des adresses est désactivée et le déclencheur d’inscription s’exécute sur sa table Auth. La vue de classement lit les données avec les droits de son propriétaire pour publier uniquement les trois agrégats convenus. Pour la surveillance du projet déployé, vérifier les conseillers Supabase et l’activité Auth.

### Horaire et tests

`docs/schedule.json` est la source du calendrier livré. `node tools/seed.mjs` reproduit le bloc de données de la migration initiale. En production, le site lit d’abord `challenges`. Pour modifier des distances après l’installation, utiliser une nouvelle migration et mettre à jour `schedule.json` pour préserver le même résultat en démo. Le total est calculé par le site, et les totaux du groupe sont des agrégats de la base. Les entraînements Concept2 et les défis du lutin sont intégrés dans `docs/workouts.js`. Les numéros de jour Concept2 renvoient au [calendrier officiel 2026](https://log.concept2.com/assets/pdf/challenges/holiday/2026/calendar.pdf).

- `node tests/browser.mjs` attend Playwright et Chromium. On peut préciser `C2_CHROME` pour utiliser une installation existante.
- `node tests/database.mjs` attend `@electric-sql/pglite`. Ce test applique la vraie migration dans PostgreSQL avec une table Auth minimale et vérifie l’unicité, les dates et les restrictions de lecture et d’écriture. Il ne lance pas le service Auth Supabase.
- Les deux scripts acceptent respectivement `C2_PLAYWRIGHT` et `C2_PGLITE` pour pointer vers des modules déjà installés. Aucune de ces dépendances de test n’est requise sur GitHub Pages.
- Le client Supabase navigateur 2.119.2 est fourni sous `docs/vendor/` avec sa licence. Les illustrations du village et des 24 portes ont été générées pour le défi.

[Authentification Supabase par mot de passe](https://supabase.com/docs/guides/auth/passwords) · [Sécurité au niveau des lignes](https://supabase.com/docs/guides/database/postgres/row-level-security)

Avant la migration des trois défis, conserver un export des trois tables C2 et un point de retour Git. Le nouveau schéma reste compatible avec le site précédent. En cas de retour à l’ancienne version du site, conserver la colonne de type afin de préserver les choix déjà enregistrés.
