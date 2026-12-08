# LOOSE LIPS — Roadmap

> Jeu quotidien communautaire pour Reddit (Devvit).
> **Chaque jour, un membre de la communauté enferme anonymement un secret dans une malle et choisit le code. Tout le monde a 90 secondes pour le craquer. Ceux qui réussissent découvrent le secret et en débattent dans les commentaires.**

---

## 0. Consignes pour l'agent de développement (à lire en premier)

Tu développes ce jeu de A à Z en suivant ce document.

1. **Suis cette roadmap à la lettre.** Ne pose aucune question à l'utilisateur. Toutes les décisions sont prises ici.
2. **Si un détail n'est pas précisé**, choisis l'option la plus simple qui reste cohérente avec ce document, puis note ce choix en une ligne dans `DECISIONS.md` à la racine du projet. Ne t'arrête pas pour demander.
3. **Aucun emoji nulle part** : ni dans le code source, ni dans les commentaires, ni dans les textes de l'interface, ni dans les messages de commit, ni dans les logs, ni dans les données. Les symboles du jeu sont des **icônes SVG** (§3.1).
4. **Qualité professionnelle** :
   - TypeScript strict, aucun `any`.
   - Code découpé en petits composants et modules lisibles, noms explicites en anglais.
   - Tests unitaires sur toutes les règles du jeu (`src/shared/rules.ts`).
   - Pas de code mort, pas de `console.log` oublié.
