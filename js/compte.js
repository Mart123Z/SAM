/* Page « Mon compte » : connexion ou création du compte commun (Admifreeble, Scrollib, Mieseg, SAiM),
   abonnement en cours, changement de formule, résiliation et factures.

   Données lues dans Firestore (projet « admifreeble ») :
     abonnements/{uid}                 { plan, periode, statut, debut, fin, renouvellement }
     abonnements/{uid}/factures/{id}   { date, montant (centimes), libelle, statut, pdf }
   Ces documents sont écrits UNIQUEMENT par le serveur de paiement : la page ne fait que les lire. */
import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut,
  EmailAuthProvider, reauthenticateWithCredential, updatePassword, updateProfile, sendPasswordResetEmail,
  setPersistence, inMemoryPersistence } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, deleteDoc, serverTimestamp, collection, getDocs, query, orderBy, limit }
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
  "auth/requires-recent-login": "Reconnecte-toi puis réessaie.",
  "auth/invalid-email": "Adresse e-mail invalide.",
  "permission-denied": "Action refusée par Firebase : les règles Firestore ne sont peut-être pas encore à jour."
};
const errText = e => ERR[e.code] || "Une erreur est survenue. Réessaie dans un instant.";

const app = initializeApp(window.FIREBASE_CONFIG);
const auth = getAuth(app), db = getFirestore(app);

/* ---------- Connexion / création ---------- */
const isAdmiMail = m => String(m || "").toLowerCase().endsWith("@" + DOMAIN);
const loginEmail = v => { v = String(v || "").trim(); return v.includes("@") ? v : v.toLowerCase() + "@" + DOMAIN; };
let mode = "login";
const form = $("#acct-form"), msg = $("#f-msg"), submit = $("#f-submit");
const MODE_HINT = {
  signup: "Pour les étudiants : le même compte servira pour Admifreeble, Scrollib, Mieseg et SAiM.",
  parent: "Pour les parents : avec ton e-mail, tu pourras suivre le compte de tes enfants, voir leurs notes et les abonner."
};
function setMode(m) {
  mode = m;
  $$("[data-mode]").forEach(b => b.setAttribute("aria-selected", String(b.dataset.mode === m)));
  $("#f-confirm-row").hidden = m === "login";
  $("#f-hint").hidden = m !== "signup";
  $("#f-pname-row").hidden = m !== "parent";
  $("#f-mode-hint").hidden = m === "login"; $("#f-mode-hint").textContent = MODE_HINT[m] || "";
  $("#f-user-label").textContent = m === "login" ? "Nom d’utilisateur ou e-mail (parent)" : m === "parent" ? "Ton adresse e-mail" : "Nom d’utilisateur";
  $("#f-user").type = m === "parent" ? "email" : "text";
  $("#f-user").autocomplete = m === "parent" ? "email" : "username";
  $("#f-pass").autocomplete = m === "login" ? "current-password" : "new-password";
  submit.textContent = m === "signup" ? "Créer mon compte" : m === "parent" ? "Créer mon compte parent" : "Se connecter";
  msg.textContent = "";
}
$$("[data-mode]").forEach(b => b.addEventListener("click", () => setMode(b.dataset.mode)));
if (location.hash === "#creer") setMode("signup");
if (location.hash === "#parent") setMode("parent");
$("#f-eye").addEventListener("click", () => {
  const on = $("#f-pass").type === "password";
  ["#f-pass", "#f-confirm"].forEach(s => $(s).type = on ? "text" : "password");
  $("#f-eye").textContent = on ? "Masquer" : "Afficher";
});
form.addEventListener("submit", async e => {
  e.preventDefault();
  const id = $("#f-user").value.trim(), pass = $("#f-pass").value;
  if (mode === "signup") {
    const name = id.toLowerCase();
    if (!/^[a-z0-9._-]{3,24}$/.test(name)) { msg.textContent = "Nom d’utilisateur : 3 à 24 caractères, lettres sans accent, chiffres, point, tiret ou _."; return; }
    if (pass.length < 6) { msg.textContent = "Mot de passe trop court : 6 caractères minimum."; return; }
    if (pass !== $("#f-confirm").value) { msg.textContent = "Les deux mots de passe ne sont pas identiques."; return; }
  } else if (mode === "parent") {
    if (!$("#f-pname").value.trim()) { msg.textContent = "Indique ton prénom (ou « Maman », « Papa »…)."; return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(id) || isAdmiMail(id)) { msg.textContent = "Entre une adresse e-mail valide."; return; }
    if (pass.length < 8) { msg.textContent = "Mot de passe trop court : 8 caractères minimum."; return; }
    if (pass !== $("#f-confirm").value) { msg.textContent = "Les deux mots de passe ne sont pas identiques."; return; }
  } else if (!id) { msg.textContent = "Indique ton nom d’utilisateur ou ton e-mail."; return; }
  submit.disabled = true; msg.textContent = mode === "login" ? "Connexion…" : "Création du compte…";
  try {
    if (mode === "signup") {
      const name = id.toLowerCase();
      const cred = await createUserWithEmailAndPassword(auth, name + "@" + DOMAIN, pass);
      /* Même document de départ que celui créé par Admifreeble */
      await setDoc(doc(db, "users", cred.user.uid), { name, created: serverTimestamp(), data: {} }, { merge: true }).catch(() => {});
    } else if (mode === "parent") {
      pendingParentName = $("#f-pname").value.trim().slice(0, 80);
      const cred = await createUserWithEmailAndPassword(auth, id, pass);
      await updateProfile(cred.user, { displayName: pendingParentName }).catch(() => {});
    } else await signInWithEmailAndPassword(auth, loginEmail(id), pass);
    msg.textContent = "";
  } catch (err) { msg.textContent = errText(err); }
  finally { submit.disabled = false; }
});
$("#f-reset").addEventListener("click", async () => {
  const m = $("#f-user").value.trim();
  if (!m.includes("@") || isAdmiMail(m)) { msg.textContent = "Écris d’abord ton adresse e-mail de parent dans le champ ci-dessus."; return; }
  try { await sendPasswordResetEmail(auth, m); msg.textContent = "E-mail envoyé : pense à regarder dans les spams."; }
  catch (err) { msg.textContent = errText(err); }
});
$$("[data-sign-out]").forEach(b => b.addEventListener("click", () => signOut(auth)));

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

