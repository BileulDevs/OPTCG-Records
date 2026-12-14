# Données des cartes

Format figé le 2026-11-28 à partir des données réelles : 5 118 impressions, 62 pages de la liste officielle anglaise (voir [sources.md](sources.md)). Le schéma de référence est `CardInputSchema` dans [`shared/schemas/card.ts`](../shared/schemas/card.ts) ; ce document en explique les choix.

## Chaîne de traitement

```text
npm run scrape -- --all   pages HTML brutes        data/raw/scraped/
npm run parse             JSON par set              data/parsed/
npm run normalize         JSON validé par set       data/normalized/  (rejets : data/rejects/)
npm run import            sets et cartes en base    PostgreSQL (idempotent)
npm run images            images des cartes         data/images/cards/ (NUXT_IMAGES_DIR)
```

`data/` est ignoré par git, sauf [`data/corrections.json`](../data/corrections.json).

## Une entrée = une impression

Une carte est identifiée par `code` + `artVariant`. Le même code (par exemple `OP01-001`) existe en plusieurs impressions :

| `artVariant` | Sens                                             | Nombre |
| ------------ | ------------------------------------------------ | -----: |
| `null`       | Impression de base                               |  2 969 |
| `p1` … `p10` | Illustration alternative (parallèle)             |  1 737 |
| `r1`, `r2`…  | Réimpression dans un autre produit (même numéro) |    412 |

Les variantes suivent notre propre numérotation : pour chaque numéro, les `p` d'un côté et les `r` de l'autre sont comptés 1, 2, 3… sans trou, d'abord les impressions de la liste officielle dans son ordre, puis celles ajoutées hors liste ([`data/extra-prints.json`](#impressions-hors-liste)) dans le leur. Les impressions d'une autre langue ont leur propre série (`_p1-FR`, `_p2-FR`…). Le site anglais saute des numéros (`p3` puis `p5`) et les images viennent de plusieurs sources : suivre ses numéros n'a plus de sens. Toute variante a son impression de base.

La renumérotation est la dernière étape de `npm run normalize` ([`scripts/renumber.ts`](../scripts/renumber.ts)) : `data/corrections.json`, `data/artists.json` et les fichiers d'impressions gardent les identifiants de leur source (le site anglais, TCGplayer, le site de la langue), et seules les cartes normalisées reçoivent les nôtres. Une impression ajoutée un jour à la liste officielle décale les suivantes du même numéro : l'import met leurs lignes à jour, et `npm run images` retélécharge les images dont la source a changé.

Une impression peut varier de sa base :

- **rareté spéciale** : 159 variantes sont `SP CARD` ou `TR` sur la liste officielle (voir `specialRarities`) ;
- **block icon** : 107 réimpressions récentes ont un autre bloc, dont `X` ;
- **mise en forme du texte** : retours à la ligne différents (les `effects` structurés restent identiques).

Le texte et les stats d'une variante restent donc stockés par impression, sans être recopiés depuis la base.

## En base

Le modèle Prisma ([`prisma/schema.prisma`](../prisma/schema.prisma)) a trois tables :

