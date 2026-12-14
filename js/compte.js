/* Page « Mon compte » : connexion ou création du compte commun (Admifreeble, Scrollib, Mieseg, SAiM),
   abonnement en cours, changement de formule, résiliation et factures.

   Données lues dans Firestore (projet « admifreeble ») :
     abonnements/{uid}                 { plan, periode, statut, debut, fin, renouvellement }
     abonnements/{uid}/factures/{id}   { date, montant (centimes), libelle, statut, pdf }
   Ces documents sont écrits UNIQUEMENT par le serveur de paiement : la page ne fait que les lire. */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut,
  EmailAuthProvider, reauthenticateWithCredential, updatePassword } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, serverTimestamp, collection, getDocs, query, orderBy, limit }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { samSVG, samState } from "./sam.js?v=1";
import { PRICES, PAY, PORTAL } from "./offres.js?v=1";

const DOMAIN = "fiches-ieseg.example.com";   // même règle qu'Admifreeble : identifiant + adresse fictive
const ADMIN = "mat";                         // compte administrateur (le même que dans les règles Firestore)
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const show = v => $$("[data-view]").forEach(e => e.hidden = e.dataset.view !== v);

$$("[data-sam-acct]").forEach(e => { e.innerHTML = samSVG(); e.addEventListener("click", () => samState(e, "wake")); });

const ERR = {
  "auth/email-already-in-use": "Ce nom d’utilisateur est déjà pris.",
  "auth/invalid-credential": "Nom d’utilisateur ou mot de passe incorrect.",
  "auth/wrong-password": "Mot de passe incorrect.",
  "auth/user-not-found": "Aucun compte avec ce nom d’utilisateur.",
  "auth/weak-password": "Mot de passe trop court : 6 caractères minimum.",
  "auth/too-many-requests": "Trop d’essais. Patiente quelques minutes avant de réessayer.",
  "auth/network-request-failed": "Pas de connexion internet.",
  "auth/requires-recent-login": "Reconnecte-toi puis réessaie."
};
const errText = e => ERR[e.code] || "Une erreur est survenue. Réessaie dans un instant.";

const app = initializeApp(window.FIREBASE_CONFIG);
const auth = getAuth(app), db = getFirestore(app);

/* ---------- Connexion / création ---------- */
let mode = "login";
const form = $("#acct-form"), msg = $("#f-msg"), submit = $("#f-submit");
function setMode(m) {
  mode = m;
  $$("[data-mode]").forEach(b => b.setAttribute("aria-selected", String(b.dataset.mode === m)));
  $("#f-confirm-row").hidden = $("#f-hint").hidden = m !== "signup";
  $("#f-pass").autocomplete = m === "signup" ? "new-password" : "current-password";
  submit.textContent = m === "signup" ? "Créer mon compte" : "Se connecter";
  msg.textContent = "";
}
$$("[data-mode]").forEach(b => b.addEventListener("click", () => setMode(b.dataset.mode)));
if (location.hash === "#creer") setMode("signup");
$("#f-eye").addEventListener("click", () => {
  const on = $("#f-pass").type === "password";
  ["#f-pass", "#f-confirm"].forEach(s => $(s).type = on ? "text" : "password");
  $("#f-eye").textContent = on ? "Masquer" : "Afficher";
});
form.addEventListener("submit", async e => {
  e.preventDefault();
  const name = $("#f-user").value.trim().toLowerCase(), pass = $("#f-pass").value;
  if (!/^[a-z0-9._-]{3,24}$/.test(name)) { msg.textContent = "Nom d’utilisateur : 3 à 24 caractères, lettres sans accent, chiffres, point, tiret ou _."; return; }
  if (mode === "signup") {
    if (pass.length < 6) { msg.textContent = "Mot de passe trop court : 6 caractères minimum."; return; }
    if (pass !== $("#f-confirm").value) { msg.textContent = "Les deux mots de passe ne sont pas identiques."; return; }
  }
  submit.disabled = true; msg.textContent = mode === "signup" ? "Création du compte…" : "Connexion…";
  try {
    const email = name + "@" + DOMAIN;
    if (mode === "signup") {
      const cred = await createUserWithEmailAndPassword(auth, email, pass);
      /* Même document de départ que celui créé par Admifreeble */
      await setDoc(doc(db, "users", cred.user.uid), { name, created: serverTimestamp(), data: {} }, { merge: true }).catch(() => {});
    } else await signInWithEmailAndPassword(auth, email, pass);
    msg.textContent = "";
  } catch (err) { msg.textContent = errText(err); }
  finally { submit.disabled = false; }
});
$("#sign-out").addEventListener("click", () => signOut(auth));