let user = null, sub = { plan: "free" }, period = "mois", admin = false, pendingParentName = "";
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
  if (u && !isAdmiMail(u.email)) loadParent(u);
  else if (u) { loadAccount(u); loadMyParents(); }
  else { user = null; setMode(mode); show("gate"); setTimeout(() => $("#f-user").focus({ preventScroll: true }), 60); }
});

/* ---------- Mot de passe ---------- */
const pwForm = (f, mm, o, n) => $(f).addEventListener("submit", async e => {
  e.preventDefault();
  const m = $(mm), old = $(o).value, nw = $(n).value;
  if (nw.length < 6) { m.textContent = "Nouveau mot de passe trop court : 6 caractères minimum."; return; }
  m.textContent = "Un instant…";
  try {
    await reauthenticateWithCredential(auth.currentUser, EmailAuthProvider.credential(auth.currentUser.email, old));
    await updatePassword(auth.currentUser, nw);
    m.textContent = "C’est fait : ton mot de passe est changé pour les quatre applis.";
    e.target.reset();
  } catch (err) { m.textContent = errText(err); }
});
pwForm("#pw-form", "#pw-msg", "#pw-old", "#pw-new");
pwForm("#ppw-form", "#ppw-msg", "#ppw-old", "#ppw-new");

/* =====================================================================
   COMPTES PARENTS
   - Le lien parent ↔ enfant, c'est mieseg/{enfant}/viewers/{parent} (celui de Mieseg) : seul l'enfant
     peut le créer. Le parent voit alors ses notes dans Mieseg et son abonnement ici.
   - parents/{parent} : profil + code à 8 caractères ; codesParents/{code} : pour retrouver le parent.
   - parents/{parent}/enfants/{enfant} : la liste affichée dans l'espace parent.
   ===================================================================== */
const ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCode = () => { const r = new Uint32Array(8); crypto.getRandomValues(r); return [...r].map(v => ALPHA[v % ALPHA.length]).join(""); };
const showCode = c => c ? c.slice(0, 4) + "-" + c.slice(4) : "········";
const normCode = v => String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const iso = () => new Date().toISOString();
const MIESEG_URL = "https://mart123z.github.io/moyennes-ieseg/";
function genPassword() {
  const W = ["Soleil", "Tigre", "Nuage", "Piano", "Cerise", "Fusee", "Orange", "Lune", "Rocher", "Vague", "Plume", "Etoile", "Jardin", "Caramel", "Bambou", "Comete"];
  const r = new Uint32Array(3); crypto.getRandomValues(r);
  return `${W[r[0] % W.length]}-${W[r[1] % W.length]}-${1000 + (r[2] % 9000)}`;
}
let parent = null;

async function loadParent(u) {
  user = u;
  show("parent");
  let p = null;
  try { const s = await getDoc(doc(db, "parents", u.uid)); if (s.exists()) p = s.data(); } catch (e) {}
  if (!p) {
    /* Premier passage (ou compte parent créé avant dans Mieseg) : on crée le profil et le code */
    const name = (pendingParentName || u.displayName || u.email.split("@")[0]).slice(0, 80);
    p = { name, email: u.email.slice(0, 200), code: "", createdAt: iso() };
    for (let i = 0; i < 4 && !p.code; i++) {
      const c = newCode();
      try {
        const ex = await getDoc(doc(db, "codesParents", c));
        if (ex.exists()) continue;
        await setDoc(doc(db, "codesParents", c), { parent: u.uid, name: p.name, email: p.email, createdAt: p.createdAt });
        p.code = c;
      } catch (e) { break; }
    }
    if (p.code) await setDoc(doc(db, "parents", u.uid), p).catch(() => {});
  }
  parent = p;
  $$("[data-pname]").forEach(e => e.textContent = p.name);
  $("[data-pcode]").textContent = p.code ? showCode(p.code) : "indisponible";
  if (!p.code) $("[data-kids-note]").textContent = "Le code parent n’a pas pu être créé : les règles Firestore ne sont peut-être pas encore à jour.";
  $("#kid-pass").value = genPassword();
  loadKids();
}

