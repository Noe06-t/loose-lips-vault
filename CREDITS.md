# CREDITS

Ressources tierces utilisées dans LOOSE LIPS, avec leur source et leur licence.

## Polices

| Police | Source | Licence | Fichiers |
|---|---|---|---|
| Chakra Petch (500, 600, 700) | Google Fonts (https://fonts.google.com/specimen/Chakra+Petch) | SIL Open Font License 1.1 | `public/fonts/chakra-petch-500.woff2`, `chakra-petch-600.woff2`, `chakra-petch-700.woff2` |
| Orbitron (800) | Google Fonts (https://fonts.google.com/specimen/Orbitron) | SIL Open Font License 1.1 | `public/fonts/orbitron-800.woff2` |
| Inter (400, 500, 600) | Google Fonts (https://fonts.google.com/specimen/Inter) | SIL Open Font License 1.1 | `public/fonts/inter-400.woff2`, `inter-500.woff2`, `inter-600.woff2` |

## Icônes

| Ressource | Source | Licence |
|---|---|---|
| Icônes du jeu (symboles, catégories, UI) | `lucide-react` (https://lucide.dev) | ISC |

## Modèle 3D et HDRI (malle)

| Ressource | Source | Auteur | Licence | Fichier |
|---|---|---|---|---|
| Environment map (HDRI, 1K) | Poly Haven — https://polyhaven.com/a/studio_small_03 | Greg Zaal | CC0 | `public/hdri/studio_small_03_1k.hdr` |
| Modèle de la malle (v1, Phase 2) | Construit procéduralement dans le code (`src/client/three/Chest.tsx`), à partir de primitives Three.js (boîtes, cylindres) | — | — (aucun asset externe) | — |
| Modèle de la malle (v2, retouches) | Modèle fait maison, construit via un script Blender (`tools/blender/build_chest.py`) écrit pour ce projet, exporté en `.glb` | — | — (aucun asset externe, auteur = ce projet) | `public/models/chest.glb` |

La malle n'utilise pas de modèle GLB téléchargé : les candidats CC0 trouvés sur Poly Haven, Kenney, Quaternius et Poly Pizza dépassaient la limite de poids (Poly Haven `treasure_chest`, environ 5,5 Mo une fois les textures comptées) ou n'étaient accessibles que derrière un téléchargement piloté par JavaScript (Kenney, Quaternius), donc non récupérables de façon autonome. La version 2 remplace les primitives codées à la main par un modèle plus détaillé (pieds, poignées, cadre, panneaux lumineux) mais reste du même principe : un modèle fait maison, généré par un script Blender écrit pour ce projet et exporté en `.glb`, jamais un asset tiers téléchargé. Décision notée dans `DECISIONS.md`.

## Sons

Les effets sonores (clic de touche, bien placé / mal placé, victoire, échec) ne sont pas des fichiers audio téléchargés : ce sont de courtes tonalités générées au vol dans le navigateur via la Web Audio API (`src/client/sound.ts`, oscillateurs). Aucun asset tiers, donc aucune licence à gérer. Décision notée dans `DECISIONS.md`.