/* ---------- Espace connecté ---------- */
const PLAN = {
  free: { name: "Free", desc: "Tout l’essentiel pour réviser, sans payer." },
  pro: { name: "Pro", desc: "SAM inclus, stylet et notes sur les synthèses, révision sans limite dans Scrollib." },
  ultra: { name: "Ultra", desc: "SAM connecté à tes cours, à tes notes et aux 4 applications, whiteboard, comptes parents." }
};
const STATUS = { actif: "Actif", essai: "Mois offert", resilie: "Résilié", impaye: "Paiement en attente", expire: "Terminé" };
const PERIOD = { mois: "Mensuel", semestre: "Semestre", an: "Annuel" };
const RANK = { free: 0, pro: 1, ultra: 2 };
const fmtDate = t => { const d = t && t.toDate ? t.toDate() : t ? new Date(t) : null; return d && !isNaN(d) ? d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "—"; };
const fmtEur = c => (typeof c === "number" ? (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" }) : "—");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = u => /^https:\/\//.test(u || "") ? u : "";

let user = null, sub = { plan: "free" }, period = "mois", admin = false;
const payLink = (plan, p) => { const u = PAY[plan] && PAY[plan][p]; return u ? u + (u.includes("?") ? "&" : "?") + "client_reference_id=" + encodeURIComponent(user.uid) : ""; };
const btn = (label, url, cls = "btn-line") => url
  ? `<a class="btn ${cls}" href="${esc(url)}" rel="noopener">${label}</a>`
  : `<span class="btn ${cls}" aria-disabled="true" title="Les paiements ouvrent bientôt">${label} · bientôt</span>`;

function renderPlan() {
  $("[data-plan-admin]").hidden = !admin;
  if (admin) {
    /* Compte administrateur : Ultra inclus, sans abonnement ni paiement */
    $("[data-plan-name]").textContent = "Ultra";
    $("[data-plan-status]").textContent = "Ultra";
    $("[data-plan-status]").dataset.st = "actif";
    $("#plan-now").dataset.plan = "ultra";
    $("[data-plan-desc]").textContent = PLAN.ultra.desc;
    $("[data-plan-facts]").hidden = true;
    $("[data-plan-actions]").innerHTML = "";
    $("[data-plan-note]").textContent = "Compte administrateur : tu as accès à tout, sans abonnement et sans paiement.";
    return;
  }
  const p = PLAN[sub.plan] ? sub.plan : "free", paid = p !== "free", st = sub.statut || (paid ? "actif" : "");
  $("[data-plan-name]").textContent = PLAN[p].name;
  $("[data-plan-status]").textContent = paid ? (STATUS[st] || st) : "Gratuit";
  $("[data-plan-status]").dataset.st = paid ? st : "free";
  $("#plan-now").dataset.plan = p;
  $("[data-plan-desc]").textContent = PLAN[p].desc;
  const facts = $("[data-plan-facts]");
  facts.hidden = !paid;
  if (paid) {
    const renew = sub.renouvellement && st === "actif";
    facts.innerHTML = `<div><dt>Formule</dt><dd>${esc(PERIOD[sub.periode] || "—")}</dd></div>
      <div><dt>Depuis le</dt><dd>${fmtDate(sub.debut)}</dd></div>
      <div><dt>${renew ? "Prochain renouvellement" : "Accès jusqu’au"}</dt><dd>${fmtDate(sub.fin)}</dd></div>`;
  }
  const acts = [];
  if (!paid) { acts.push(btn("Passer à Pro", payLink("pro", period), "btn-main")); acts.push(btn("Passer à Ultra", payLink("ultra", period))); }
  else {
    if (p === "pro") acts.push(btn("Passer à Ultra", PORTAL || payLink("ultra", period), "btn-main"));
    if (st === "actif" && sub.renouvellement) acts.push(btn("Résilier l’abonnement", PORTAL));
    else if (st === "resilie" || st === "expire") acts.push(btn("Se réabonner", payLink(p, sub.periode || period), "btn-main"));
    acts.push(btn("Moyen de paiement", PORTAL));
  }
  $("[data-plan-actions]").innerHTML = acts.join("");
  $("[data-plan-note]").textContent = paid
    ? (st === "resilie" ? "Ton abonnement ne sera pas renouvelé : tu gardes tout jusqu’à la fin de la période, puis tu repasses en Free sans perdre tes données."
      : sub.renouvellement ? "Tu peux résilier à tout moment : l’accès reste ouvert jusqu’à la fin de la période déjà payée." : "Payé pour toute la période, sans renouvellement automatique.")
    : "Les abonnements payants ouvrent bientôt. Tout ce qui est dans Free est déjà disponible.";
}

function renderMini() {
  const v = PRICES[period], cur = admin ? "ultra" : PLAN[sub.plan] ? sub.plan : "free";
  $$("[data-period]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.period === period)));
  $("[data-bill-note]").textContent = v.note;
  const card = (k, price, per) => {
    let action;
    if (k === cur) action = `<span class="btn btn-line" aria-disabled="true">Ton plan actuel</span>`;
    else if (admin) action = `<span class="btn btn-line" aria-disabled="true">Inclus pour l’admin</span>`;
    else if (k === "free") action = btn("Revenir à Free", PORTAL);
    else if (RANK[k] > RANK[cur]) action = btn("Passer à " + PLAN[k].name, cur === "free" ? payLink(k, period) : (PORTAL || payLink(k, period)), "btn-main");
    else action = btn("Passer à " + PLAN[k].name, PORTAL);
    return `<div class="mini ${k}${k === cur ? " current" : ""}"><div class="mini-top"><b>${PLAN[k].name}</b>${k === cur ? '<span class="cur">Actuel</span>' : ""}</div>
      <div class="mini-price">${price}</div><div class="mini-per">${per}</div><p>${PLAN[k].desc}</p>${action}</div>`;
  };
  $("[data-mini-plans]").innerHTML = card("free", "0 €", "pour toujours") + card("pro", v.pro, v.proSub) + card("ultra", v.ultra, v.ultraSub);
}
$$("[data-period]").forEach(b => b.addEventListener("click", () => { period = b.dataset.period; renderMini(); renderPlan(); }));

async function loadInvoices() {
  const box = $("[data-invoices]");
  try {
    const snap = await getDocs(query(collection(db, "abonnements", user.uid, "factures"), orderBy("date", "desc"), limit(24)));
    if (snap.empty) { box.innerHTML = `<p class="empty">Aucune facture pour l’instant.</p>`; return; }
    const ST = { payee: "Payée", remboursee: "Remboursée", en_attente: "En attente" };
    box.innerHTML = `<div class="inv-wrap"><table class="inv"><thead><tr><th>Date</th><th>Description</th><th>Montant</th><th>Statut</th><th><span class="sr">PDF</span></th></tr></thead><tbody>${
      snap.docs.map(d => { const f = d.data(), pdf = safeUrl(f.pdf); return `<tr><td>${fmtDate(f.date)}</td><td>${esc(f.libelle || "Abonnement")}</td><td>${fmtEur(f.montant)}</td><td><span class="chip-st" data-st="${esc(f.statut)}">${esc(ST[f.statut] || f.statut || "—")}</span></td><td>${pdf ? `<a href="${esc(pdf)}" rel="noopener" target="_blank">PDF</a>` : ""}</td></tr>`; }).join("")
    }</tbody></table></div>`;
  } catch (e) { box.innerHTML = `<p class="empty">Aucune facture pour l’instant.</p>`; }
}

async function loadAccount(u) {
  user = u;
  $$("[data-name]").forEach(e => e.textContent = u.email.split("@")[0]);
  admin = u.email === ADMIN + "@" + DOMAIN;
  sub = { plan: "free" };
  try {
    const s = await getDoc(doc(db, "abonnements", u.uid));
    if (s.exists()) { sub = Object.assign({ plan: "free" }, s.data()); if (sub.periode) period = sub.periode; }
  } catch (e) { /* règles pas encore publiées ou hors ligne : on affiche Free */ }
  renderPlan(); renderMini(); show("home");
  loadInvoices();
}

onAuthStateChanged(auth, u => {
  if (u) loadAccount(u);
  else { user = null; setMode(mode); show("gate"); setTimeout(() => $("#f-user").focus({ preventScroll: true }), 60); }
});

/* ---------- Mot de passe ---------- */
$("#pw-form").addEventListener("submit", async e => {
  e.preventDefault();
  const m = $("#pw-msg"), old = $("#pw-old").value, nw = $("#pw-new").value;
  if (nw.length < 6) { m.textContent = "Nouveau mot de passe trop court : 6 caractères minimum."; return; }
  m.textContent = "Un instant…";
  try {
    await reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(auth.currentUser.email, old));
    await updatePassword(auth.currentUser, nw);
    m.textContent = "C’est fait : ton mot de passe est changé pour les quatre applis.";
    e.target.reset();
  } catch (err) { m.textContent = errText(err); }
});
