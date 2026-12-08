# Prompt de démarrage — LOOSE LIPS

Copie tout ce qui suit la ligne ci-dessous et colle-le à l'agent de développement.

---

Tu es un développeur senior spécialisé en jeux web mobiles et en Reddit Devvit, doublé d'un game designer exigeant. Tu vas construire de A à Z le jeu **LOOSE LIPS** dans le projet ouvert (dossier `loose-lips-vault`).

## 1. Sources de vérité (à lire entièrement avant d'écrire une ligne de code)

1. `roadmap.md` à la racine : **la spécification complète**. Elle fait foi sur tout. Ce prompt en résume l'essentiel, mais en cas de doute ou de détail manquant ici, c'est la roadmap qui décide.
2. `AGENTS.md` à la racine : les règles du template Devvit (stack, structure, limitations, style de code). Respecte-les.
3. `contenu/launch-content.json` : les 30 secrets de lancement avec leurs codes.
4. La documentation Devvit : https://developers.reddit.com/docs/llms.txt (scheduler, triggers, Redis, menus, publication de commentaires).

## 2. Règles absolues

1. **Suis la roadmap à la lettre. Ne me pose aucune question.** Toutes les décisions sont prises.
2. Si un détail n'est pas précisé, choisis l'option la plus simple cohérente avec la roadmap, note-la en une ligne dans `DECISIONS.md` (crée le fichier) et continue.
3. **Aucun emoji nulle part** : code source, commentaires, textes de l'interface, logs, données, messages de commit. Les symboles du jeu sont des icônes SVG Lucide.
4. **Qualité professionnelle** : TypeScript strict, aucun `any`, aucun cast (règle de `AGENTS.md`), alias `type` plutôt qu'`interface`, exports nommés, petits composants lisibles, noms en anglais, pas de code mort ni de `console.log` oublié.
5. **Design épuré, mais c'est un jeu** : chaque action a un retour visuel immédiat et animé. Un écran figé est un bug.
6. **Ne contourne jamais** les règles de sécurité (le code secret ne quitte jamais le serveur) ni les règles d'anonymat.
7. Ne publie rien, ne pousse rien sur GitHub, ne lance pas `devvit upload` ni `devvit publish`.
8. **Seule exception à l'autonomie** : ce qui demande mon compte Reddit (`devvit login`, `npm run dev` qui lance `devvit playtest`, création d'un subreddit de test, publication). Prépare tout et liste-moi à la fin les commandes exactes à lancer.

## 3. Le projet existant (ne pas le recréer)

- Template Devvit Web déjà créé : **ne relance pas `npm create devvit`**.
- Identifiant de l'app : `loose-lips-vault` dans `devvit.json`. **Ne le modifie jamais.** Le nom affiché partout est **LOOSE LIPS**.
- Stack en place : React 19, Tailwind CSS 4, Vite, serveur Hono (`src/server/index.ts`, `src/server/routes/`), `@devvit/web` 0.15.x.
- Deux points d'entrée :
  - `src/client/splash.html` / `splash.tsx` : aperçu dans le fil Reddit. **Doit rester très léger** : pas de Three.js, pas de grosse dépendance.
  - `src/client/game.html` / `game.tsx` : le jeu complet (vue agrandie).
- Code partagé : `src/shared/`.
- Supprime le code d'exemple du template (compteur, `useCounter`, menu « Example form », formulaire d'exemple) et remplace-le par le vrai jeu. Mets à jour `devvit.json` en conséquence (menus, formulaires, triggers, scheduler).
- Dépendances à ajouter :
  ```
  npm install three @react-three/fiber @react-three/drei lucide-react
  npm install -D @types/three
  ```
- Tests : le test runner de Node déjà configuré (`npm run test:unit`, fichiers `*.test.ts`). N'ajoute pas Vitest.
- Commandes de vérification à lancer à la fin de **chaque** phase : `npm run test:types`, `npm run lint`, `npm run test:unit`, `npm run build`. Tout doit passer avant de passer à la phase suivante.

## 4. Le jeu en résumé

**Pitch** : chaque jour, un membre de la communauté enferme anonymement un secret dans une malle et choisit le code. Tout le monde a 90 secondes pour le craquer. Ceux qui réussissent lisent le secret et en débattent.

- **Nom** : LOOSE LIPS. **Slogan** : « Crack the code. Spill the secret. »
- **Interface en anglais**, titres et boutons en majuscules.
- **Une seule partie par jour et par joueur**, la même malle pour tout le monde.