5. **Design épuré**, mais **garde en tête que c'est un jeu** : chaque action doit être agréable, réactive et animée (§12.5). Un écran sans retour visuel est un bug.
6. **Ne contourne jamais les règles de sécurité** (§9) ni les règles d'anonymat (§8), même pour aller plus vite.
7. **Respecte l'ordre du planning** (§18) et les priorités du MVP (§19).
8. **Seule exception à l'autonomie** : les actions qui demandent le compte Reddit de l'utilisateur (`devvit login`, création du subreddit de test, publication de l'app). Prépare tout, puis termine en listant les commandes exactes qu'il devra lancer lui-même.

---

## 1. Identité

| Élément | Valeur |
|---|---|
| Nom | **LOOSE LIPS**, expression anglaise qui désigne quelqu'un qui ne sait pas garder un secret. Dans le jeu, la malle « délie les langues ». |
| Identifiant technique de l'app Devvit | `loose-lips-vault` (déjà défini dans `devvit.json`). Ne jamais le modifier. Cet identifiant n'apparaît jamais dans l'interface : le nom affiché reste **LOOSE LIPS**. |
| Slogan | **Crack the code. Spill the secret.** |
| Logo | Le nom en Unbounded 800, majuscules. Les deux « O » de LOOSE sont remplacés par deux petits cadenas stylisés (SVG), l'un fermé, l'autre ouvert. |
| Langue de l'interface | **Anglais** (public Reddit international, jury du hackathon) |
| Objet central | Une **malle** (chest) fermée par un cadenas à 5 emplacements |
| Ton | Mystérieux, complice, bienveillant. Jamais méchant envers les auteurs. |

---

## 2. Les trois boucles

| Boucle | Durée | Contenu |
|---|---|---|
| **Boucle principale** | 5 à 10 s | Composer 5 caractères → valider → lire les indices → déduire |
| **Boucle de session** | 2 à 3 min | Partie de 90 s → cinématique d'ouverture → lecture du secret → réaction → résultat |
| **Boucle de retour** | Chaque jour | Nouvelle malle, nouveau secret, streak, classement, et peut-être *ton* secret dans la malle de demain |

**Le twist** : le code n'est pas tiré au hasard. **C'est l'auteur anonyme du secret qui choisit le code de sa malle.** Le joueur force le cadenas posé par quelqu'un de la communauté.

---

## 3. Le puzzle

### 3.1 L'alphabet (20 caractères fixes)

Les 8 symboles sont des **icônes SVG de la bibliothèque Lucide** (`lucide-react`, licence ISC), jamais des emojis. Avantages : rendu identique sur iOS, Android et desktop, couleur contrôlée par le thème, aspect professionnel.

| Type | Identifiants (utilisés dans le code et les données) | Rendu |
|---|---|---|
| Symboles (8) | `KEY` `FLAME` `MOON` `MASK` `GEM` `CLOVER` `ROCKET` `CROWN` | Icônes Lucide : `Key`, `Flame`, `Moon`, `Drama`, `Gem`, `Clover`, `Rocket`, `Crown` |
| Lettres (6) | `A` `C` `D` `F` `K` `M` | Police d'affichage, majuscules |
| Chiffres (6) | `2` `3` `5` `7` `8` `9` | Police d'affichage |

- Si une icône n'existe pas dans la version installée de Lucide, prendre l'icône Lucide la plus proche et le noter dans `DECISIONS.md`.
- Un code est toujours un **tableau d'identifiants** (`SymbolId[]`), par exemple `["C", "A", "KEY", "8", "7"]`.
- Aucun caractère confondable (`O`/`0`, `I`/`1`, `S`/`5`, `B`/`8`, `6`/`9`).

```ts
// src/shared/alphabet.ts
export const SYMBOLS = ['KEY', 'FLAME', 'MOON', 'MASK', 'GEM', 'CLOVER', 'ROCKET', 'CROWN'] as const;
export const LETTERS = ['A', 'C', 'D', 'F', 'K', 'M'] as const;
export const DIGITS = ['2', '3', '5', '7', '8', '9'] as const;
export const ALPHABET = [...SYMBOLS, ...LETTERS, ...DIGITS] as const;
export type SymbolId = (typeof ALPHABET)[number];
```

### 3.2 Règles
- Exactement 5 caractères, **sans répétition**, **l'ordre compte** : 1 860 480 combinaisons possibles.
- Après chaque tentative, deux indices :
  - **Bien placé** : caractère du code, à la bonne position.
  - **Mal placé** : caractère du code, mais à une autre position.
- Les caractères absents ne sont pas comptés. Le jeu ne dit jamais **lesquels** sont bien ou mal placés : seulement combien.
- Une tentative invalide (moins de 5 caractères, doublon) est refusée avec une petite secousse des emplacements et n'est pas comptée.

### 3.3 Couleurs des indices (règle fixe)

| Indice | Couleur | Forme (pour les daltoniens) |
|---|---|---|
| **Bien placé** | **Vert** `#4ADE80` | Rond plein ● |
| **Mal placé** | **Orange** `#FF9F1C` | Rond creux ○ |

Ces deux couleurs servent **uniquement** aux indices et aux effets qui y sont liés (lueur du cadenas, particules). Le reste de l'interface utilise le thème violet (§12.2).

Chaque ligne de l'historique affiche la tentative (5 caractères), puis les ronds verts, puis les ronds orange. Exemple : 2 bien placés et 1 mal placé → `● ● ○`.

### 3.4 Indice de composition (toujours affiché)
Au début de la partie, sous le cadenas : **« 2 SYMBOLS · 2 LETTERS · 1 DIGIT »**, sous forme de trois petites pastilles (icône générique + nombre).

Raison : sans cet indice, trouver un code parmi 1,86 million en 90 s est presque impossible.

### 3.5 Aides à la déduction
- Appui long sur une touche : elle est **barrée** et grisée (« je pense qu'il n'y est pas »). Purement visuel.
- Historique des tentatives toujours visible, la plus récente en haut.

### 3.6 Première partie (onboarding)
- Le joueur doit comprendre en moins de 5 secondes, sans lire de pavé.
- **Malle d'entraînement** à la toute première visite : code de 3 caractères, sans timer, avec une main animée qui montre comment taper et valider, puis comment lire un rond vert et un rond orange. Elle ne compte pas pour le classement.
- Ensuite, la vraie malle du jour.

### 3.7 Fin de partie
- **Victoire** : code trouvé avant la fin du temps → cinématique d'ouverture (§5.2).
- **Échec** : temps écoulé → la malle se verrouille, la solution s'affiche caractère par caractère, puis le secret est quand même révélé avec l'étiquette **« FORCED OPEN »** et un score de 0. (La discussion Reddit le dévoilerait de toute façon.)
- **Une seule partie par jour** et par joueur.

---

## 4. Règle des majuscules

- Toutes les lettres du jeu sont en **majuscules**.
- Le code est **toujours saisi avec le clavier du jeu** (les 20 touches), que ce soit pour jouer ou pour poser son propre code. Aucune saisie au clavier du téléphone, donc aucune minuscule possible.
- Le serveur **normalise** quand même chaque code reçu (`toUpperCase()` sur les lettres) et refuse tout identifiant hors alphabet.
- Interface : titres, boutons, catégories, labels et touches en majuscules (`text-transform: uppercase`).
- **Texte des secrets** : stocké tel que l'auteur l'a écrit, affiché en casse normale pour rester lisible. Seul le titre du jour (« TODAY'S CONFESSION ») est en majuscules.

---

## 5. La malle 3D et la cinématique

### 5.1 Trouver les assets (à faire par l'agent au jour 2)
L'agent **va chercher lui-même** :
1. **Le modèle 3D de la malle** : recherche « chest » ou « treasure chest ».
2. **Une environment map (HDRI)** pour l'éclairage et les reflets : recherche un HDRI de studio ou d'intérieur sombre.

Sources autorisées, dans cet ordre :

| Site | Licence | Pour |
|---|---|---|
| Poly Haven (polyhaven.com) | CC0 | Malle réaliste, HDRI |
| Kenney (kenney.nl) | CC0 | Malle low-poly |
| Quaternius (quaternius.com) | CC0 | Malle low-poly |
| Poly Pizza (poly.pizza) | CC0 ou CC-BY selon le modèle | Malle low-poly |

Critères :
- Licence **CC0 de préférence**. Si CC-BY : créditer l'auteur dans un écran « Credits » et dans `CREDITS.md`.
- Format **glTF/GLB**.
- **Couvercle séparé du corps** (sinon, le séparer dans Blender ou choisir un autre modèle).
- Style cohérent avec une interface épurée : low-poly propre ou réaliste sobre, pas de modèle chargé de détails.
- Poids final : **moins de 2 Mo** pour la malle (compression avec `gltf-transform` + Draco ou Meshopt), HDRI en résolution 1K.
- Noter la source, l'auteur et la licence de chaque asset dans `CREDITS.md`.

### 5.2 Pendant la partie
- La malle est au centre, fermée, éclairée par une lumière douce violette. Elle tourne très lentement sur elle-même.
- Un cadenas à 5 emplacements est posé sur la façade ; les emplacements se remplissent quand le joueur tape.
- **Chaque tentative fait réagir la malle** :
  - Au moins un bien placé → clics du cadenas et lueur **verte**.
  - Seulement des mal placés → lueur **orange**.
  - Rien de bon → la malle tressaute (petit *shake*).
  - Moins de 10 s restantes → la lumière ambiante vire au rouge, le battement du timer accélère.

### 5.3 Cinématique de victoire (environ 3 s, bouton « SKIP »)
| Temps | Plan |
|---|---|
| 0,0 s | Les 5 emplacements du cadenas s'allument un par un en vert, son « clac » |
| 0,6 s | La caméra s'approche de la malle (ease-out), léger *screen shake* |
| 1,0 s | Le couvercle s'ouvre (rotation sur la charnière), un faisceau de lumière lavande sort de la malle |
| 1,6 s | Particules lumineuses aux couleurs du thème |
| 2,0 s | **Le secret sort de la malle** : une carte monte, pivote vers le joueur et grandit jusqu'à remplir l'écran |
| 2,8 s | La carte devient l'écran de lecture (HTML) : catégorie + texte |

### 5.4 Échec
- La malle se verrouille avec un bruit sourd, le cadenas devient rouge.
- La solution s'affiche caractère par caractère.
- Le secret s'affiche ensuite avec l'étiquette « FORCED OPEN ».

### 5.5 Contraintes techniques
- Animation pilotée dans le code (rotation du couvercle, caméra), pas dans le fichier : plus facile à régler.
- La carte du secret est un **élément HTML superposé**, pas du texte 3D : plus net, accessible et stylable en CSS.
- L'aperçu dans le fil Reddit est **léger et sans 3D** ; la scène 3D se charge seulement quand le joueur ouvre le jeu.
- **Plan B** : si la 3D n'est pas stable sur mobile à la fin du jour 2, basculer sur une malle en 2.5D CSS (mêmes étapes de cinématique) et le noter dans `DECISIONS.md`.

---

## 6. Ce qu'il y a dans la malle

### 6.1 Catégories officielles
| Catégorie | Titre du jour | Réactions |
|---|---|---|
| **Unpopular Opinion** | TODAY'S OPINION | Agree · Disagree · Controversial |
| **Confession** | TODAY'S CONFESSION | I get it · No way · Same |
| **We Listen and We Don't Judge** | TODAY'S NO-JUDGMENT ZONE | Same · Respect · Tell me more |
| **Secret** | TODAY'S SECRET | Wow · Can't believe it · Same |
| **Anecdote** | TODAY'S STORY | Wow · No way · Same |

Chaque catégorie a une icône Lucide (par exemple `MessageSquareWarning`, `Lock`, `Ear`, `EyeOff`, `BookOpen`).

### 6.2 Catégories créées par les joueurs
- Un joueur peut proposer **sa propre catégorie** en déposant son secret, par exemple « Hot Take », « Red Flag », « Worst Date », « Word of the Day ».
- Le titre du jour s'adapte : « TODAY'S HOT TAKE », « TODAY'S RED FLAG »...
- Règles :
  - Nom de 3 à 24 caractères, lettres, chiffres et espaces uniquement, affiché en majuscules.
  - Une icône choisie dans une liste de 12 icônes Lucide.
  - Réactions génériques : Love it · Disagree · Same.
  - **Validée par les modérateurs** avant sa première utilisation, puis proposée aux autres contributeurs.
  - Une catégorie non utilisée depuis 30 jours n'est plus proposée.

### 6.3 Commenter le secret dans le jeu

Quelle que soit la catégorie (officielle ou créée par un joueur), les joueurs peuvent **commenter le secret directement dans le jeu**, sous la carte, sans quitter l'écran.

**Qui peut commenter**
- Uniquement les joueurs qui ont **terminé la partie du jour** (réussie ou « FORCED OPEN »). Ceux qui n'ont pas joué ne voient ni le secret ni les commentaires.

**Le champ de saisie (composant maison `CommentInput`)**
- Un seul champ arrondi (rayon 12 px), fond `--color-surface`, **sans bordure ni bande décorative**, placeholder « Say something... ».
- Au focus : un anneau lavande fin (`--color-accent`, 2 px).
- Le champ s'agrandit automatiquement jusqu'à 4 lignes.
- Compteur discret « 0/280 » qui apparaît à partir de 200 caractères et passe en rouge au-delà de 280.
- Bouton d'envoi rond à droite (icône Lucide `ArrowUp`), lavande, désactivé tant que le champ est vide.
- À l'envoi : le commentaire apparaît immédiatement en haut de la liste avec une petite animation d'entrée, le champ se vide.
- Sur mobile, le champ reste collé en bas de l'écran au-dessus du clavier du téléphone.

**La liste des commentaires**
- Pseudo Reddit du commentateur, temps écoulé (« 3m »), texte, bouton « like » (icône `Heart`) avec compteur.
- Tri : « TOP » (les plus likés) par défaut, ou « NEW ».
- Bouton « REPORT » discret sur chaque commentaire.
- Aucun badge « auteur » : rien n'indique si un commentateur est l'auteur du secret (§8).

**Publication sur Reddit**
- Objectif : chaque commentaire du jeu est aussi publié comme **vrai commentaire Reddit** sous le post du jour, au nom du joueur, pour que la discussion vive sur Reddit.
- L'agent vérifie dans la documentation Devvit si l'app peut publier un commentaire au nom du joueur (par exemple `submitComment` avec `runAs: 'USER'`). Si c'est possible, il l'utilise.
- Sinon, les commentaires sont stockés uniquement dans Redis et affichés dans le jeu, avec un lien « VIEW ON REDDIT » vers le fil natif. Ce choix est noté dans `DECISIONS.md`. Dans les deux cas, l'expérience dans le jeu est identique.

**Règles des commentaires**
- 1 à 280 caractères.
- Filtres automatiques : code du jour (anti-spoiler), liens, e-mails, numéros de téléphone, mentions `u/...` (pour qu'on ne puisse pas « accuser » quelqu'un d'être l'auteur).
- 1 commentaire toutes les 30 s, 10 commentaires maximum par joueur et par jour.
- Au-delà de 3 signalements, le commentaire est masqué jusqu'à la décision d'un modérateur.

---

## 7. Déposer son propre secret

### 7.1 Parcours (écran « FILL A VAULT »)
1. **Catégorie** : officielle, déjà créée, ou « + CREATE MY CATEGORY ».
2. **Texte** : de 20 à 400 caractères, avec un compteur.
3. **Code** : composé avec le clavier du jeu (5 caractères, sans répétition).
4. **Aperçu** : la carte telle qu'elle sortira de la malle.
5. **Règles** à cocher : « It's about me, not someone else », « No names, usernames, links or personal details », « Nothing hateful, illegal or explicit ».
6. **Envoi** → « Your vault is in the queue. You'll be notified if it's picked. »

### 7.2 Règles sur le code de l'auteur
- Exactement 5 caractères de l'alphabet, sans répétition (vérifié côté client **et** serveur).
- Refus des codes trop simples (5 touches qui se suivent sur le clavier) et des codes déjà utilisés.
- Le code reste secret : il n'apparaît dans aucune interface, même pour les modérateurs.
- L'auteur ne peut pas jouer sa propre malle pour le classement.

---

## 8. Anonymat (règle absolue)

Les secrets, confessions, opinions impopulaires et toutes les publications des malles sont **anonymes**. Objectif : protéger les auteurs contre le harcèlement, les moqueries ciblées et la recherche de leur identité.

- Le nom de l'auteur **n'est jamais affiché**, nulle part : ni aux joueurs, ni dans le post Reddit, ni dans les statistiques.
- Le post Reddit du jour est créé par **l'application**, jamais au nom de l'auteur.
- L'identifiant de l'auteur est stocké **uniquement côté serveur**, dans une clé séparée, et sert seulement à :
  - le prévenir quand sa malle est publiée et lui montrer ses statistiques ;
  - appliquer des sanctions en cas d'abus.
- **Les modérateurs ne voient pas l'auteur** dans la file de modération. Ils disposent d'une action « Ban author from submitting » qui agit sur l'auteur **sans révéler son nom**.
- Les **votes de réaction sont anonymes** : seuls les pourcentages sont affichés.
- Les contrôles automatiques (§10) bloquent les noms d'utilisateur, liens, e-mails et numéros de téléphone, pour qu'un auteur ne se dévoile pas par erreur et ne vise personne.
- Un secret doit parler **de soi**, jamais d'une autre personne identifiable.
- Le classement affiche les pseudos Reddit des **joueurs** (c'est un score de puzzle), jamais de lien entre un joueur et une malle.
- **Il n'existe aucun classement des auteurs** de secrets : ce serait un moyen de les identifier.
- Dans les commentaires (§6.3), rien ne distingue l'auteur des autres joueurs, et les mentions `u/...` sont bloquées pour empêcher les accusations du type « c'est toi qui as écrit ça ».

---

## 9. Sécurité, anti-triche et anti-spoiler

- **Le code ne quitte jamais le serveur** : le client envoie une tentative, le serveur renvoie seulement le nombre de bien placés et de mal placés.
- **Timer vérifié côté serveur** : `startedAt` est enregistré au lancement ; toute tentative après `startedAt + duration + 2 s` est refusée.
- **Une seule partie par jour et par joueur**, contrôlée côté serveur.
- **Filtre de commentaires** : un trigger Devvit sur les nouveaux commentaires Reddit détecte le code du jour (avec ou sans espaces, en lettres ou en noms d'icônes) et retire le commentaire jusqu'au lendemain. Les commentaires écrits dans le jeu (§6.3) passent par le même filtre **avant** d'être enregistrés : un commentaire qui contient le code est refusé avec le message « No spoilers! ».
- **Partage sans spoiler** : en fin de partie, bouton « SHARE » qui publie en commentaire un texte sans aucun caractère du code et sans emoji :

```
LOOSE LIPS #42 - cracked in 4 tries, 38s left
■□□
■■□
■■■□□
■■■■■
```
`■` = bien placé, `□` = mal placé (caractères géométriques Unicode, pas des emojis).

---

## 10. Modération

- File de modération réservée aux **modérateurs du subreddit** (menu Devvit pour les modos).
- Actions : approuver, refuser (avec un motif), changer la catégorie, « Ban author from submitting ».
- Contrôles automatiques avant la file :
  - Liens, e-mails, numéros de téléphone et mentions `u/...` ou `r/...` refusés.
  - Longueur de 20 à 400 caractères.
  - 3 soumissions maximum par joueur et par jour.
- Les joueurs peuvent **signaler** le secret du jour ; au-delà de 5 signalements, il est masqué jusqu'à la décision d'un modérateur.
- Sélection du jour : la plus ancienne malle approuvée de la file ; s'il n'y en a pas, la suivante du contenu de lancement (`contenu/launch-content.json`).

---

## 11. Écrans

Tous les textes de l'interface sont en anglais et en majuscules pour les titres et les boutons.

### Écran 0 — Aperçu dans le fil Reddit (léger, sans 3D)
- Logo LOOSE LIPS, « VAULT #42 », catégorie cachée (« TODAY'S ??? »).
- Nombre de joueurs et taux de réussite.
- Bouton principal : **« CRACK THE VAULT »**.

### Écran 1 — Accueil
- Logo, malle 3D au repos.
- Streak, meilleur score, rang d'hier.
- Action principale en bas, sous le pouce : **« PLAY »** (ou **« SEE MY RESULT »** si déjà joué).
- Action secondaire : **« FILL A VAULT »**.

### Écran 2 — Le puzzle
- En haut : timer (barre qui se vide + secondes), indice de composition.
- Au centre : malle 3D et cadenas à 5 emplacements.
- Historique des tentatives avec ronds verts et orange.
- En bas : clavier de 20 touches (grille 5 × 4, touches d'au moins 44 px), **« CLEAR »**, **« UNLOCK »**.

### Écran 3 — Cinématique d'ouverture (§5.3)

### Écran 4 — Le secret
- Titre du jour, carte avec le texte, mention « ANONYMOUS ».
- 3 boutons de réaction ; après le vote, répartition en pourcentages avec une animation de barres.
- **« REPORT »** (discret).
- En dessous : la **discussion dans le jeu** (§6.3), liste des commentaires (TOP / NEW) et champ de saisie maison collé en bas de l'écran.
- Bouton **« SEE RESULTS »** vers l'écran 5.

### Écran 5 — Résultat (doit donner envie de faire une capture)
- Score avec un compteur qui défile.
- Temps utilisé, tentatives, % de joueurs battus.
- Streak.
- Classements à onglets (§14) : top 10 + ma position.
- **« SHARE »** (§9).
- Compte à rebours jusqu'à la prochaine malle (« NEXT VAULT IN 07:42:10 »).

### Écran 6 — Remplir une malle (§7)

### États à prévoir sur chaque écran
- Chargement : la malle « respire » doucement.
- Erreur réseau : « The vault is stuck. Try again. »
- Déjà joué aujourd'hui.
- Classement vide : « Be the first to crack it. »
- File vide : on puise dans le contenu de lancement.

---

## 12. Direction artistique

### 12.1 Principes
- **Épuré et dynamique** : une action principale par écran, beaucoup d'espace, pas de décor inutile.
- **Mobile d'abord** : écran de référence 375 px de large, aucun texte sous 14 px, zones tactiles d'au moins 44 px.
- Coins arrondis : 16 px pour les cartes, 12 px pour les touches et boutons.
- Espacements sur l'échelle 4 / 8 / 16 / 24 / 32.

### 12.2 Thème de l'interface (palette fournie)

Palette de base : Primary `#224C25`, Secondary `#3E0B5E`, Tertiary `#AF95E2`, Neutral `#767873`.

| Rôle | Couleur | Contraste sur le fond | Usage |
|---|---|---|---|
| Fond | `#1C0730` (violet presque noir, gamme Secondary) | — | Arrière-plan des écrans et de la scène 3D, splash |
| Surface | `#3E0B5E` (Secondary) | — | Cartes, clavier, historique |
| Marque | `#224C25` (Primary) | — | Grandes surfaces uniquement : bandeau « VAULT OPENED », fond de l'écran résultat en dégradé avec le violet. Texte blanc dessus (9,9:1). **Jamais** de texte ou d'icône vert sombre sur le fond violet (1,9:1, illisible). |
| Accent interface | `#AF95E2` (Tertiary, lavande) | 7,3:1 | Bouton principal (texte `#1C0730` dessus), liens, focus, éléments de marque |
| Texte | `#F5F2FA` | 16,9:1 | Texte principal |
| Neutre | `#767873` (Neutral) | 4,2:1 | Touches barrées, éléments désactivés (pas de texte long) |

### 12.3 Couleurs du jeu (indices et alertes)
| Rôle | Couleur | Contraste sur le fond | Usage |
|---|---|---|---|
| Bien placé | `#4ADE80` (vert) | 10,7:1 | Ronds pleins, lueur du cadenas, emplacements validés |
| Mal placé | `#FF9F1C` (orange) | 9,1:1 | Ronds creux, lueur orange |
| Danger | `#FF5A5F` (rouge) | 6,1:1 | Timer < 10 s, échec, cadenas verrouillé |

### 12.4 Typographie (moderne, Google Fonts, licence OFL)
| Usage | Police |
|---|---|
| Logo, titres, boutons, touches, code | **Unbounded** (600 à 800), en majuscules, `letter-spacing: 0.04em` |
| Textes des secrets, labels, chiffres | **Inter** (400 à 600) |

- Deux polices au maximum, fichiers `.woff2` **hébergés dans le projet** (pas d'appel à Google Fonts).
- Timer et score : `font-variant-numeric: tabular-nums`.
- Unbounded seulement pour des mots courts, jamais pour des paragraphes.

```css
/* src/client/index.css */
:root {
  --color-bg: #1C0730;
  --color-surface: #3E0B5E;
  --color-brand: #224C25;
  --color-accent: #AF95E2;
  --color-text: #F5F2FA;
  --color-neutral: #767873;

  --color-correct: #4ADE80;   /* bien placé */
  --color-misplaced: #FF9F1C; /* mal placé */
  --color-danger: #FF5A5F;

  --font-display: 'Unbounded', system-ui, sans-serif;
  --font-body: 'Inter', system-ui, sans-serif;

  --radius-card: 16px;
  --radius-control: 12px;
}
```

### 12.5 Game feel (c'est un jeu)
- Chaque touche : petit rebond (scale 0.92 → 1 en 150 ms), son de clic, vibration courte sur mobile.
- Validation : les ronds d'indice apparaissent un par un (80 ms d'écart) avec un léger pop.
- Tentative invalide : secousse horizontale des emplacements.
- Ease-out sur toutes les entrées (150 à 300 ms).
- Victoire : *screen shake*, zoom, particules, compteur de score qui défile.
- Sons (packs CC0 de Kenney) avec un bouton muet visible ; muets par défaut sur mobile.
- Respecter `prefers-reduced-motion` : pas de shake ni de particules, transitions en fondu.

---

## 13. Architecture technique

### 13.1 Stack
- **Devvit Web**, à partir du **template React**. **Le projet est déjà créé** dans ce dossier (`devvit.json`, `src/`, `public/`, aperçu `splash.html` dans le fil et jeu `game.html`). Ne pas relancer `npm create devvit`, travailler dans le projet existant et respecter sa structure. Lire aussi `AGENTS.md` à la racine.
- **React 19 + TypeScript** pour toute l'interface, **Tailwind CSS 4** (déjà installé) pour les styles. Les variables de §12.4 sont déclarées dans `src/client/index.css` (bloc `@theme` de Tailwind + variables CSS).
- **Serveur** : Hono (déjà en place dans `src/server/index.ts` et `src/server/routes/`). Garder ce découpage en routes.
- **Three.js via React Three Fiber** pour la malle, chargé **uniquement dans `game.html`**, jamais dans `splash.html` :
  ```
  npm install three @react-three/fiber @react-three/drei lucide-react
  npm install -D @types/three
  ```
- **Redis** (fourni par Devvit) pour toutes les données.
- **Tests unitaires** : le test runner de Node déjà configuré (`npm run test:unit`, fichiers `*.test.ts`). Ne pas ajouter Vitest.
- Commandes de vérification : `npm run test:types`, `npm run lint`, `npm run test:unit`, `npm run build`.

### 13.2 Organisation du code
```
src/
  client/
    screens/       Home, Puzzle, Reveal, Secret, Result, Submit, Moderation
    components/    Keypad, SymbolIcon, CodeSlots, GuessHistory, HintDots,
                   Timer, CompositionHint, ReactionBar, Leaderboard,
                   LeaderboardTabs, CommentInput, CommentList, CommentItem
    three/         ChestScene, Chest, Padlock, Particles, CameraRig
    index.css      thème (variables §12.4) + Tailwind
  server/
    puzzle.ts        vérification des tentatives (seul endroit qui lit le code)
    challenge.ts     création de la malle du jour (scheduler)
    submissions.ts   dépôts, contrôles automatiques, file
    moderation.ts    actions modos, signalements, filtre anti-spoiler
    comments.ts      commentaires du jeu, likes, filtres, publication Reddit
    leaderboard.ts   les 4 classements
    stats.ts         streaks, statistiques
  shared/
    alphabet.ts      les 20 identifiants
    rules.ts         validation d'un code, calcul des indices, score
    types.ts
assets/
  models/chest.glb
  hdri/
  fonts/
  sounds/
contenu/
  launch-content.json
CREDITS.md
DECISIONS.md
```

### 13.3 Modules
| Module | Rôle |
|---|---|
| `PuzzleEngine` (shared + server) | Validation d'un code, calcul bien placés / mal placés |
| `TimerManager` | Affichage client, vérification serveur |
| `ChestScene` | Scène 3D, états de la malle, cinématique |
| `ContentManager` | Sélection de la malle du jour, titre selon la catégorie |
| `CategoryManager` | Catégories officielles et créées par les joueurs |
| `SubmissionManager` | Dépôt, contrôles automatiques, file |
| `ModerationManager` | Outils modos, signalements, filtre anti-spoiler |
| `ScoreManager` | Calcul du score |
| `CommentManager` | Commentaires du jeu, likes, filtres, signalements, publication sur Reddit |
| `LeaderboardManager` | Les 4 classements : TODAY, CRACKERS, STREAKS, VOICES (sorted sets Redis) |
| `StatsManager` | Streaks et statistiques |

### 13.4 Côté Devvit
- **Scheduler** : chaque jour à 00:00 UTC, sélection de la malle suivante et création du post « LOOSE LIPS #N ».
- **Trigger** sur les nouveaux commentaires : filtre anti-spoiler.
- **Menu modérateur** : file de modération.

---

## 14. Score et progression

```
Si réussi :
  score = 500                                (réussite)
        + secondesRestantes × 5              (max 450)
        + max(0, 10 − tentatives) × 25       (efficacité)
Si échec :
  score = 0
```

- **Streak** : jours consécutifs **joués** (même en cas d'échec).
- **Open streak** : malles ouvertes d'affilée (défi pour les meilleurs).
- Statistiques personnelles : parties jouées, malles ouvertes, taux de réussite, temps moyen, meilleur score, commentaires.

### Classements (4 onglets)

| Onglet | Classe selon | Remise à zéro |
|---|---|---|
| **TODAY** | Score de la partie du jour | Chaque jour |
| **CRACKERS** | **Nombre total de malles ouvertes** (codes trouvés). En cas d'égalité : score cumulé | Jamais (classement de tous les temps) |
| **STREAKS** | Streak actuel. En cas d'égalité : open streak | Jamais |
| **VOICES** | **Jours où le joueur a commenté**, avec au moins 1 like reçu ce jour-là, et dont aucun commentaire n'a été retiré | Jamais |

- Les classements de puzzle (TODAY, CRACKERS, STREAKS) récompensent **uniquement la résolution**, jamais la popularité d'une opinion.
- VOICES compte des **jours**, pas des commentaires : écrire 10 commentaires dans la journée rapporte autant qu'un seul. Exiger au moins 1 like évite les commentaires vides postés juste pour monter. Le spam ne sert donc à rien.
- Chaque onglet montre le top 10, puis la ligne du joueur (« YOU · #148 ») toujours visible en bas.
- Le n°1 de chaque onglet a une petite couronne (icône `Crown`) à côté de son pseudo.
- Il n'y a **pas** de classement des auteurs de secrets (§8).

---

## 15. Modèle de données

### `DailyChallenge`
- `id` (numéro de la malle)
- `date`
- `submissionId`
- `secretCombination: SymbolId[]` *(serveur uniquement)*
- `composition` (`{ symbols, letters, digits }`)
- `duration` (90)

### `Category`
- `id`, `name`, `icon` (nom d'icône Lucide), `reactions` (3 libellés)
- `type` (official / player)
- `status` (pending / approved / rejected)
- `lastUsedAt`

### `Submission`
- `id`, `categoryId`, `text`
- `code: SymbolId[]` *(serveur uniquement)*
- `status` (pending / approved / rejected / published)
- `submittedAt`, `publishedAt`
- L'auteur est stocké **à part** : clé `submission:{id}:author` (serveur uniquement, §8).

### `PlayerResult`
- `playerId`, `challengeId`, `startedAt`
- `guesses` (tentatives + nombre de bien placés / mal placés)
- `solved`, `timeRemaining`, `score`

### `Reaction`
- `challengeId`, `reaction` (compteurs agrégés) + ensemble des joueurs ayant voté (pour empêcher le double vote)

### `Comment`
- `id`, `challengeId`, `playerId`, `text`, `createdAt`
- `likes` (compteur) + ensemble des joueurs ayant liké
- `reports` (compteur), `status` (visible / hidden / removed)
- `redditCommentId` (si publié sur Reddit, §6.3)

### `PlayerStats`
- `playerId`, `streak`, `openStreak`, `bestScore`, `gamesPlayed`
- `vaultsCracked` (classement CRACKERS)
- `voiceDays` (classement VOICES), `commentsPosted`

### Classements (sorted sets Redis)
- `lb:today:{date}`, `lb:crackers`, `lb:streaks`, `lb:voices`

---

## 16. Contenu de lancement

- Fichier : `contenu/launch-content.json` (30 malles : 15 Unpopular Opinions et 15 Confessions en alternance).
- Chaque entrée : `id`, `day`, `category`, `text`, `code` (tableau de 5 identifiants), `composition`.
- Import dans Redis au premier lancement de l'app, comme malles déjà approuvées.
- Ce fichier contient les codes : il ne doit **jamais** être envoyé au client.

---

## 17. Hors périmètre du MVP

- Journées spéciales (alphabet différent, code plus long).
- Badges.
- Historique détaillé des statistiques.

---

## 18. Planning de développement (5 jours)

### Jour 1 — Le puzzle jouable
- Création du projet Devvit (template React), installation des dépendances.
- `shared/alphabet.ts`, `shared/rules.ts` + tests unitaires.
- Endpoint serveur de vérification d'une tentative.
- Écran puzzle en 2D : clavier d'icônes et lettres, emplacements, historique avec ronds verts et orange, timer, indice de composition.
- **Fin de journée : une partie complète est jouable sans 3D.**

### Jour 2 — La malle 3D
- Recherche et préparation des assets (§5.1), `CREDITS.md`.
- `ChestScene` : malle, HDRI, lumière, rotation lente, réactions aux tentatives.
- Cinématiques de victoire et d'échec.
- Carte du secret qui sort de la malle → écran de lecture.
- **Le soir : si la 3D n'est pas fluide sur mobile, plan B 2.5D.**

### Jour 3 — Devvit, données, boucle quotidienne
- Scheduler : malle du jour + post Reddit.
- Une partie par jour, timer vérifié côté serveur.
- Score, streaks, classements TODAY, CRACKERS et STREAKS.
- Écran résultat + partage sans spoiler.
- Import du contenu de lancement.

### Jour 4 — Communauté
- Réactions et répartition.
- Discussion dans le jeu : `CommentInput`, liste TOP / NEW, likes, filtres, publication Reddit (§6.3).
- Classement VOICES.
- Écran « FILL A VAULT ».
- Anonymat complet (§8).
- File de modération, contrôles automatiques, signalements.
- Filtre anti-spoiler sur les commentaires.
- Catégories créées par les joueurs.

### Jour 5 — Finitions
- Game feel complet (§12.5).
- Tests sur écran 375 px, iOS et Android.
- Vérification de tous les états (chargement, erreur, déjà joué, classement vide).
- Vérification qu'il n'y a **aucun emoji** dans le projet.
- Préparation du hackathon : vidéo de démo (30 à 60 s), description, captures.
- Liste finale des commandes à lancer par l'utilisateur (§0, point 8).

---

## 19. Priorités du MVP

### Indispensable
- Puzzle jouable (20 caractères, 5 positions, indices verts et orange)
- Malle du jour commune, une partie par jour
- Timer vérifié côté serveur
- Ouverture de la malle (3D, ou 2.5D en plan B)
- Secret du jour, anonyme, avec réactions
- Post Reddit quotidien

### Important
- Code choisi par l'auteur + dépôt de secrets
- Modération et anonymat complet
- Commentaires dans le jeu (§6.3)
- Streak et classements (TODAY, CRACKERS, STREAKS, VOICES)
- Partage sans spoiler et filtre anti-spoiler

### Si le temps le permet
- Catégories créées par les joueurs
- Sons
- Malle d'entraînement animée

---

## 20. Risques

| Risque | Parade |
|---|---|
| Puzzle trop difficile | Indice de composition, durée stockée dans `DailyChallenge` pour l'ajuster sans toucher au code |
| 3D trop lourde sur mobile | Modèle < 2 Mo, HDRI 1K, chargement différé, plan B 2.5D |
| Code partagé en commentaire | Filtre de commentaires, partage sans spoiler |
| Harcèlement d'un auteur | Anonymat complet (§8), contrôles automatiques, modération |
| Contenu problématique | Modération obligatoire, signalements |
| Pas assez de soumissions | 30 malles de lancement |
| Trop de fonctionnalités | Respecter l'ordre du MVP |

---

## 21. Pitch hackathon

> **LOOSE LIPS — Every day, someone anonymously locks a secret in a vault and picks the code. Reddit has 90 seconds to crack it. Those who do get to read it, and the debate starts in the comments.**

À montrer au jury :
1. La boucle en 30 secondes : taper, déduire, ouvrir, la cinématique.
2. Le contenu créé par la communauté, anonyme et protégé.
3. La discussion qui naît sous le post.
4. La modération et l'anti-spoiler : le jeu est prêt à vivre sur un vrai subreddit.
