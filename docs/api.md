# API

API publique en lecture seule, sous `/api` (sans numéro de version). Les champs d'une carte sont décrits dans [card-data.md](card-data.md).

## OpenAPI

La description OpenAPI 3.1 de toutes les routes publiques est servie sur [`/api/openapi.json`](http://localhost:3000/api/openapi.json) : paramètres, réponses, erreurs et un exemple `curl` par route (`x-codeSamples`, lu par Scalar, Redoc ou Swagger UI). Elle est construite dans [`server/utils/openapi.ts`](../server/utils/openapi.ts) : le schéma des cartes et les listes de valeurs (types, couleurs, raretés…) viennent des schémas Zod partagés, et un test vérifie qu'elle décrit chaque route de `server/api`. Les exemples utilisent l'hôte qui sert le document ; cette route n'est donc pas mise en cache.

Exemples :

```sh
curl "http://localhost:3000/api/cards?color=Red&type=Leader&variant=none"
curl "http://localhost:3000/api/cards?q=luffy&sort=power&order=desc&limit=5"
curl "http://localhost:3000/api/cards/OP01-001?variant=p1"
curl "http://localhost:3000/api/sets"
curl "http://localhost:3000/api/sets/OP-01/cards?costMin=8"
```

## Cache et CORS

Les réponses de `/api` sont mises en cache par le serveur (règle `swr` de `routeRules` dans [`nuxt.config.ts`](../nuxt.config.ts)) :

- `Cache-Control: s-maxage=3600, stale-while-revalidate` : une réponse sert pendant une heure, puis est encore servie le temps d'être recalculée en arrière-plan. Chaque écriture d'administration vide ce cache ; après un `npm run import`, qui écrit en base sans passer par le serveur, appelez `DELETE /api/admin/cache` (sinon les nouvelles données apparaissent au plus tard une heure après).
- `ETag` et `Last-Modified` : une requête avec `If-None-Match` reçoit un `304` si la réponse n'a pas changé.
- Chaque URL est mise en cache à part, paramètres compris. Une erreur n'est jamais mise en cache.

CORS est ouvert à toutes les origines sur `/api` seulement (`Access-Control-Allow-Origin: *`, préflight `OPTIONS` en 204) ; les pages du site n'envoient pas ces en-têtes.

Temps de réponse mesurés le 2026-11-28 sur un build de production local (base complète, 30 requêtes par cas, curl) :

| Requête                        | Sans cache (médiane) | Avec cache (médiane) |
| ------------------------------ | -------------------: | -------------------: |
| `/api/cards?limit=100`         |              10,6 ms |               1,6 ms |
| `/api/cards?q=luffy&color=Red` |               9,4 ms |               1,2 ms |
| `/api/cards/OP01-001`          |               3,1 ms |               1,0 ms |
| `/api/sets`                    |               2,7 ms |               1,0 ms |

## Limitation du débit

Les requêtes sont comptées par adresse IP, sur une fenêtre fixe d'une minute ([`server/middleware/1.rate-limit.ts`](../server/middleware/1.rate-limit.ts)) :

| Chemin          | Limite par défaut                   |
| --------------- | ----------------------------------- |
| `/api/**`       | 120 requêtes/minute                 |
| `/api/admin/**` | 20 requêtes/minute, compteur séparé |

- Chaque réponse porte `RateLimit-Limit`, `RateLimit-Remaining` et `RateLimit-Reset` (secondes avant la fin de la fenêtre). Les réponses servies depuis le cache comptent aussi.
- Au-delà : `429` (`RATE_LIMITED`) avec `Retry-After` en secondes.
- Les appels que le serveur se fait à lui-même pendant le rendu d'une page (`useFetch` en SSR) ne sont pas comptés : ils n'ont pas d'adresse IP. Sous `nuxt dev`, aucune requête n'en a (le proxy de développement les masque) : la limite ne s'applique qu'aux builds.
- Les compteurs sont en mémoire : ils valent pour un seul processus serveur et repartent à zéro au redémarrage. Avec plusieurs instances, il faudra un stockage partagé ; le CDN ajoutera ses propres limites (US-44).

Réglages (`runtimeConfig.rateLimit`) : `NUXT_RATE_LIMIT_MAX`, `NUXT_RATE_LIMIT_ADMIN_MAX`, `NUXT_RATE_LIMIT_WINDOW_SECONDS`. Par défaut l'IP est celle de la connexion ; `NUXT_RATE_LIMIT_TRUST_PROXY=true` la lit dans `X-Forwarded-For`, à n'activer que derrière un proxy ou un CDN qui remplit cet en-tête (sinon un client peut changer d'IP à volonté). Seule la dernière entrée compte, celle que le proxy ajoute : les précédentes viennent du client. Cela suppose un seul proxy devant l'application.

## Administration

Les routes `/api/admin/*` (écriture des cartes et des sets) demandent le jeton d'administration :

```sh
curl -H "Authorization: Bearer $NUXT_ADMIN_TOKEN" http://localhost:3000/api/admin/...
```

- Le jeton est `NUXT_ADMIN_TOKEN` (`runtimeConfig.adminToken`, côté serveur uniquement, jamais envoyé au navigateur) ; vide, l'API d'administration reste fermée.
- Sans jeton valide : `401` (`UNAUTHORIZED`) avec `WWW-Authenticate: Bearer`. La comparaison se fait en temps constant, sur des empreintes SHA-256, pour ne rien laisser deviner du jeton par le temps de réponse.
- La limite de débit d'administration (20 requêtes par minute) s'applique avant le contrôle du jeton, ce qui freine les tentatives ; les réponses ne sont jamais mises en cache.

### Cartes

| Route                         | Corps                     | Réponse                                                                     |
| ----------------------------- | ------------------------- | --------------------------------------------------------------------------- |
| `POST /api/admin/cards`       | Carte (`CardInputSchema`) | `201` et la carte, `Location` vers sa route publique ; `409` si elle existe |
| `PUT /api/admin/cards/:id`    | Carte complète            | `200` et la carte ; `404` si elle n'existe pas                              |
| `DELETE /api/admin/cards/:id` | —                         | `204` ; `404` si elle n'existe pas                                          |

- `:id` est l'identifiant officiel de l'impression (`OP01-001`, `OP01-001_p1`). Un `PUT` doit garder le même `code` et le même `artVariant` : changer de numéro, c'est créer une autre impression.
- Le corps est validé par le schéma partagé, comme à l'import : un champ invalide répond `400` avec le détail. Le set doit déjà exister.
- Une carte créée ou modifiée ici passe en `source: "MANUAL"` : l'import ne l'écrase plus. Une carte supprimée revient au prochain import si la liste officielle l'a encore ; pour l'écarter, mieux vaut la corriger avec `PUT`.
- Chaque écriture vide le cache de l'API : la correction est visible aussitôt.

```sh
curl -X PUT -H "Authorization: Bearer $NUXT_ADMIN_TOKEN" -H "Content-Type: application/json"   -d @OP01-006.json http://localhost:3000/api/admin/cards/OP01-006
```

### Cache

`DELETE /api/admin/cache` vide toutes les réponses de l'API en cache et répond `{ "cleared": <nombre d'entrées> }`. Les routes d'écriture ci-dessus le font d'elles-mêmes ; cette route sert après un `npm run import` :

```sh
npm run import && curl -X DELETE -H "Authorization: Bearer $NUXT_ADMIN_TOKEN" http://localhost:3000/api/admin/cache
```

Tout le cache est vidé, pas seulement les entrées d'une carte : une carte apparaît dans sa fiche, les listes filtrées, son set et les compteurs de sets, et les écritures sont rares. Le cache est en mémoire, propre à chaque processus serveur.

### Sets

| Route                          | Corps                            | Réponse                                                                |
| ------------------------------ | -------------------------------- | ---------------------------------------------------------------------- |
| `POST /api/admin/sets`         | `{ "code": "OP-30", "name": … }` | `201` et le set, `Location` vers `/api/sets/OP-30` ; `409` s'il existe |
| `PUT /api/admin/sets/:code`    | `{ "name": … }`                  | `200` et le set ; `404` s'il n'existe pas                              |
| `DELETE /api/admin/sets/:code` | —                                | `204` ; `409` si le set a encore des cartes, `404` s'il n'existe pas   |

- `name` est le nom du produit, ou `null`. Le code ne change pas : une carte appartient au set de son numéro.
- Un set doit exister avant d'y créer une carte. L'import met à jour le nom d'un set depuis la liste officielle, mais garde celui saisi ici quand la liste n'en donne pas.

## Erreurs

Toute erreur de l'API renvoie du JSON au même format :

```json
{
  "error": {
    "code": "BAD_REQUEST",
    "message": "Invalid request parameters",
    "details": [
      { "path": "limit", "message": "Too big: expected number to be <=100" }
    ]
  }
}
```

| Statut | `code`               | Cas                                                                                                 |
| -----: | -------------------- | --------------------------------------------------------------------------------------------------- |
|    409 | `CONFLICT`           | Création d'une carte qui existe déjà (`/api/admin`)                                                 |
|    401 | `UNAUTHORIZED`       | Jeton d'administration absent ou invalide (`/api/admin`)                                            |
|    400 | `BAD_REQUEST`        | Paramètre invalide ; `details` liste chaque paramètre en cause (`path` et `message`)                |
|    404 | `NOT_FOUND`          | Carte, variante ou set inconnu, ou route `/api` inexistante                                         |
|    405 | `METHOD_NOT_ALLOWED` | Autre méthode que `GET` : l'API publique est en lecture seule                                       |
|    429 | `RATE_LIMITED`       | Trop de requêtes                                                                                    |
|    500 | `INTERNAL_ERROR`     | Erreur du serveur ; le message est toujours « Internal server error », la cause reste dans les logs |

`details` vaut `null` sauf pour un 400. Le type `ApiErrorBody` est dans [`shared/schemas/error.ts`](../shared/schemas/error.ts).

## `GET /api/cards/:code`

Une impression par son numéro de carte : l'impression de base par défaut, ou une variante avec `?variant=`.

| Requête                          | Réponse                                |
| -------------------------------- | -------------------------------------- |
| `/api/cards/OP01-001`            | Impression de base `OP01-001`          |
| `/api/cards/OP01-001?variant=p1` | Illustration alternative `OP01-001_p1` |
| `/api/cards/OP01-006?variant=r1` | Réimpression `OP01-006_r1`             |
| `/api/cards/OP01-999`            | 404, carte inconnue                    |
| `/api/cards/OP01-001?variant=p9` | 404, variante inconnue                 |
| `/api/cards/op01-1`              | 400, numéro ou variante mal formé      |

La réponse reprend les champs de la carte (`set` est le code du set), avec en plus :

- `id` : identifiant officiel de l'impression (`OP01-001_p1`) ;
- `variants` : variantes du même numéro, sans l'impression de base (`["p1", "p2"]`).

Le type `CardResponse` est dans [`shared/schemas/card.ts`](../shared/schemas/card.ts).

## `GET /api/cards`

Toutes les impressions (bases et variantes), page par page, du set le plus ancien au plus récent (les promos en dernier) : chaque impression de base est suivie de ses variantes.

| Paramètre | Défaut | Valeurs           |
| --------- | -----: | ----------------- |
| `page`    |      1 | Entier ≥ 1        |
| `limit`   |     20 | Entier de 1 à 100 |

```json
{
  "data": [
    { "id": "OP01-001", "code": "OP01-001", "artVariant": null, "…": "…" }
  ],
  "meta": { "page": 1, "limit": 20, "total": 5118 }
}
```

- Chaque élément a le format de `/api/cards/:code`, sans `variants`.
- Une page au-delà de la fin renvoie `data: []`.
- Une valeur invalide (`page=0`, `limit=101`, `limit=abc`) renvoie une erreur 400 (voir [Erreurs](#erreurs)).

### Filtres

Tous optionnels, combinés entre eux (ET) et avec la pagination ; `meta.total` compte les cartes filtrées. Une liste s'écrit `a,b` ou en répétant le paramètre (`color=Red&color=Green`) ; pour `trait` et `artist`, seulement en répétant le paramètre, car une virgule fait partie du nom (`artist=Aidle Co., Ltd.`) : pour `attribute` et `trait`, la carte doit avoir toutes les valeurs (ET) ; pour `color`, au moins une, sauf pour les Leaders quand la rareté `L` est demandée (voir `color`) ; pour les autres, au moins une (OU).

| Paramètre              | Exemple                | Règle                                                                                                                                                                                                                                                                                                                                           |
| ---------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `q`                    | `q=monkey d luffy`     | Recherche dans le nom, sans tenir compte de la casse, des accents ni de la ponctuation (`Monkey.D.Luffy`, `Don’t` → `dont`), ou le début de l’identifiant (`q=OP01-006` : la carte et ses variantes, `q=op01` : tout le set)                                                                                                                    |
| `set`                  | `set=OP-01,ST-11`      | Codes de set du numéro de la carte (`OP17-109_p1` est dans OP-17)                                                                                                                                                                                                                                                                               |
| `includeReleased`      | `includeReleased=true` | Avec `set` : ajoute les impressions d'autres numéros sorties dans ces sets, comme les SP et réimpressions d'un extra ou premium booster (`OP17-109_p1` dans EB-05)                                                                                                                                                                              |
| `event`                | `event=CS-2024`        | Codes d'événement : récompenses et packs d'une saison de championnat ; liste des événements : [`GET /api/events`](#get-apievents)                                                                                                                                                                                                               |
| `type`                 | `type=Leader`          | `Leader`, `Character`, `Event`, `Stage`                                                                                                                                                                                                                                                                                                         |
| `rarity`               | `rarity=SR,SEC`        | Raretés du schéma, et raretés spéciales (`SP`, `TR`, `MANGA`) qu'une impression a en plus de celle de sa carte. Les raretés ordinaires sont un OU ; les spéciales un ET, entre elles et avec les autres : `rarity=SR,SP` donne les SP des cartes SR                                                                                             |
| `color`                | `color=Red,Green`      | Au moins une de ces couleurs. Avec le type `Leader` dans `type` (ou la rareté `L` dans `rarity`), les Leaders, seules cartes multicolores, doivent les avoir toutes : `type=Leader,Character&color=Red,Green` donne les Leaders rouges et verts, et les Characters rouges ou verts. Un Leader est reconnu à son type, quelle que soit sa rareté |
| `attribute`            | `attribute=Slash`      | Tous ces attributs (ET) : `Slash,Strike` donne les cartes qui ont les deux                                                                                                                                                                                                                                                                      |
| `trait`                | `trait=Straw Hat Crew` | Tous ces traits, chacun cherché comme un trait qui contient le texte, insensible à la casse ; liste des traits : [`GET /api/traits`](#get-apitraits-et-get-apiartists)                                                                                                                                                                          |
| `artist`               | `artist=Oda`           | Un illustrateur de la carte dont le nom contient ce texte, insensible à la casse                                                                                                                                                                                                                                                                |
| `timing`               | `timing=onPlay`        | Au moins un effet de ces moments (`onPlay`, `whenAttacking`, `activateMain`, `counter`…) ; `trigger` inclut le [Trigger] de la carte                                                                                                                                                                                                            |
| `keyword`              | `keyword=Blocker`      | Au moins un de ces mots-clés permanents (`Blocker`, `Rush`, `Double Attack`…)                                                                                                                                                                                                                                                                   |
| `costMin`, `costMax`   | `costMin=3&costMax=5`  | Bornes incluses ; les cartes sans coût (Leaders) sont exclues dès qu'une borne est donnée                                                                                                                                                                                                                                                       |
| `powerMin`, `powerMax` | `powerMin=6000`        | Idem pour la puissance                                                                                                                                                                                                                                                                                                                          |
| `variant`              | `variant=none`         | `none` : impressions de base seulement ; `p1`, `r1`… : cette variante                                                                                                                                                                                                                                                                           |

### Tri

- `sort` : `release` (défaut), `id`, `name`, `cost`, `power` ou `set` ; `order` : `asc` (défaut) ou `desc`. `release` trie par date de sortie du set (les promos, sans date, en dernier), puis par numéro : OP-01 vient en premier, comme dans le catalogue du site. `id` trie par numéro, dans l'ordre alphabétique (EB01 avant OP01).
- À valeur égale, les cartes sont départagées par `id`, pour que les pages restent stables.
- Avec `cost` ou `power`, les cartes sans valeur passent en fin de liste.

Une valeur inconnue (`color=Pink`, `sort=rarity`) ou des bornes inversées (`costMin=5&costMax=3`) renvoient 400.

## `GET /api/sets`

Tous les sets (62), triés par code, sans pagination :

```json
[
  {
    "code": "EB-01",
    "name": "EXTRA BOOSTER -MEMORIAL COLLECTION- [EB-01]",
    "cardCount": 124,
    "releasedCount": 124,
    "productCount": 0,
    "releasedAt": "2024-05-03",
    "image": "/images/sets/EB-01.webp"
  }
]
```

- `name` : nom du produit sur la liste officielle, `null` s'il est inconnu ;
- `cardCount` : nombre d'impressions du set, variantes comprises. Une carte appartient au set de son numéro (voir [card-data.md](card-data.md)) ;
- `releasedCount` : impressions sorties dans le set : celles de `cardCount` plus les nouvelles illustrations et réimpressions d'autres numéros sorties dedans (ce que liste `includeReleased=true`). PRB-01 a 66 impressions de son numéro et 383 sorties dedans ;
- `productCount` : nombre de produits qui contiennent des boosters du set (double packs, illustration boxes…), listés par `GET /api/sets/:code/products` ;
- `releasedAt` : date de sortie anglaise (`AAAA-MM-JJ`), relevée sur la liste des produits du site officiel et tenue dans `data/set-releases.json` ; `null` si elle est inconnue (promos) ;
- `image` : chemin de l'image du produit (`/images/sets/EB-01.webp`), téléchargée par `npm run set-images` depuis la liste des produits du site officiel. Les promos et les cartes trophées, sans produit, prennent l'image d'une de leurs cartes (`/images/cards/en/P-033.webp`, `/images/cards/en/TR-001.webp`) ; `null` s'il n'y en a pas.

## `GET /api/sets/:code`

Un set au même format, par exemple `/api/sets/OP-01`. 404 si le set n'existe pas, 400 si le code est mal formé.

## `GET /api/sets/:code/cards`

Les impressions d'un set, avec la pagination, les filtres, la recherche et le tri de `GET /api/cards` (un paramètre `set` est ignoré). 404 si le set n'existe pas.

## `GET /api/sets/:code/products`

Les produits qui contiennent des boosters du set, du plus récent au plus ancien : double packs, illustration boxes, tins, coffrets. Liste vide si le set n'en a pas, 404 si le set n'existe pas. Par exemple `/api/sets/OP-08/products` :

```json
[
  {
    "slug": "ib03",
    "name": "Illustration Box Vol.3",
    "kind": "ILLUSTRATION_BOX",
    "releasedAt": "2025-08-22",
    "price": "USD 20.99",
    "contents": "2 boosters OP-12, 1 booster OP-11, 1 booster OP-08, 2 cartes promo",
    "sets": ["OP-08", "OP-11", "OP-12"],
    "sourceUrl": "https://en.onepiece-cardgame.com/products/other/ib03.php",
    "image": "/images/products/ib03.webp"
  }
]
```

- `slug` : identifiant tiré de la page officielle ;
- `kind` : `DOUBLE_PACK`, `ILLUSTRATION_BOX`, `TIN` ou `BOOSTER_SET` (boosters tirés de plusieurs sets) ;
- `price` : prix conseillé tel que publié, `null` s'il est inconnu ; `contents` : contenu, en français ;
- `sets` : tous les sets dont le produit contient des boosters ;
- `image` : chemin de l'image (`/images/products/ib03.webp`), téléchargée par `npm run products` ; `null` si la page officielle n'en a pas encore.

La liste est tenue dans `data/products.json` (voir [card-data.md](card-data.md#produits)).

## `GET /api/events`

Les événements (saisons de championnat et séries de tournois : `CS-2024`, `SP`), triés par code, sans pagination :

```json
[
  {
    "code": "CS-2024",
    "name": "Championship -26-27 Season 2-",
    "startDate": "2026-08-01",
    "endDate": "2027-01-31",
    "state": "ongoing",
    "location": null,
    "cardCount": 19,
    "image": "/images/events/CS-26-27-S2.webp",
    "packs": []
  }
]
```

- `startDate`, `endDate` : premier et dernier jour (`AAAA-MM-JJ`, inclus), finales régionales comprises ; `null` tant qu'ils sont inconnus ;
- `state` : `upcoming`, `ongoing` (de `startDate` à `endDate` inclus) ou `ended`, calculé au jour de la requête, jamais stocké ; `null` si une date manque ;
- `location` : lieu de l'événement ; `null` pour une saison jouée en plusieurs lieux ;
- `cardCount` : impressions liées à l'événement, variantes comprises. Elles restent dans le set de leur numéro (voir [card-data.md](card-data.md#événements)) ;
- `image` : chemin de l'affiche officielle, téléchargée par `npm run set-images` ; `null` si elle manque ;
- `packs` : ses packs, affichés en onglets sur sa page (`[{ "name": "Tournament Pack Vol.1", "cardCount": 5 }]`) ; vide pour un événement affiché d'un bloc.

`GET /api/events/:code` renvoie un événement au même format (404 s'il n'existe pas, 400 si le code est mal formé) ; `GET /api/events/:code/cards` ses impressions, avec la pagination, les filtres, la recherche et le tri de `GET /api/cards` (un paramètre `event` est ignoré) ; `pack=<nom>` n'en garde que les impressions d'un de ses packs (400 pour un pack qu'il n'a pas).

## `GET /api/traits` et `GET /api/artists`

Tous les traits imprimés sur une carte, et tous les illustrateurs crédités, sans doublon, triés sans tenir compte de la casse. Ils servent à proposer des valeurs aux filtres `trait` et `artist` (quelques centaines de noms, sans pagination).

```json
["FILM", "Fish-Man", "Impel Down", "Land of Wano", "…"]
```

## `GET /api/banlist`

La liste officielle des restrictions, sans pagination : celles en vigueur d'abord, de la plus récente à la plus ancienne, puis celles levées, pour l'historique. Une restriction vaut pour toutes les impressions de ses numéros de carte.

```json
[
  {
    "kind": "PAIR",
    "cards": [
      {
        "code": "EB05-001",
        "name": "Jewelry Bonney",
        "type": "Character",
        "colors": ["Red"]
      },
      {
        "code": "OP13-001",
        "name": "Monkey.D.Luffy",
        "type": "Leader",
        "colors": ["Red", "Green"]
      }
    ],
    "maxCopies": null,
    "effectiveFrom": "2026-11-27",
    "liftedAt": null,
    "sourceUrl": "https://en.onepiece-cardgame.com/news/restriction-2611.html"
  }
]
```

- `kind` : `BANNED` (interdite dans un deck), `RESTRICTED` (au plus `maxCopies` exemplaires) ou `PAIR` (les deux cartes ne peuvent pas être dans le même deck) ;
- `cards` : la carte, ou les deux cartes d'une paire, décrites par leur impression de base ; `name` et `type` valent `null` pour un numéro absent de la base ;
- `effectiveFrom` : date d'entrée en vigueur anglaise (`AAAA-MM-JJ`) ; `liftedAt` : date de levée, `null` tant que la restriction s'applique ;
- `sourceUrl` : annonce officielle.

La liste est tenue dans `data/banlist.json` et chargée par `npm run banlist` (voir [card-data.md](card-data.md#banlist)).

## `GET /api/health`

Pour la supervision et le redémarrage automatique : `200` `{ "status": "ok", "database": "ok" }` si l'application et la base répondent, `503` `{ "status": "error", "database": "unreachable" }` si la base ne répond pas en 2 secondes. La cause n'est écrite que dans les logs du serveur, jamais dans la réponse. Cette route n'est pas mise en cache (`Cache-Control: no-store`) mais compte dans la limite de débit.