async function loadKids() {
  const box = $("[data-kids]");
  let kids = [];
  try { kids = (await getDocs(collection(db, "parents", user.uid, "enfants"))).docs.map(d => ({ uid: d.id, ...d.data() })); } catch (e) {}
  /* Compte parent créé depuis Mieseg : on reprend l'enfant déjà relié */
  let mp = null;
  try { const s = await getDoc(doc(db, "miesegParents", user.uid)); if (s.exists()) mp = s.data(); } catch (e) {}
  if (mp && mp.studentUid && !kids.some(k => k.uid === mp.studentUid)) {
    try { await setDoc(doc(db, "parents", user.uid, "enfants", mp.studentUid), { name: String(mp.studentName || "Mon enfant").slice(0, 80), createdAt: iso() }); kids.push({ uid: mp.studentUid, name: mp.studentName }); } catch (e) {}
  }
  /* Mieseg n'affiche qu'un enfant par compte parent : on lui indique le premier */
  if (!mp && kids.length) {
    try { await setDoc(doc(db, "miesegParents", user.uid), { studentUid: kids[0].uid, studentName: String(kids[0].name || "").slice(0, 80), createdAt: iso() }); mp = { studentUid: kids[0].uid }; } catch (e) {}
  }
  if (!kids.length) { box.innerHTML = `<p class="empty">Aucun enfant relié pour l’instant. Crée son compte ci-dessus, ou donne-lui ton code parent.</p>`; $("[data-kids-note]").textContent = ""; return; }
  const subs = await Promise.all(kids.map(k => getDoc(doc(db, "abonnements", k.uid)).then(s => s.exists() ? s.data() : { plan: "free" }).catch(() => ({ plan: "free" }))));
  const kidPay = (plan, k) => { const u = PAY[plan] && PAY[plan][period]; return u ? u + (u.includes("?") ? "&" : "?") + "client_reference_id=" + encodeURIComponent(k.uid) : ""; };
  box.innerHTML = kids.map((k, i) => {
    const sb = subs[i], pl = PLAN[sb.plan] ? sb.plan : "free";
    const acts = [`<a class="btn btn-line" href="${MIESEG_URL}" rel="noopener">${mp && mp.studentUid === k.uid ? "Voir ses notes" : "Mieseg"}</a>`];
    if (pl === "free") { acts.push(btn("Abonner en Pro", kidPay("pro", k), "btn-main")); acts.push(btn("Abonner en Ultra", kidPay("ultra", k))); }
    else if (pl === "pro") acts.push(btn("Passer en Ultra", PORTAL || kidPay("ultra", k), "btn-main"));
    acts.push(`<button type="button" class="btn btn-line" data-unlink="${esc(k.uid)}">Retirer</button>`);
    return `<article class="kid" data-plan="${pl}"><div class="kid-top"><div class="kid-av">${esc(String(k.name || "?").slice(0, 1).toUpperCase())}</div>
      <div><b>${esc(k.name || "Mon enfant")}</b><span>${esc(PLAN[pl].name)}${pl !== "free" && sb.fin ? " · jusqu’au " + fmtDate(sb.fin) : ""}</span></div>
      <span class="chip-st" data-st="${pl === "free" ? "free" : "actif"}">${esc(PLAN[pl].name)}</span></div>
      <div class="plan-actions">${acts.join("")}</div></article>`;
  }).join("");
  $("[data-kids-note]").textContent = kids.length > 1
    ? "Dans Mieseg, ton compte parent affiche les notes de " + (kids.find(k => mp && k.uid === mp.studentUid) || kids[0]).name + "."
    : "Les abonnements payants ouvrent bientôt.";
}

$("[data-kids]").addEventListener("click", async e => {
  const b = e.target.closest("[data-unlink]"); if (!b) return;
  if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Confirmer le retrait"; return; }
  const kid = b.dataset.unlink; b.disabled = true;
  try {
    await deleteDoc(doc(db, "parents", user.uid, "enfants", kid));
    await deleteDoc(doc(db, "mieseg", kid, "viewers", user.uid)).catch(() => {});
    const s = await getDoc(doc(db, "miesegParents", user.uid)).catch(() => null);
    if (s && s.exists() && s.data().studentUid === kid) await deleteDoc(doc(db, "miesegParents", user.uid)).catch(() => {});
    loadKids();
  } catch (err) { b.disabled = false; $("[data-kids-note]").textContent = errText(err); }
});

$("#copy-code").addEventListener("click", async e => {
  try { await navigator.clipboard.writeText(showCode(parent && parent.code)); e.target.textContent = "Copié !"; } catch (err) { e.target.textContent = showCode(parent && parent.code); }
});
$("#kid-gen").addEventListener("click", () => $("#kid-pass").value = genPassword());

