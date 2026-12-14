# SAM — site de l'écosystème Admifreeble · Scrollib · Mieseg · SAiM

Site statique publié avec GitHub Pages.

## Pages
- `index.html` : accueil (mascotte SAM, présentation des 4 applis, flèche qui avance au scroll, zone vidéo en bas)
- `abonnements.html` : plans Free / Pro / Ultra et tableau comparatif
- `questions.html` : questions et réponses
- `mentions-legales.html`, `confidentialite.html`, `cookies.html`, `cgu.html`, `cgv.html` : pages légales
  (les champs surlignés `[entre crochets]` sont à compléter avant d'ouvrir les abonnements payants)

## Modifier le site
Les pages sont générées : on modifie `src/layout.html` (en-tête et pied de page) ou `src/pages/*.html`,
puis on lance `python3 tools/build.py` à la racine et on publie les fichiers `.html` produits.

- Prix et liens de paiement : en haut de `js/site.js` (`PRICES`, `PAY`). Un lien de paiement vide affiche « Bientôt disponible ».
- Vidéo : voir le commentaire « ZONE VIDÉO » dans `src/pages/index.html`.
- Mascotte : `js/sam.js` (copie de celle de SAiM). Logos : `js/marks.js`.
- Les polices (Spectral, IBM Plex Sans, IBM Plex Mono, licence OFL) sont servies par le site : aucun appel à Google Fonts.