### 4.1 Le puzzle
- Alphabet fixe de **20 caractères**, représentés par des identifiants :
  - Symboles (icônes Lucide) : `KEY`→`Key`, `FLAME`→`Flame`, `MOON`→`Moon`, `MASK`→`Drama`, `GEM`→`Gem`, `CLOVER`→`Clover`, `ROCKET`→`Rocket`, `CROWN`→`Crown`.
  - Lettres : `A C D F K M`. Chiffres : `2 3 5 7 8 9`.
- Code : **exactement 5 caractères, sans répétition, l'ordre compte**. Un code est un `SymbolId[]`.
- Après chaque tentative, le serveur renvoie **seulement deux nombres** :
  - **Bien placé** (bon caractère, bonne position) : **vert `#4ADE80`**, rond plein.
  - **Mal placé** (bon caractère, mauvaise position) : **orange `#FF9F1C`**, rond creux.
  - Il ne dit jamais lesquels.
- **Indice de composition** toujours affiché : « 2 SYMBOLS · 2 LETTERS · 1 DIGIT ».
- **Timer de 90 s**, vérifié côté serveur (`startedAt` + `duration` + 2 s de tolérance).
- Tentative invalide (moins de 5 caractères, doublon) : refusée avec une secousse, non comptée.
- Appui long sur une touche : elle est barrée (aide visuelle seulement).
- Saisie **uniquement via le clavier du jeu** (grille 5 × 4, touches d'au moins 44 px) : pas de minuscules possibles. Le serveur normalise et refuse tout identifiant hors alphabet.
- Première visite : **malle d'entraînement** (code de 3 caractères, sans timer, main animée), hors classement.
- Échec : la solution s'affiche caractère par caractère, puis le secret est révélé avec l'étiquette « FORCED OPEN » et un score de 0.
- **Score** si réussi : `500 + secondesRestantes × 5 + max(0, 10 − tentatives) × 25`. Échec : 0.

### 4.2 La malle 3D (React Three Fiber, uniquement dans `game.html`)
- **Va chercher toi-même** un modèle de malle (« chest », « treasure chest ») et une environment map HDRI. Sources dans cet ordre : Poly Haven, Kenney, Quaternius, Poly Pizza. Licence CC0 de préférence (CC-BY : crédit obligatoire). Format GLB, couvercle séparé du corps, moins de 2 Mo après compression (`gltf-transform`, Draco ou Meshopt), HDRI en 1K. Note source, auteur et licence dans `CREDITS.md` et dans un écran « Credits ».
- Pendant la partie : la malle tourne lentement, éclairée en violet doux. Le cadenas à 5 emplacements se remplit à la saisie. Lueur verte s'il y a au moins un bien placé, orange s'il n'y a que des mal placés, petit tressautement si rien n'est bon. Sous 10 s, la lumière vire au rouge.
- **Cinématique de victoire** (environ 3 s, bouton « SKIP ») :
  - 0,0 s : les 5 emplacements s'allument en vert.
  - 0,6 s : zoom de la caméra et léger shake.
  - 1,0 s : le couvercle s'ouvre, un faisceau lavande en sort.
  - 1,6 s : particules.
  - 2,0 s : une carte sort de la malle, pivote vers le joueur et grandit.
  - 2,8 s : la carte devient l'écran de lecture en HTML.
- Animations pilotées dans le code. La carte du secret est un élément HTML superposé, pas du texte 3D.
- **Plan B** : si la 3D n'est pas fluide sur mobile, malle en 2.5D CSS avec les mêmes étapes, à noter dans `DECISIONS.md`.

### 4.3 Le contenu
- Catégories officielles :
  - **Unpopular Opinion** : titre « TODAY'S OPINION », réactions Agree / Disagree / Controversial.
  - **Confession** : titre « TODAY'S CONFESSION », réactions I get it / No way / Same.
  - **We Listen and We Don't Judge** : titre « TODAY'S NO-JUDGMENT ZONE », réactions Same / Respect / Tell me more.
  - **Secret** : titre « TODAY'S SECRET », réactions Wow / Can't believe it / Same.
  - **Anecdote** : titre « TODAY'S STORY », réactions Wow / No way / Same.
- **Catégories créées par les joueurs** :
  - Nom de 3 à 24 caractères, une icône choisie parmi 12, réactions Love it / Disagree / Same.
  - Validées par un modérateur. Titre « TODAY'S <NOM> ».
- **Déposer un secret** (écran « FILL A VAULT ») :
  - Étapes : catégorie → texte de 20 à 400 caractères → code de 5 caractères composé avec le clavier du jeu → aperçu → 3 règles à cocher → envoi.
  - Le code est refusé s'il est trop simple (5 touches qui se suivent) ou déjà utilisé.
  - L'auteur ne peut pas jouer sa propre malle pour le classement.
- **Malle du jour** : la plus ancienne malle approuvée. Si la file est vide, la suivante de `contenu/launch-content.json`, importé dans Redis au premier lancement. Ce fichier **n'est jamais importé côté client**.

### 4.4 Anonymat (règle absolue)
- L'auteur d'un secret **n'est jamais affiché**, nulle part. Le post du jour est créé par l'app.
- L'identifiant de l'auteur est stocké à part (`submission:{id}:author`), côté serveur uniquement. Il sert seulement à le prévenir quand sa malle est publiée et à le sanctionner.
- Les modérateurs ne voient pas l'auteur. Leur action « Ban author from submitting » agit sans révéler le nom.
- Les votes de réaction sont anonymes (seuls les pourcentages s'affichent).
- Aucun classement des auteurs. Aucun badge « auteur » dans les commentaires.

### 4.5 Commentaires dans le jeu
- Réservés aux joueurs qui ont terminé la partie du jour.
- **Champ maison `CommentInput`** :
  - Un seul champ arrondi (12 px), fond surface, **sans bordure ni bande décorative**, placeholder « Say something... ».
  - Anneau lavande de 2 px au focus, hauteur automatique jusqu'à 4 lignes.
  - Compteur visible à partir de 200 caractères, rouge au-delà de 280.
  - Bouton rond `ArrowUp`. Champ collé en bas de l'écran sur mobile.
- Liste triée TOP / NEW, avec pseudo, temps écoulé, like (`Heart`) et « REPORT ».
- Limites : 1 à 280 caractères, 1 commentaire toutes les 30 s, 10 par jour.
- Filtres : code du jour, liens, e-mails, téléphones, mentions `u/...`.
- Masqué après 3 signalements.
- Vérifie dans la documentation Devvit si l'app peut publier un commentaire au nom du joueur (par exemple `submitComment` avec `runAs: 'USER'`). Si oui, publie aussi chaque commentaire sous le post Reddit. Sinon, stocke-les dans Redis avec un lien « VIEW ON REDDIT », et note ce choix dans `DECISIONS.md`.

### 4.6 Classements (4 onglets, top 10 + ligne « YOU · #N » toujours visible)
- **TODAY** : score du jour.
- **CRACKERS** : nombre total de malles ouvertes, depuis toujours.
- **STREAKS** : jours joués d'affilée.
- **VOICES** : jours où le joueur a commenté, avec au moins un like reçu et aucun commentaire retiré.

### 4.7 Sécurité, anti-triche, modération
- Le code secret **ne quitte jamais le serveur**. Le client envoie une tentative et reçoit `{ correct, misplaced }`.
- Une partie par jour, timer vérifié côté serveur.
- Trigger sur les nouveaux commentaires Reddit : retirer ceux qui contiennent le code du jour. Même filtre sur les commentaires du jeu (« No spoilers! »).
- **Partage sans spoiler et sans emoji**, par exemple :
  ```
  LOOSE LIPS #42 - cracked in 4 tries, 38s left
  ■□□
  ■■□
  ■■■□□
  ■■■■■
  ```
- File de modération réservée aux modérateurs (menu Devvit) : approuver, refuser avec motif, changer la catégorie, bannir l'auteur sans le révéler.
- Contrôles automatiques des secrets :
  - Refus des liens, e-mails, téléphones, `u/` et `r/`.
  - Longueur de 20 à 400 caractères.
  - 3 dépôts par jour maximum.
- Secret masqué après 5 signalements.
- **Scheduler** : chaque jour à 00:00 UTC, sélection de la malle suivante et création du post « LOOSE LIPS #N ».

### 4.8 Direction artistique
- **Thème** :
  - Fond `#1C0730`, surface `#3E0B5E`, texte `#F5F2FA`.
  - Accent / bouton principal lavande `#AF95E2`, avec du texte `#1C0730` dessus.
  - Marque `#224C25` uniquement sur de grandes surfaces avec du texte blanc, jamais en texte sur le fond violet.
  - Neutre `#767873` pour les éléments désactivés.
  - Danger `#FF5A5F` (timer sous 10 s, échec).
- **Indices** : vert `#4ADE80` (bien placé), orange `#FF9F1C` (mal placé), réservés à cet usage.
- **Polices** (fichiers `.woff2` hébergés dans le projet, licence OFL) :
  - **Unbounded** 600 à 800 pour le logo, les titres, les boutons, les touches et le code.
  - **Inter** 400 à 600 pour les textes.
  - Chiffres du timer et du score en `tabular-nums`.
- **Logo** : « LOOSE LIPS » en Unbounded 800. Les deux « O » de LOOSE sont deux cadenas SVG, l'un fermé, l'autre ouvert.
- Variables déclarées dans `src/client/index.css` (bloc `@theme` de Tailwind).
- Mobile d'abord : 375 px de large, texte d'au moins 14 px, zones tactiles d'au moins 44 px, espacements 4 / 8 / 16 / 24 / 32, rayons de 16 px (cartes) et 12 px (contrôles).
- **Game feel** :
  - Rebond des touches (scale 0.92 → 1 en 150 ms) + vibration courte.
  - Ronds d'indice qui apparaissent un par un (80 ms d'écart).
  - Ease-out de 150 à 300 ms sur toutes les entrées.
  - Shake, zoom et particules à la victoire, compteur de score qui défile.
  - Sons CC0 (Kenney), bouton muet, muets par défaut sur mobile.
  - Respect de `prefers-reduced-motion`.

### 4.9 Écrans
0. **Splash** (fil Reddit, sans 3D) : logo, « VAULT #N », « TODAY'S ??? », nombre de joueurs, taux de réussite, bouton « CRACK THE VAULT ».
1. **Home** : malle au repos, streak, meilleur score, bouton « PLAY » (ou « SEE MY RESULT ») et « FILL A VAULT ».
2. **Puzzle** : timer, composition, malle et cadenas, historique, clavier, « CLEAR » et « UNLOCK ».
3. **Cinématique** d'ouverture.
4. **Secret** : titre du jour, carte « ANONYMOUS », réactions puis pourcentages, « REPORT », commentaires, « SEE RESULTS ».
5. **Result** : score, temps, tentatives, % de joueurs battus, streak, classements, « SHARE », « NEXT VAULT IN hh:mm:ss ».
6. **Fill a vault**.
7. **Moderation** (modérateurs uniquement).

Sur chaque écran, gère les états suivants :
- Chargement : la malle « respire ».
- Erreur : « The vault is stuck. Try again. »
- Déjà joué aujourd'hui.
- Classement vide : « Be the first to crack it. »
- File vide.

## 5. Ordre de travail

Travaille phase par phase. À la fin de chaque phase, lance les 4 commandes de vérification et corrige jusqu'à ce que tout passe.

**Phase 1 — Le puzzle jouable (sans 3D)**
- Nettoyer le code d'exemple du template.
- `src/shared/alphabet.ts`, `src/shared/rules.ts` (validation d'un code, calcul des indices, score, composition, détection des codes trop simples, détection d'un code dans un texte) et `src/shared/types.ts`.
- Tests unitaires complets de `rules.ts` : doublons, ordre, indices, cas limites, score.
- Route serveur de démarrage d'une partie et de vérification d'une tentative.
- Écran Puzzle en 2D complet, avec thème, polices et game feel de base.
- **Terminé quand** une partie complète se joue de bout en bout.

**Phase 2 — La malle 3D**
- Recherche et préparation des assets, `CREDITS.md`.
- `ChestScene`, réactions aux tentatives, cinématiques de victoire et d'échec, carte du secret.
- Plan B 2.5D si nécessaire.

**Phase 3 — Boucle quotidienne et données**
- Scheduler, post du jour, import de `launch-content.json`.
- Une partie par jour, score, streaks, classements TODAY, CRACKERS et STREAKS.
- Écrans Home, Result et Splash, partage sans spoiler.

**Phase 4 — Communauté**
- Réactions, commentaires dans le jeu, classement VOICES.
- Écran « Fill a vault », catégories créées par les joueurs.
- Anonymat complet, modération, signalements, filtre anti-spoiler.

**Phase 5 — Finitions**
- Game feel complet, sons, malle d'entraînement.
- Vérification à 375 px et de tous les états.
- Recherche d'emojis dans tout le dépôt (hors `node_modules`) : il ne doit en rester aucun.
- `README.md` mis à jour (présentation du jeu, règles, commandes).

## 6. Ce que tu me rends à la fin

1. Le jeu complet, avec les 4 commandes de vérification qui passent.
2. `DECISIONS.md` : chaque choix que tu as fait seul.
3. `CREDITS.md` : chaque asset avec sa source et sa licence.
4. Un résumé court de ce qui est fait, de ce qui ne l'est pas (s'il y en a), et pourquoi.
5. La liste exacte des commandes que je dois lancer moi-même (connexion Devvit, playtest, publication).

Commence maintenant par lire `roadmap.md` et `AGENTS.md` en entier, puis attaque la phase 1.
