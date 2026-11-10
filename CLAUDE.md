# Allô Région — consignes

## Socle commun

- Allô Région (code technique `alloregion`) partage le socle de `../collect`, `../communities` et `../edifice-h5p` : monorepo pnpm, backend NestJS + Fastify sur `@edifice.io/edifice-nestjs-core`, front React 18 sur `@edifice.io/react`, client REST généré, même outillage (eslint, prettier, husky + commitlint, Jenkinsfile + `edifice image`).
- Référence des conventions : collect sur `origin/develop` (`git -C ../collect show origin/develop:<chemin>`), pas sa copie de travail. Avant d'ajouter un mécanisme, regarder comment les applis sœurs le font.

## Conventions

- Code applicatif `alloregion` partout : URL `/alloregion`, `APP_NAME=AlloRegion` (l'adresse appregistry est son minuscule), schéma `alloregion`, droits `alloregion.*`, espace i18n `alloregion`. Paquets `@edifice.io/alloregion-{backend,frontend,client-rest}` : les suffixes servent aux filtres pnpm des scripts racine.
- Backend : imports internes via `@app/*`. Contrôleurs REST sous `api/…`, où le socle résout la session. `@RequirePermission` sur chaque route (sans décorateur, le socle répond 401), avec les `WORKFLOW_RIGHTS` de `client/rest/src/utils/rights.utils.ts`. Un droit n'est déclaré à l'appregistry que s'il est utilisé par une méthode de contrôleur.
- URL vues par le navigateur construites depuis `APP_PREFIX`, jamais de préfixe en dur : en k8s, `GLOBAL_PREFIX` est absent et la passerelle retire `/alloregion`.
- Base : PostgreSQL, schéma `alloregion`, MikroORM. Une migration = `backend/sql/NN-nom.sql` + `NN-rollback.sql` + `backend/src/migrations/MigrationNN.ts`, dont la classe exportée porte le nom du fichier.
- Données des demandes : rien n'est stocké de notre côté. Elles sont créées, listées et lues une à une (détail ouvert en modale depuis l'accueil, photos renvoyées au front en data URL) par l'API de la Région (`/lyceen/v1/demandes`), dont le contrat est isolé dans `backend/src/ticketing/ticketing.client.ts`. Faute d'entité, `main.ts` autorise MikroORM à démarrer sans (`MIKRO_ORM_DISCOVERY_WARN_WHEN_NO_ENTITIES`).
- DTO dans `client/rest/src/dtos`, importés par le backend depuis le client ; clients régénérés par `pnpm generate:client-rest`.
- Front : alias `~/*` ; `services/api` (appels à l'API du module en `fetch` natif, qui rejette sur une erreur HTTP : `odeServices.http()` résout avec la réponse d'erreur, que react-query prendrait pour un succès), `services/queries` (react-query), `features/<kebab>/{components,hooks,store}`, zustand ; composants `@edifice.io/react` et utilitaires Bootstrap d'abord.
- Erreurs vues par le navigateur : le nginx de l'ENT remplace le corps des 404, 500, 502, 503 et 504 (`proxy_intercept_errors`). Une erreur dont la raison doit s'afficher dans le front part avec un autre statut : un refus de la Région part en 422, avec le message journalisé.
- Limites partagées front/back (longueurs, nombre, taille et types des photos) et liste des catégories (thématiques envoyées à la Région) : `client/rest/src/utils/request.utils.ts`.
- Envoi de fichiers : `FilesInterceptor` de `@nest-lab/fastify-multer` côté back, limites dans l'intercepteur ; `FormData` en `fetch` côté front. Le client REST généré ne sait pas envoyer de multipart. Le backend passe ensuite les photos à la Région en base64 dans du JSON.
- UAI = celui de l'établissement concerné, jamais l'`externalId` de l'utilisateur. Le front lit les établissements de l'utilisateur et leur UAI sur `/userbook/structures` de l'ENT : le tableau `uai` du userinfo est un ensemble, sans ordre commun avec `structureNames`. Cette route liste les structures de tous ses groupes, structures chapeau comprises : le front ne garde que celles du `structures` du userinfo (ses groupes de profil). S'il en a plusieurs, l'utilisateur choisit dans le formulaire. Le backend reçoit `structureId` et `uai` et vérifie l'établissement dans `session.structures` (la session n'a pas d'UAI). `localisation` = la seule précision saisie par l'utilisateur (bâtiment, salle…), vide s'il n'en donne pas : le nom de l'établissement n'y figure pas.
- Tests backend : Jest charge le build CommonJS de `@edifice.io/rest-client-base` (`moduleNameMapper`), et les tests HTTP passent par un vrai serveur + `fetch` (`fastify.inject` charge des dépendances ESM que Jest ne sait pas lire).
- Textes (consignes du client) : « signalement » et « signaler », jamais « demande » ; on tutoie le lycéen.
- Formatage : clé `prettier` du `package.json`. Commits conventionnels en français.
