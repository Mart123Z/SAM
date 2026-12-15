/* Offres, prix et liens de paiement : utilisés par l'accueil, la page Abonnements et la page Compte. */

/* Prix affichés (repris de la maquette « Abonnements »). */
export const PRICES = {
  mois: { pro: "1,99 €", ultra: "3,99 €", proSub: "par mois", ultraSub: "par mois", note: "Sans engagement, résiliable à tout moment." },
  semestre: { pro: "5,49 €", ultra: "14,99 €", proSub: "pour 6 mois, soit 0,92 € par mois", ultraSub: "pour 6 mois, soit 2,50 € par mois", note: "Payé une fois pour 6 mois, idéal pour une période de partiels. Sans renouvellement automatique." },
  an: { pro: "9,99 €", ultra: "24,99 €", proSub: "par an, soit 0,83 € par mois", ultraSub: "par an, soit 2,08 € par mois", note: "Payé une fois par an : Pro −58 %, Ultra −48 % par rapport au mensuel." }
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

/* ---------- Tarifs réglés depuis le panel admin (config/tarifs, lisible par tous) ----------
   { prix: { normal: { mois: { pro, ultra }, semestre: {…}, an: {…} }, examen: { … } },
     examen: vrai/faux, examDebut, examFin ("AAAA-MM-JJ"),
     promo: { on, texte, pct, plans: "ultra" | "pro" | "pro,ultra", fin } }
   applyTarifs() met à jour PRICES (prix affiché, prix barré « proWas » / « ultraWas », sous-titres)
   et renvoie { examen, promo } pour le bandeau. Sans réglage ou hors ligne : les prix ci-dessus. */
const FS_DOC = "https://firestore.googleapis.com/v1/projects/admifreeble/databases/(default)/documents/config/tarifs?key=AIzaSyDphG7z-rBcFTHbVhTxhS5HkJmEQZcLr7s";
const unval = v => v == null ? null : v.mapValue ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, unval(x)])) : v.arrayValue ? (v.arrayValue.values || []).map(unval) : v.stringValue ?? v.booleanValue ?? v.doubleValue ?? (v.integerValue != null ? +v.integerValue : null) ?? v.timestampValue ?? null;
export const toNum = s => { const n = parseFloat(String(s == null ? "" : s).replace(/[^\d,.-]/g, "").replace(",", ".")); return isFinite(n) ? n : null; };
export const euro = n => n.toFixed(2).replace(".", ",") + " €";
const today = () => { const d = new Date(), p = x => String(x).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };
export const BASE = JSON.parse(JSON.stringify(PRICES));
export function examActive(t) { if (!t || !t.examen) return false; const d = today(); return (!t.examDebut || d >= t.examDebut) && (!t.examFin || d <= t.examFin); }
export function promoActive(t) { const p = t && t.promo; return !!(p && p.on && +p.pct > 0 && (!p.fin || today() <= p.fin)); }
export function computePrices(t) {
  const out = JSON.parse(JSON.stringify(BASE)), exam = examActive(t), promo = promoActive(t);
  const MONTHS = { mois: 1, semestre: 6, an: 12 };
  for (const per of Object.keys(out)) {
    for (const plan of ["pro", "ultra"]) {
      const normal = toNum(t && t.prix && t.prix.normal && t.prix.normal[per] && t.prix.normal[per][plan]) ?? toNum(BASE[per][plan]);
      let now = normal;
      if (exam) now = toNum(t.prix && t.prix.examen && t.prix.examen[per] && t.prix.examen[per][plan]) ?? normal;
      else if (promo && String(t.promo.plans || "ultra").split(",").includes(plan)) now = Math.round(normal * (100 - +t.promo.pct)) / 100;
      out[per][plan] = euro(now);
      out[per][plan + "Was"] = now < normal - 0.001 ? euro(normal) : "";
      const m = MONTHS[per];
      out[per][plan + "Sub"] = m === 1 ? "par mois" : (m === 6 ? "pour 6 mois" : "par an") + ", soit " + euro(now / m) + " par mois";
    }
    if (per === "an") {
      const pct = plan => { const y = toNum(out.an[plan]), mo = toNum(out.mois[plan]); return mo ? Math.round((1 - y / (mo * 12)) * 100) : 0; };
      out.an.note = "Payé une fois par an : Pro −" + pct("pro") + " %, Ultra −" + pct("ultra") + " % par rapport au mensuel.";
    }
  }
  return { prices: out, exam, promo };
}
export async function applyTarifs() {
  try {
    const r = await fetch(FS_DOC, { cache: "no-store" });
    if (!r.ok) return null;
    const d = await r.json(), t = unval({ mapValue: { fields: d.fields || {} } });
    const { prices, exam, promo } = computePrices(t);
    for (const per of Object.keys(prices)) Object.assign(PRICES[per], prices[per]);
    return { tarifs: t, exam, promo, examFin: t.examFin || "", promoTexte: promo ? (t.promo.texte || "") : "" };
  } catch (e) { return null; }
}