/* Créer le compte de l'enfant : une application Firebase à part, pour ne pas déconnecter le parent */
$("#kid-form").addEventListener("submit", async e => {
  e.preventDefault();
  const m = $("#kid-msg"), name = $("#kid-user").value.trim().toLowerCase(), pw = $("#kid-pass").value;
  if (!/^[a-z0-9._-]{3,24}$/.test(name)) { m.textContent = "Nom d’utilisateur : 3 à 24 caractères, lettres sans accent, chiffres, point, tiret ou _."; return; }
  if (pw.length < 6) { m.textContent = "Mot de passe trop court : 6 caractères minimum."; return; }
  if (!parent || !parent.code) { m.textContent = "Ton espace parent n’est pas encore prêt. Recharge la page."; return; }
  m.textContent = "Création du compte…";
  const sec = initializeApp(window.FIREBASE_CONFIG, "enfant-" + Date.now());
  const sAuth = getAuth(sec), sDb = getFirestore(sec);
  try {
    await setPersistence(sAuth, inMemoryPersistence);
    const cred = await createUserWithEmailAndPassword(sAuth, name + "@" + DOMAIN, pw);
    const kid = cred.user.uid;
    await setDoc(doc(sDb, "users", kid), { name, created: serverTimestamp(), data: {} });
    await setDoc(doc(sDb, "mieseg", kid, "viewers", user.uid), { name: parent.name, email: parent.email, createdAt: iso() });
    await setDoc(doc(sDb, "parents", user.uid, "enfants", kid), { name, createdAt: iso() });
    m.textContent = "";
    const out = $("#kid-creds");
    out.textContent = `Compte créé pour Admifreeble, Scrollib, Mieseg et SAiM\nNom d’utilisateur : ${name}\nMot de passe : ${pw}`;
    out.hidden = false;
    e.target.reset(); $("#kid-pass").value = genPassword();
    loadKids();
  } catch (err) { m.textContent = errText(err); }
  finally { try { await signOut(sAuth); } catch (e2) {} try { await deleteApp(sec); } catch (e2) {} }
});

/* ---------- Côté élève : les parents reliés ---------- */
const MAX_PARENTS = 3;
async function loadMyParents() {
  const box = $("[data-parents-list]");
  let list = [];
  try { list = (await getDocs(collection(db, "mieseg", user.uid, "viewers"))).docs.map(d => ({ uid: d.id, ...d.data() })); } catch (e) {}
  box.innerHTML = list.length ? list.map(p => `<li><div><b>${esc(p.name || "Parent")}</b><span>${esc(p.email || "")}</span></div>
    <button type="button" class="btn btn-line" data-rmp="${esc(p.uid)}">Retirer l’accès</button></li>`).join("") : `<li class="empty">Aucun parent relié.</li>`;
  $("#code-form").hidden = list.length >= MAX_PARENTS;
}
$("[data-parents-list]").addEventListener("click", async e => {
  const b = e.target.closest("[data-rmp]"); if (!b) return;
  if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Confirmer le retrait"; return; }
  b.disabled = true;
  try {
    await deleteDoc(doc(db, "mieseg", user.uid, "viewers", b.dataset.rmp));
    await deleteDoc(doc(db, "parents", b.dataset.rmp, "enfants", user.uid)).catch(() => {});
    loadMyParents();
  } catch (err) { b.disabled = false; $("#code-msg").textContent = errText(err); }
});
$("#code-form").addEventListener("submit", async e => {
  e.preventDefault();
  const m = $("#code-msg"), code = normCode($("#code-in").value);
  if (code.length !== 8) { m.textContent = "Le code parent a 8 caractères (par exemple K7P2-M9QX)."; return; }
  m.textContent = "Vérification…";
  try {
    const s = await getDoc(doc(db, "codesParents", code));
    if (!s.exists()) { m.textContent = "Ce code ne correspond à aucun compte parent."; return; }
    const p = s.data();
    if (p.parent === user.uid) { m.textContent = "C’est ton propre code."; return; }
    await setDoc(doc(db, "mieseg", user.uid, "viewers", p.parent), { name: String(p.name || "Parent").slice(0, 80), email: String(p.email || "").slice(0, 200), createdAt: iso() });
    await setDoc(doc(db, "parents", p.parent, "enfants", user.uid), { name: user.email.split("@")[0], createdAt: iso() });
    m.textContent = `${p.name} peut maintenant suivre ton compte.`;
    e.target.reset(); loadMyParents();
  } catch (err) { m.textContent = errText(err); }
});
