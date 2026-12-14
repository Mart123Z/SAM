/* Offres, prix et liens de paiement : utilisés par l'accueil, la page Abonnements et la page Compte. */

/* Prix affichés (repris de la maquette « Abonnements »). */
export const PRICES = {
  mois: { pro: "0,99 €", ultra: "2,99 €", proSub: "par mois", ultraSub: "par mois", note: "Sans engagement, résiliable à tout moment." },
  semestre: { pro: "5,49 €", ultra: "14,99 €", proSub: "pour 6 mois, soit 0,92 € par mois", ultraSub: "pour 6 mois, soit 2,50 € par mois", note: "Payé une fois pour 6 mois, idéal pour une période de partiels. Sans renouvellement automatique." },
  an: { pro: "9,99 €", ultra: "24,99 €", proSub: "par an, soit 0,83 € par mois", ultraSub: "par an, soit 2,08 € par mois", note: "Payé une fois par an : Pro −16 %, Ultra −30 % par rapport au mensuel." }
};

/* Liens de paiement (par exemple des « Payment Links » Stripe), un par plan et par période.
   Laisser vide tant que la vente n'est pas ouverte : le bouton affiche « Bientôt disponible ».
   Sur la page Compte, l'identifiant du compte est ajouté au lien (?client_reference_id=…)
   pour que le serveur de paiement sache quel compte passer en Pro ou en Ultra. */
export const PAY = {
  pro: { mois: "", semestre: "", an: "" },
  ultra: { mois: "", semestre: "", an: "" }
};

/* Espace client du prestataire de paiement (résilier, changer de carte, télécharger les factures).
   Vide = « Bientôt disponible ». */
export const PORTAL = "";

export const FREE_URL = "https://mart123z.github.io/admifreeble/";
