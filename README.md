# SAM — site de l'écosystème Admifreeble · Scrollib · Mieseg · SAiM

Site statique publié avec GitHub Pages.

## Pages
- `index.html` : accueil (mascotte SAM, présentation des 4 applis, flèche qui avance au scroll, zone vidéo en bas)
- `abonnements.html` : plans Free / Pro / Ultra et tableau comparatif
- `questions.html` : questions et réponses
- `compte.html` : connexion / création du compte commun, abonnement, changement de formule, factures, mot de passe
- `mentions-legales.html`, `confidentialite.html`, `cookies.html`, `cgu.html`, `cgv.html` : pages légales
  (les champs surlignés `[entre crochets]` sont à compléter avant d'ouvrir les abonnements payants)

## Modifier le site
Les pages sont générées : on modifie `src/layout.html` (en-tête et pied de page) ou `src/pages/*.html`,
puis on lance `python3 tools/build.py` à la racine et on publie les fichiers `.html` produits.

- Prix et liens de paiement : en haut de `js/site.js` (`PRICES`, `PAY`). Un lien de paiement vide affiche « Bientôt disponible ».
- Vidéo : voir le commentaire « ZONE VIDÉO » dans `src/pages/index.html`.
- Mascotte : `js/sam.js` (copie de celle de SAiM). Logos : `js/marks.js`.
- Les polices (Spectral, IBM Plex Sans, IBM Plex Mono, licence OFL) sont servies par le site : aucun appel à Google Fonts.

## Abonnements : ce que lit la page « Mon compte »
- `abonnements/{uid}` : `plan` (`free` | `pro` | `ultra`), `periode` (`mois` | `semestre` | `an`),
  `statut` (`actif` | `essai` | `resilie` | `impaye` | `expire`), `debut`, `fin` (dates), `renouvellement` (vrai / faux)
- `abonnements/{uid}/factures/{id}` : `date`, `montant` (en centimes), `libelle`, `statut` (`payee` | `remboursee` | `en_attente`), `pdf` (lien https)

Ces documents ne sont écrits que par le serveur de paiement (voir `regles-firestore.txt`).
Liens de paiement et espace client : `js/offres.js` (`PAY`, `PORTAL`).

## Écran de connexion commun
`js/connexion.js` est IDENTIQUE dans les 5 dépôts (admifreeble/connexion.js, Scrollib/connexion.js,
SAiM/js/connexion.js, moyennes-ieseg/connexion.js, SAM/js/connexion.js), comme `regles-firestore.txt`.
Si tu le modifies, recopie-le partout.
