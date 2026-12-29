# Allô Région

- Licence : [AGPL v3](LICENSE) - Copyright Région Hauts-de-France
- Développeur(s) : Edifice
- Financeur(s) : Région Hauts-de-France
- Description : application de l'ENT (code technique `alloregion`) avec laquelle l'utilisateur signale un dysfonctionnement ou propose une amélioration pour son établissement. La demande part au service de la Région, et il retrouve ensuite ses demandes.

Monorepo pnpm. Les conventions sont dans [`CLAUDE.md`](CLAUDE.md).

## Structure

| Paquet                                                | Rôle                                                                                                                |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `backend/` — `@edifice.io/alloregion-backend`         | NestJS + Fastify sur `@edifice.io/edifice-nestjs-core`, servi sous `/alloregion` ; PostgreSQL (schéma `alloregion`) |
| `frontend/` — `@edifice.io/alloregion-frontend`       | React 18 sur `@edifice.io/react`                                                                                    |
| `client/rest/` — `@edifice.io/alloregion-client-rest` | Client REST typé, généré depuis les contrôleurs du backend (`pnpm generate:client-rest`)                            |

## Prérequis

- Node.js ≥ 22.16
- pnpm ≥ 9.12

## Démarrer

```sh
pnpm install
pnpm build
```

## Développer contre la recette locale

Le backend se branche sur la stack de recette locale (PostgreSQL `localhost:15432`, NATS `localhost:4222`). C'est elle qui résout les sessions et reçoit l'enregistrement de l'application.

```sh
cp backend/.env.template backend/.env
pnpm build
pnpm dev:backend     # terminal 1 : backend sur http://localhost:3004/alloregion
pnpm dev:frontend    # terminal 2 : front sur http://localhost:4200
```

- Le front envoie `/alloregion/*` au backend local (`VITE_ALLOREGION_BACKEND`, défaut `http://localhost:3004`) et le reste de la plateforme à la recette décrite dans `frontend/.env` (modèle : `frontend/env.template` ; sans fichier, `http://localhost:8090`).

## Service de la Région

Les demandes vivent dans l'API de la Région (« API ENT », en Basic Auth : `TICKETING_API_URL`, `TICKETING_API_USER`, `TICKETING_API_PASSWORD`). L'appli ne stocke rien : elle crée les demandes et les relit à chaque affichage. Le contrat est isolé dans `backend/src/ticketing/ticketing.client.ts` :

- `POST {TICKETING_API_URL}/lyceen/v1/demandes` : JSON avec `userIdEnt` (id ENT), `codeUai` (UAI de l'établissement concerné, que le front lit sur `/userbook/structures` de l'ENT, parmi les établissements du userinfo ; l'utilisateur choisit s'il en a plusieurs), `profil`, `titre`, `thematique` (libellé français de la catégorie), `description` (texte brut, 1000 caractères au plus), `localisation` (la précision saisie par l'utilisateur, bâtiment ou salle, vide s'il n'en donne pas ; 128 caractères au plus) et `photo1` à `photo3` (JPEG, PNG ou WebP, reconnus à leurs premiers octets, en base64 brut) ; réponse `{ "id": … }` ;
- `GET {TICKETING_API_URL}/lyceen/v1/demandes?userIdEnt=…` : les demandes de l'utilisateur, de la plus récente à la plus ancienne. L'accueil en affiche le titre, la date de transmission (`createdAt`) et le `statut` en pastille (voir plus bas) ;
- `GET {TICKETING_API_URL}/lyceen/v1/demandes/{id}?userIdEnt=…` : une demande de l'utilisateur (404 si elle est à un autre), lue quand il en ouvre le détail (bouton plein écran de la ligne, qui ouvre une modale). Le détail montre la thématique, la description, les photos, les dates de prise en charge (`dateAnalyse`) et de clôture (`dateCloture`), la suite donnée et la réponse de la Région (`commentaireLyceen`, ignoré par la Région en `POST`), avec ses retours à la ligne. Le backend renvoie les photos en data URL, avec un type lu sur leurs premiers octets : seules les images JPEG, PNG et WebP passent.

`thematique` est le libellé français d'une des catégories de `REQUEST_CATEGORIES` (`client/rest/src/utils/request.utils.ts`, dans l'ordre du menu du formulaire) : Restauration, Internat, Chauffage / Rafraîchissement, Sanitaires, Éclairage / Électricité, Aménagement extérieur, Cadre de vie, Mobilier / Equipement, Numérique/informatique (liste et graphie données par la Région). Les libellés envoyés sont dans `backend/src/requests/requests.service.ts`, ceux du menu dans les traductions.