- **`CardSet`** : un set par code (`OP-01`, `P`, `TR`…), avec son nom de produit.
- **`Card`** : une ligne par impression, rattachée à son set. Les champs reprennent ceux du schéma Zod ci-dessous ; `type`, `colors` et `source` sont des enums PostgreSQL, `effects` est en JSON.
- **`Event`** : un événement par code (`CS-2024`, `SP`), lié à ses impressions (plusieurs à plusieurs ; voir [Événements](#événements)).

La clé primaire d'une carte est son **identifiant** (`id` = `OP01-001`, `OP01-001_p1`), le numéro suivi de notre variante (voir plus haut). Un identifiant ajouté à la main dans `corrections.json` ou `artists.json` reste celui de la [liste anglaise](https://en.onepiece-cardgame.com/cardlist/), qui peut différer du nôtre : les autres versions du site (française, japonaise) numérotent aussi autrement (le Chopper manga est `EB01-006_p2` en anglais, `EB01-006_p1` en français). Elle est à côté de `code` et `artVariant` : une contrainte unique sur `(code, artVariant)` laisserait passer deux impressions de base, puisque PostgreSQL considère deux `null` comme différents. La colonne `searchName` sert à la recherche `q` : le nom en minuscules, sans accents ni ponctuation (`searchKey` dans [`shared/search.ts`](../shared/search.ts)). L'import la calcule ; elle n'est pas renvoyée par l'API. Il n'y a pas de champ `verified` : il servait à relire les cartes issues de l'OCR, abandonné en v1.

## Champs

Dans l'ordre de l'API et des fichiers : l'impression, la carte, son texte, ce qui est propre à l'impression, puis la provenance. L'API ajoute `id` en tête.

| Champ              | Format                                                                         | Cas particuliers                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `code`             | `OP01-001`, `P-001`, `OP17-DON01`                                              | Les promos ont un numéro sans set (`P-001`). Les DON!! n'ont pas de numéro officiel : `<set>-DON<nn>`.                                                                                                                                                                                                                                                                                                                                            |
| `set`              | `OP-01`, `ST-15`, `PRB-01`, `P`                                                | Tiré du numéro de carte. Une carte d'OP-01 réimprimée dans un PRB reste dans `OP-01`.                                                                                                                                                                                                                                                                                                                                                             |
| `type`             | `Leader`, `Character`, `Event`, `Stage`, `DON`, `Trophy`                       | `DON` : carte DON!!, saisie à la main (voir plus bas), affichée « DON!! » sur le site. `Trophy` : carte trophée d'un tournoi (voir plus bas).                                                                                                                                                                                                                                                                                                     |
| `colors`           | Liste, au moins une                                                            | 170 cartes bicolores, toutes des Leaders.                                                                                                                                                                                                                                                                                                                                                                                                         |
| `cost`             | Entier ≥ 0                                                                     | Absent (`null`) pour les Leaders, obligatoire sinon. Le site affiche « - » pour 43 Events à coût 0 : la normalisation les met à **0**.                                                                                                                                                                                                                                                                                                            |
| `life`             | Entier                                                                         | Leaders seulement (le site le met dans la case « Cost »).                                                                                                                                                                                                                                                                                                                                                                                         |
| `power`, `counter` | Entier ou `null`                                                               | Pas de puissance pour les Events et les Stages ; 1 071 Characters n'ont pas de counter.                                                                                                                                                                                                                                                                                                                                                           |
| `attribute`        | Liste                                                                          | `?` est imprimé sur Imu (OP13-079) et Saint Gunko (OP18-065). Quelques cartes ont deux attributs.                                                                                                                                                                                                                                                                                                                                                 |
| `traits`           | Liste                                                                          | Casse d'origine conservée (noms propres : `SMILE`, `FILM`).                                                                                                                                                                                                                                                                                                                                                                                       |
| `effectText`       | Texte officiel ou `null`                                                       | 438 cartes sans texte (vanilla).                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `effects`          | Une entrée par capacité                                                        | Voir ci-dessous.                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `keywords`         | `Blocker`, `Rush`, `Rush: Character`, `Double Attack`, `Banish`, `Unblockable` | Mots-clés permanents seulement, sans leur texte de rappel. Un mot-clé accordé par un effet (« gains [Rush] ») reste dans le texte de l'effet.                                                                                                                                                                                                                                                                                                     |
| `trigger`          | Texte ou `null`                                                                | Sans le préfixe `[Trigger]`. 384 Characters ont un trigger.                                                                                                                                                                                                                                                                                                                                                                                       |
| `rarity`           | `L C UC R SR SEC P`, ou pour un DON!! `STANDARD GOLD FOIL PROMO`               | Rareté de la carte, la même sur toutes ses impressions : une SP d'une carte SR est `SR`. Un DON!! a pour rareté sa version.                                                                                                                                                                                                                                                                                                                       |
| `specialRarities`  | Liste de `SP TR MANGA`, dans cet ordre                                         | Raretés de l'impression en plus de celle de la carte (affichée « SR / SP »), plusieurs possibles (`OP05-119_p7` est SP et Manga). La liste officielle donne `SP CARD` ou `TR` comme rareté : la normalisation les déplace ici et reprend la rareté de l'impression de base. `MANGA` est posé à la main dans [`data/corrections.json`](../data/corrections.json) (`"fields": { "specialRarities": ["MANGA"] }`). Filtre `rarity=SP` de l'API (ET). |
| `block`            | `"1"` à `"9"` ou `"X"`                                                         | Texte, car certaines cartes affichent `X`. Une impression d'OP-15 n'en a pas.                                                                                                                                                                                                                                                                                                                                                                     |
| `artists`          | Liste                                                                          | Illustrateurs crédités sur l'impression, dans l'ordre imprimé ; liste vide tant qu'ils ne sont pas renseignés. Tenus à la main dans [`data/artists.json`](../data/artists.json) (voir [Illustrateurs](#illustrateurs)). Filtre `artist` de l'API (contient, insensible à la casse).                                                                                                                                                               |
| `obtainedFrom`     | Liste de produits                                                              | Une impression peut venir de plusieurs produits ; une seule n'en indique aucun (ST14-010_r1).                                                                                                                                                                                                                                                                                                                                                     |
| `events`           | Codes d'événement                                                              | Événements dont l'impression est une récompense ou un pack (`CS-2024`) ; liste vide pour la plupart. Tenus sur la carte dans les fichiers de données (voir [Événements](#événements)). Filtre `event` de l'API.                                                                                                                                                                                                                                   |
| `releasedIn`       | Codes de set (calculé)                                                         | Sets où l'impression est sortie hors du set de son numéro, lus à la fin des produits d'`obtainedFrom` (`[EB-05]`, et les deux sets d'un booster combiné `[OP14-EB04]`). Écrit par l'import, non renvoyé par l'API : il sert au filtre `includeReleased`.                                                                                                                                                                                          |
| `source`           | `SCRAPED` ou `MANUAL`                                                          | `MANUAL` pour une carte saisie ou corrigée à la main ; une carte corrigée garde son `sourceUrl`. Pas d'OCR en v1, donc pas de champ `verified`.                                                                                                                                                                                                                                                                                                   |
| `sourceUrl`        | URL https ou `null`                                                            | Lien vers la carte sur la liste officielle. Le site n'a pas de page par carte : c'est une recherche par numéro (`/cardlist/?freewords=OP01-001`), qui affiche l'impression et ses variantes. `null` pour une carte saisie à la main absente du site.                                                                                                                                                                                              |
| `imageUrl`         | URL https absolue                                                              | Sans le paramètre anti-cache `?261124` du site, commun à toutes les images.                                                                                                                                                                                                                                                                                                                                                                       |

## Effets structurés

```json
{
  "timing": "whenAttacking",
  "don": 1,
  "turn": "yours",
  "oncePerTurn": true,
  "text": "K.O. up to 1 of your opponent's Characters with a cost of 3 or less."
}
```

- `timing` : `passive` (aucun tag de déclenchement : effet continu ou déclencheur écrit en toutes lettres), `onPlay`, `whenAttacking`, `activateMain`, `main`, `counter`, `onKO`, `endOfYourTurn`, `onYourOpponentsAttack`, `onBlock`, `trigger`.
- `don`, `turn` (`yours` / `opponents`) et `oncePerTurn` n'apparaissent que s'ils s'appliquent.
- Le site colle parfois deux capacités sur une ligne (`…your Leader.[On Your Opponent's Attack] …`) : elles sont séparées.
- Les options `•` d'un « Choose one: » et le texte de rappel d'un mot-clé accordé restent dans la capacité qui les précède.
- Un nom de carte entre crochets dans le texte (`[Monkey.D.Luffy]`) n'est pas un tag. Un tag inconnu en début de capacité est signalé dans `data/parsed/parse-log.json`.

## Cartes trophées

Les cartes trophées remises aux vainqueurs d'un tournoi (le fruit du Flame-Flame Fruit Coliseum…) ne se jouent pas et n'ont pas de numéro officiel. Elles sont saisies à la main dans [`data/trophy-cards.json`](../data/trophy-cards.json), au format de `data/don-cards.json`, avec le type `Trophy`, la rareté `P` et aucune statistique (ni coût, ni puissance, ni compteur, ni trigger, ni bloc). Elles forment leur propre set, `TR` (« Trophy Cards »), numéroté `TR-001`, `TR-002`… à part des promos (la page des sets le range avec elles, sous « Promos & trophées »), pour ne pas prendre un numéro que Bandai donnerait plus tard à une promo. Les versions d'un même trophée (une par région) sont des variantes : `TR-001_p1`. `npm run normalize` les ajoute au fichier `TR`, `npm run images` télécharge leur image.

## Cartes DON!!

La liste officielle ne contient pas les DON!!. Ils viennent d'une extraction faite à la main (pages Cardmarket enregistrées : un `cards.json` et ses images), que `npm run convert-don -- <dossier>` ([`scripts/convert-don.ts`](../scripts/convert-don.ts)) transforme en [`data/don-cards.json`](../data/don-cards.json) et en images dans `data/images/don/`. Le JSON est versionné ; les images ne le sont pas (comme celles des autres cartes) : sur un nouveau poste ou un serveur, relancer `npm run convert-don` depuis le dossier de l'extraction, à conserver. `npm run normalize` valide ensuite les DON!! et les ajoute au fichier de leur set ; `npm run import` les charge comme les autres cartes (puis `DELETE /api/admin/cache`).

```json
{
  "code": "PRB01-DON15",
  "artVariant": "p2",
  "name": "DON!! (Lucci)",
  "type": "DON",
  "rarity": "STANDARD",
  "language": "JP",
  "colors": [],
  "cost": null,
  "life": null,
  "power": null,
  "counter": null,
  "attribute": [],
  "traits": [],
  "keywords": [],
  "effects": [{ "timing": "passive", "turn": "yours", "text": "+1000" }],
  "trigger": null,
  "effectText": "Your Turn +1000",
  "block": null,
  "imageUrl": null,
  "set": "PRB-01",
  "obtainedFrom": ["PREMIUM BOOSTER -ONE PIECE CARD THE BEST- [PRB-01]"],
  "sourceUrl": null,
  "source": "MANUAL"
}
```

Règles de la conversion :

- **Seulement les DON!! avec image** : une entrée sans image (les deux d'OP18 dans l'extraction actuelle) est écartée.
- **Une carte par visuel** : les entrées au même nom (sans « (V.n) ») et au même set sont les impressions d'un même DON!!, numéroté `<set>-DON<nn>` par ordre alphabétique (`OP17-DON01`…). Ses impressions sont des variantes : l'anglaise d'abord, puis les japonaises et chinoises (`PRB01-DON15`, `_p1`, `_p2`). Un visuel qui n'existe qu'en japonais a sa version japonaise pour base.
- **Langue** (`language`, champ de toutes les cartes, `EN` par défaut) : `JP` pour les sets « -JP » de Cardmarket et les noms « Japan », `CN` pour les noms « Chinese » ; `FR`, `JP` ou `CN` pour les [impressions d'autres langues](#impressions-dautres-langues). La liste montre toutes les impressions, chacune en tuile (badge de langue hors anglais) ; la fiche d'une carte liste ses impressions avec leur version et leur langue.
- **Version** (`rarity`) : par langue, la première impression est `STANDARD` (`PROMO` pour les promos), la suivante `GOLD` (bord doré) ou `FOIL` dans les premium boosters. Une nouvelle version s'ajoute à `DON_RARITIES` dans [`shared/card-values.ts`](../shared/card-values.ts).
- **Set** : le code Cardmarket (`OP17` → `OP-17`, `PRB01-JP` → `PRB-01`, promos `OPPR`, `STP`, `UP`, `DEMO` → `P`), sauf quand le nom en cite un (`EB04 - Egghead` → `EB-04`). `/api/cards?set=OP-17` et `/sets/OP-17` incluent donc les DON!! d'OP-17 ; `type=DON` les isole, `rarity=GOLD` filtre une version.
- **Nom** : `DON!! (<sujet>)`, sans les codes de set (`DON!! (Lucci)`) ; un DON!! de set porte le nom du set (`DON!! (OP-16)`, `DON!! (Promo)`). La recherche `q=lucci` le trouve.
- **Texte** : « Your Turn +1000 », comme imprimé (`effectText`, et un effet structuré `Your Turn` / `+1000`). **Rien d'autre** : pas de couleur, de stat, d'attribut, de trait, de mot-clé, de trigger ni de bloc ; le schéma le vérifie. Tous les champs restent présents dans l'API, vides (`null` ou `[]`). `source` vaut `MANUAL` : l'import ne les écrase jamais.
- **Images** : `data/images/don/<langue>/<SET>/<id>.webp` (par exemple `en/OP01/OP01-DON01.webp`, `jp/OP01/OP01-DON01_p1.webp`), réencodées en WebP par le script quel que soit le format de l'extraction (qui nomme des PNG `.jpg`), servies par `/images/don/<langue>/<id>` ([`server/routes/images/don/[lang]/[id].get.ts`](../server/routes/images/don/%5Blang%5D/%5Bid%5D.get.ts)). Elles font 251 × 351 et viennent de Cardmarket ; certaines montrent une impression française.

## Impressions d'autres langues

Certaines TR ne sortent que dans une langue : le site français, le japonais (repris par les sites Asie) et le chinois en listent qui manquent à la liste anglaise (le coréen n'en a aucune). Elles sont tenues à la main dans [`data/foreign-prints.json`](../data/foreign-prints.json), versionné : une entrée par impression, avec seulement ce qui la distingue.

```json
{
  "id": "OP06-118_p2-FR",
  "rarity": "TR",
  "obtainedFrom": ["-A FIST OF DIVINE SPEED- [OP-11]"],
  "imageUrl": "https://fr.onepiece-cardgame.com/images/cardlist/card/OP06-118_p2.webp",
  "sourceUrl": "https://fr.onepiece-cardgame.com/cardlist/?freewords=OP06-118"
}
```

- **Identifiant** : celui du site de la langue, suivi de la langue (`-FR`, `-JP`, `-CN`). Chaque site numérote ses impressions à sa façon : `OP06-118_p2` est le Zoro manga en anglais et une TR en français, d'où le suffixe, qui ne peut pas rencontrer un identifiant anglais. Le site chinois écrit `OP18-092_01` (→ `OP18-092_p1-CN`) ou rien du tout : le numéro est alors celui du nom de son image (`EB02-026_02.png` → `EB02-026_p2-CN`), `p1` sans numéro. Le site affiche ensuite la série de la langue renumérotée (`EB02-026_p1-CN`).
- **Le reste** (nom anglais, effet, stats, traits…) est copié par `npm run normalize` de l'impression de base du même numéro, corrections comprises ; `language` vient du suffixe, `source` vaut `MANUAL`. L'impression rejoint le set de son numéro, et `obtainedFrom` (le nom anglais du booster où elle sort, `OPC-11` chinois → `OP-11`) donne `releasedIn`.
- **Images** : PNG pour les sites japonais et chinois, WebP pour le français, toutes réencodées en WebP de 600 px comme les autres (`OP06-118_p2-FR.webp`).
- Une entrée invalide, en double, déjà présente dans la liste ou sans impression de base est signalée (`invalid foreign print`) et fait échouer la commande.

## Impressions hors liste

La liste anglaise ne contient pas les promos (Judge Packs, Regionals, Championship, Illustration Box…), les cartes à tampon des avant-premières (« Release Event », « Pre-Release ») ni certains decks. Ces impressions sont reprises de TCGplayer dans [`data/extra-prints.json`](../data/extra-prints.json), versionné, sur le modèle des impressions d'autres langues :

```json
{
  "id": "OP15-079_r1",
  "specialRarities": [],
  "obtainedFrom": ["OP15-EB04: Adventure on Kami's Island Release Event Cards"],
  "artists": ["Tanaka Kenichi"],
  "imageUrl": "https://tcgplayer-cdn.tcgplayer.com/product/686406_in_1000x1000.jpg",
  "sourceUrl": "https://www.tcgplayer.com/product/686406"
}
```

- **Identifiant** : numéro et variante, sans langue (la carte est anglaise) : `_r` pour la même illustration qu'une impression existante avec un tampon ou une autre finition, `_p` pour une autre illustration, numérotés après les variantes de la liste. Ce n'est qu'une clé d'entrée : le site affiche notre numérotation, qui les range après les impressions de la liste. Un futur identifiant officiel identique ferait échouer `npm run normalize` (`already a print of the list`) : il faudra alors changer le numéro de l'entrée.
- **Le reste** est copié de l'impression de base comme pour les autres langues ; `artists` et `obtainedFrom` (le produit TCGplayer) sont propres à l'entrée, `language` vaut `EN`, `source` `MANUAL`.
- **Images** : `npm run images` les télécharge depuis TCGplayer et rend leurs coins transparents (TCGplayer les remplit de blanc), avec l'arrondi des images officielles. Le lien de la fiche mène à TCGplayer.
- Le rapprochement avec nos impressions (comparaison des images) et les cas à vérifier à la main sont dans [extra-prints-review.md](extra-prints-review.md).

Une carte dont la liste n'a aucune impression (un nouveau numéro, comme les promos de l'Event Pack Vol. 9) n'a pas d'impression de base à copier : elle est saisie en entier dans [`data/extra-cards.json`](../data/extra-cards.json), versionné, d'après sa fiche TCGplayer. Ses champs sont ceux d'une carte lue sur la liste (`code`, `name`, `type`, `rarity`, `colors`, `cost`, `life`, `power`, `counter`, `attribute`, `traits`, `effectText` sans texte de rappel, une capacité par ligne, `trigger`, `block`, `set`, `obtainedFrom`), plus `artists`, `imageUrl` et `sourceUrl`. `npm run normalize` en déduit les mots-clés et les effets, l'ajoute aux cartes de son set avant la normalisation, puis la valide comme les autres ; elle est `MANUAL` et porte aussi le tag `TESTING`. Un numéro que la liste contient déjà fait échouer la normalisation : il faut alors retirer l'entrée.

## Événements

Une saison de championnat est un **événement**, pas un set : ses récompenses (régionaux, finales, trophées) et ses packs (Event Pack, Celebration Pack…) restent dans le set de leur numéro (`OP07-109_p6` est dans `OP-07`), et sont en plus liés à l'événement. Une série de tournois en est un aussi : ses Tournament Packs, ses récompenses de boutique… Événements actuels :

- saisons de championnat : `CS-2023`, `CS-2024`, `CS-25-26-S1`, `CS-25-26-S2`, `CS-26-27-S1`, `CS-26-27-S2`, affichées par leurs années et leur saison (« 2025-2026 », « Saison 1 ») ;
- séries de tournois : `SP` (Store Prizes : Tournament Packs, Store Championships, Store Tournaments), `FFC` (Flame-Flame Fruit Coliseum), `AT-1`, `AT-2`, `AT-3` (Anniversary Tournaments), `TC` (Treasure Cups), affichées par leur nom.

La page des sets les regroupe sous « Championnats & tournois », les saisons d'abord.

- [`data/events.json`](../data/events.json), versionné, donne le code, le nom (`Championship -25-26 Season 1-`, au format des noms officiels), les dates (`startDate`, `endDate`, finales régionales comprises, absentes tant que le site officiel ne les publie pas en texte), le lieu (`location`, absent pour une saison jouée en plusieurs lieux) et l'affiche officielle de chaque événement, et ses `packs` facultatifs : `{ "name", "from" }`, un onglet par pack sur sa page, qui regroupe ses cartes dont `obtainedFrom` cite un des noms de `from` (le pack et son pack de vainqueur) ; son état (à venir, en cours, terminé) n'est pas stocké : l'API le calcule depuis les dates ; `crop` (`largeur:hauteur:x:y`, ffmpeg) retire son cadre. `npm run set-images` télécharge l'affiche dans `data/images/events/` (`/images/events/CS-2024.webp`).
- **Les événements d'une carte** sont écrits sur la carte : `"events": ["CS-2024"]` dans son entrée de `data/extra-prints.json` ou de `data/extra-cards.json`, et une correction `{ "events": ["CS-2024"] }` dans `data/corrections.json` pour une carte de la liste officielle (les Event Packs). Une impression ajoutée ne reprend jamais les événements de son impression de base.
- `npm run normalize` échoue sur un code absent de `data/events.json` : une faute de frappe ne crée pas d'événement.
- `npm run import` écrit les événements du fichier puis les lie aux cartes qui portent leur code : un tag retiré d'un fichier est retiré en base. Un événement retiré du fichier est gardé, comme tout ce que l'import ne supprime pas.

Un nouvel événement s'ajoute dans `data/events.json` (le code suit `CS-AAAA` ou `CS-AA-AA-Sn` pour une saison, des majuscules pour une série : `SP`, `AT-1` ; l'affiche est facultative), puis ses cartes reçoivent son code.

## Corrections manuelles

La liste officielle contient quelques erreurs. Elles sont corrigées dans [`data/corrections.json`](../data/corrections.json), versionné, et appliquées par `npm run normalize` :

```json
{
  "code": "ST11-005",
  "artVariant": null,
  "fields": { "traits": ["Music", "FILM"] },
  "reason": "Untranslated Japanese trait on the official English list."
}
```

- Une correction vise une seule impression ; la carte corrigée passe en `source: "MANUAL"` et reste validée par le schéma.
- Une correction qui ne correspond à aucune carte, ou qui nomme un champ inconnu, fait échouer la normalisation.

Corrections actuelles :

| Impression    | Erreur sur le site                                                   | Correction                     |
| ------------- | -------------------------------------------------------------------- | ------------------------------ |
| `ST11-005`    | Trait japonais `音楽` (ses variantes p1 et p2 : `Music`)             | `traits: ["Music", "FILM"]`    |
| `EB01-023_p1` | 8000 de puissance et 1000 de counter, seule de ses trois impressions | `power: 6000`, `counter: null` |

## Illustrateurs

La liste officielle ne donne pas les illustrateurs. Ils sont tenus à la main dans [`data/artists.json`](../data/artists.json), versionné, par identifiant d'impression, dans l'ordre imprimé :

```json
{
  "EB02-004": ["Masahiro Shimanuki", "Takashi Tokushige"],
  "OP03-084": ["Misa Tsutsui"]
}
```

`npm run normalize` les ajoute aux cartes ; une impression absente du fichier garde une liste vide. Ils ne passent pas par `corrections.json` : ce ne sont pas des corrections de la liste officielle, et la carte reste `SCRAPED`. Un identifiant qui ne correspond à aucune carte est signalé (`unmatched artists`) et fait échouer la commande, comme une correction mal ciblée.

Ne les saisissez pas directement en base ni dans `data/normalized/` : `npm run normalize` reconstruit ce dossier, puis `npm run import` remet en base ce qu'il contient.

## Faire évoluer le format

Un nouveau set peut apporter une nouvelle rareté, un nouveau mot-clé ou un nouveau tag d'effet. Dans ce cas, la normalisation rejette les cartes concernées ou le parseur signale un tag inconnu. Il faut alors ajouter la valeur aux listes de `shared/schemas/card.ts`, et au tableau des tags de `scripts/effects.ts` pour un tag d'effet.

## Import en base

`npm run import` lit `data/normalized/`, revalide chaque carte avec le schéma, puis écrit set par set dans une transaction :

- un set est créé ou mis à jour avec son nom de produit (lu dans la page d'accueil en cache) ;
- une carte absente est créée, une carte modifiée est mise à jour, une carte identique n'est pas touchée : relancer l'import ne change rien ;
- une carte `MANUAL` en base n'est jamais écrasée par une version `SCRAPED` (une correction faite en base est conservée), mais une carte `MANUAL` venue de `data/corrections.json` la met à jour ;
- aucune carte n'est supprimée.

## Banlist

[`data/banlist.json`](../data/banlist.json) tient la liste officielle des restrictions, à la main, d'après les annonces du site officiel (lien `sourceUrl` sur chaque entrée). `npm run banlist` la valide avec `shared/schemas/banlist.ts` puis remplace toute la table `Restriction` dans une transaction : le fichier fait foi.

- `kind` : `BANNED` (interdite dans un deck), `RESTRICTED` (au plus `maxCopies` exemplaires ; aucune carte aujourd'hui) ou `PAIR` (les deux cartes de `cardCodes` ne peuvent pas être dans le même deck). Une carte liée à plusieurs autres donne une paire par entrée.
- `cardCodes` : numéros de carte, sans suffixe de variante : la restriction vaut pour toutes les impressions.
- `effectiveFrom` : date d'entrée en vigueur anglaise (globale) ; `liftedAt` : date de levée, absente tant que la restriction s'applique. Les entrées levées restent pour l'historique.

À chaque nouvelle annonce : ajouter les entrées, renseigner `liftedAt` sur celles qui sont levées, puis relancer `npm run banlist`.

## Produits

[`data/products.json`](../data/products.json) liste, à la main, les produits qui contiennent des boosters de sets existants, d'après la [liste officielle des produits](https://en.onepiece-cardgame.com/products/) : double packs, illustration boxes, tins et coffrets de boosters. Le site anglais ne vend pas de display à part : il n'y en a donc pas. `npm run products` valide le fichier avec `shared/schemas/product.ts`, remplace toute la table `Product` dans une transaction (un code de set inconnu fait échouer le chargement), puis télécharge l'image des produits qui n'en ont pas encore dans `data/images/products/` (`NUXT_PRODUCT_IMAGES_DIR`), servie à `/images/products/`. Comme celles des sets (`npm run set-images`), elle est réencodée en WebP de 600 px au plus, sans ses métadonnées.

- `slug` : nom de fichier de la page officielle (`dp01`, `ib-ex01`) ;
- `sets` : tous les sets dont le produit contient des boosters ; une boîte qui en couvre plusieurs apparaît sur la page de chacun ;
- `contents` : contenu en français ; `price` : prix conseillé tel que publié ;
- `imageUrl` : photo du produit sur la page officielle, en `.webp` (`img_item01.webp`, sous `renewal/images/products/…` ou `onepiececg/bccard/en/product(s)/…`). Les pages récentes (`products/dp11.html`…) chargent leurs images en différé : l'URL est dans l'attribut `data-src` de la première image `img_item01`, pas dans `src`. Un produit sans `imageUrl` s'affiche sans image ; relancer le script télécharge celles ajoutées depuis.

Les réponses de l'API sont gardées une heure en cache partagé : après un chargement, `DELETE /api/admin/cache` les rafraîchit tout de suite.

## Rapport d'import

Chaque `npm run import` se termine par un rapport, affiché dans la console et enregistré dans `data/reports/import-<date>.json` :

- **compteurs** : cartes créées, mises à jour, inchangées, conservées `MANUAL`, et rejetées à la dernière normalisation (`data/rejects/`) ;
- **cartes `MANUAL`** en base, avec la raison de `data/corrections.json`, ou « edited in the database » pour une carte modifiée directement en base ;
- **écarts entre impressions d'un même numéro** sur les champs de jeu (type, couleurs, coût, vie, puissance, counter), avec la valeur de chaque impression. C'est ce contrôle qui a révélé l'erreur d'EB01-023_p1 : un écart signale le plus souvent une erreur de la liste officielle, à corriger dans `data/corrections.json`.

## Jeu de données de test

[`test/fixtures/normalized/`](../test/fixtures/normalized/) contient 12 vraies impressions réparties sur 5 sets, au format de `data/normalized/`, avec leur [`corrections.json`](../test/fixtures/corrections.json). Elles couvrent les cas particuliers :

| Impression(s)             | Cas                                         |
| ------------------------- | ------------------------------------------- |
| `OP01-001`, `OP01-001_p1` | Leader et sa variante parallèle             |
| `OP01-006`, `OP01-006_r1` | Réimpression                                |
| `OP01-037`                | Character avec counter et trigger           |
| `OP02-068`                | Event à coût 0 (« - » sur le site)          |
| `OP02-024`                | Stage                                       |
| `EB01-023`, `_p1`, `_p2`  | Variante corrigée à la main (`MANUAL`)      |
| `ST11-005`                | Carte de base corrigée à la main (`MANUAL`) |
| `P-001`                   | Promo                                       |

Les tests `db` ([`test/db/`](../test/db/)) chargent ce jeu dans une base séparée, `TEST_DATABASE_URL` (voir `.env.example`), jamais dans la base de développement : `loadFixtures()` vide la base puis lance le vrai import. La base est créée et migrée au lancement des tests ; en local, seul le conteneur Docker doit tourner. La CI démarre un service PostgreSQL pour ces tests.

## Images

Le site officiel sert ses images avec `Cross-Origin-Resource-Policy: same-site` : les navigateurs refusent de les afficher sur un autre domaine. Punk-Records les télécharge donc et les sert lui-même, sans service externe.

- `npm run images` (ou `npm run images -- OP-01` pour certains sets) télécharge depuis `imageUrl` les images absentes du dossier, une toutes les 2 secondes, sous le nom de l'impression (`OP01-001.webp`, `OP01-001_p1.webp`) : le PNG du site officiel, ou le WebP du site français, est réencodé en WebP de 600 px (ffmpeg requis, [`scripts/webp.ts`](../scripts/webp.ts)). L'URL de chaque image est notée dans `sources.json`, à côté des images : une image dont l'impression a changé d'URL (renumérotation) est retéléchargée. Un passage complet prend un peu moins de 3 heures ; les suivants ne récupèrent que les nouvelles cartes.
- Le dossier est `NUXT_IMAGES_DIR` (par défaut `data/images/cards`, ignoré par git), rangé par langue puis par set : `<langue>/<SET>/<id>.webp`, par exemple `en/OP01/OP01-001_p1.webp` ou `fr/OP06/OP06-118_p1-FR.webp` (`imageFile` dans [`shared/card-values.ts`](../shared/card-values.ts)). La langue est celle du print en base (`language`). Environ 600 Mo pour toutes les impressions (115 Ko en moyenne). En production, c'est un volume persistant ; il n'a pas besoin de sauvegarde, puisque le script peut tout retélécharger.
- `npm run convert-webp` encode en WebP les images téléchargées avant le passage au WebP ([`scripts/webp.ts`](../scripts/webp.ts), ffmpeg requis) : une seule taille par carte, `<id>.webp` en 600 px à côté de sa source, dans tous les sous-dossiers (qualité 80, ~115 Ko au lieu de ~340 Ko en PNG) ; les DON!! gardent leur taille. Une seconde taille pour les grilles a été écartée : sur mobile et sur écran haute densité, le navigateur prendrait de toute façon le 600 px. Le ré-encodage retire les métadonnées (EXIF, ICC) et refuse un fichier qui n'est pas une image. Les PNG et JPEG d'origine sont gardés ; ce qui est déjà converti est sauté, le script peut donc être relancé. Un passage complet prend une à deux minutes.
- Le site sert uniquement ces WebP, sur `/images/cards/<langue>/<id>.webp` ([`server/routes/images/cards/[lang]/[file].get.ts`](../server/routes/images/cards/%5Blang%5D/%5Bfile%5D.get.ts)), la langue en minuscules (`en`, `fr`, `jp`, `cn`), avec un cache navigateur de 30 jours. Une image absente répond 404 et la page affiche « Image indisponible ».
- Les images de la liste officielle portent un filigrane « SAMPLE ».
- Les sleeves (`npm run scrape-sleeves`, dossier `data/images/sleeves`, 600×838 en WebP, recadrées et redressées si elles sont couchées) : les pages récentes montrent chaque design à part (`img_item02`…, ou `img.webp` / `img_item01` pour une sleeve vendue seule). Les pages anciennes (sleeve001 à 027) n'ont qu'une bannière où chaque sleeve fait 200 px de large, trop petite : leurs images viennent de [`data/sleeve-art.json`](../data/sleeve-art.json) (slug → adresse d'une photo produit relevée à la main chez un revendeur : TCGplayer, Japan Figure, Totalcards, Jumpichiban). Une sleeve encore sans image est listée dans `data/reports/sleeves-missing-art.json`.

## Export complet

`npm run export-all` ([`scripts/export-all.ts`](../scripts/export-all.ts)) sauvegarde la base, et les images si on le demande, dans `data/exported-data/<aaaammjj>/` (ignoré par git ; `-2`, `-3`… pour un second export le même jour) :

- `cards-data/<SET>.json` : les cartes de la base, une liste par set, au format de `data/normalized` (sans les colonnes propres à la base : `id`, `setId`, `searchName`, `releasedIn`, dates), triées par identifiant. Juste après un import, ces fichiers sont identiques à `data/normalized`.
- `cards-data/sets.json`, `products.json`, `banlist.json`, `sleeves.json` : les autres tables, dates au format `aaaa-mm-jj`, produits avec les codes de leurs sets.
- `images/cards`, `don`, `sets`, `products`, `sleeves`, avec `npm run export-all -- --images` seulement : une copie des dossiers d'images du serveur (`NUXT_IMAGES_DIR`… comme dans `nuxt.config.ts`, par défaut `data/images/*`) ; un dossier absent est signalé et sauté. Avec toutes les images, l'export pèse un peu moins de 2 Go.