`statut` vaut « Demande déposée », « Demande en cours d'instruction » ou « Demande clôturée », affiché tel que la Région l'envoie : en bleu, vert et rouge (`frontend/src/features/my-requests/components/RequestStatus.tsx`), un autre statut en neutre. `suite` vaut « Acceptée », « Refusée » ou « Ne concerne pas la collectivité » et s'affiche telle quelle dans le détail.

Quand un appel à la Région échoue, le backend journalise son statut, son `detail` et ses violations, puis renvoie le même texte au navigateur : en 422 quand elle refuse l'appel (4xx), en 502 quand elle est en erreur (5xx). Le nginx de l'ENT remplace en effet le corps des 404, 500, 502, 503 et 504 (`proxy_intercept_errors`), qui n'arrivent au front qu'avec leur statut. Le front l'affiche tel quel sous le message d'erreur (`frontend/src/components/ErrorMessage.tsx`).

Points ouverts avec la Région :

- `userIdEnt` est limité à 32 caractères alors qu'un id ENT en fait 36 : la limite est à porter à 36 ;
- la liste renvoie les photos de chaque demande en base64, ce qui l'alourdit vite ;
- la taille maximale d'une requête n'est pas documentée : trois photos de 2 Mo font environ 8 Mo de JSON.

En local, un faux service répond sur l'URL du modèle `.env.template`, contrôle les champs comme la spécification (sauf `userIdEnt`, accepté jusqu'à 36 caractères) et garde ses demandes d'un redémarrage à l'autre (fichier `alloregion-fake-demandes.json` du répertoire temporaire du système). Il crée les demandes « Demande déposée », sans date de traitement, suite ni commentaire ; pour en faire avancer une, modifier `statut`, `suite`, `dateAnalyse`, `dateCloture` ou `commentaireLyceen` dans ce fichier, relu à chaque appel :

```sh
pnpm --filter '*-backend' dev:fake-ticketing   # terminal 3
```

Les établissements de la recette locale ont des UAI fictifs (Emile ZOLA : `0123456Z`) : le faux service les accepte, l'API de la Région les refusera.

## Base de données

Les migrations sont des scripts SQL (`backend/sql/NN-nom.sql` et `NN-rollback.sql`) exécutés au démarrage par les classes `backend/src/migrations/MigrationNN.ts`. `02-apps-user.sql` accorde au rôle `apps` les droits sur le schéma, objets des migrations suivantes compris.

Le schéma `alloregion` est vide. Le socle garde la connexion pour les migrations et le contrôle de santé. Les migrations 03 et 04 des premières versions (création puis suppression de la table `ticket`) ont été retirées : une base qui les a déjà passées les garde dans sa table de suivi, ce qui ne gêne pas les suivantes.

## Droits

`client/rest/src/utils/rights.utils.ts` déclare `WORKFLOW_RIGHTS.ALLO_REGION_ACCESS` (`alloregion.access`). Le droit n'est enregistré dans l'ENT qu'une fois utilisé par un `@RequirePermission` de contrôleur. Il faut ensuite l'attribuer à un rôle dans la console d'administration pour accéder au front.

## Statistiques

Le socle enregistre un événement `ACCESS` dans l'ENT chaque fois qu'il sert le front. Chaque signalement envoyé enregistre un événement `CREATE` (type de ressource `alloregion`), que la Région l'accepte ou non (`backend/src/requests/requests.controller.ts`). L'ENT les range dans la collection MongoDB `events` (champs `event-type`, `module` = `AlloRegion`, `date` en millisecondes).

## Qualité

```sh
pnpm lint
pnpm test:backend
pnpm test:frontend
```
