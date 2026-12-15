/* Panel admin (compte « mat » seulement) : vue d'ensemble, tarifs (mode examen, promo), comptes,
   abonnements offerts (Pro ou Ultra avec une date de fin), rôles, journal.
   Firestore (projet « admifreeble ») — les règles réservent tout cela à l'administrateur :
     config/tarifs        prix normaux et « examen », mode examen, promo (lu par le site)
     comptes/{uid}         identifiant, e-mail, type, rôles (moderateur, beta)
     identifiants/{nom}, emails/{adresse}   pour retrouver un compte
     abonnements/{uid}     abonnement offert : { plan, periode: "offert", statut, debut, fin, source: "admin", motif }
     adminlog/{id}         journal */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, getDocs, setDoc, updateDoc, addDoc, collection, query, where, orderBy, limit, Timestamp, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { BASE, toNum, euro } from "./offres.js?v=3";

const ADMIN_MAIL = "mat@fiches-ieseg.example.com";
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const show = v => $$("[data-av]").forEach(e => e.hidden = e.dataset.av !== v);
const toDate = x => !x ? null : x.toDate ? x.toDate() : new Date(x);
const fmt = x => { const d = toDate(x); return d && !isNaN(d) ? d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "—"; };
const ymd = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const PLAN = { free: "Free", pro: "Pro", ultra: "Ultra" };
const ROLES = { moderateur: "Modérateur (annonces, calendrier, tickets)", beta: "Bêta-testeur" };

const app = initializeApp(window.FIREBASE_CONFIG);
const auth = getAuth(app), db = getFirestore(app);
let me = null;

async function log(text) { try { await addDoc(collection(db, "adminlog"), { text, ts: serverTimestamp(), by: "mat" }); loadLog(); } catch (e) {} }
const err = e => e && e.code === "permission-denied" ? "Refusé par Firebase : les règles Firestore ne sont pas à jour (recolle regles-firestore.txt)." : "Erreur : " + ((e && (e.code || e.message)) || "inconnue");

onAuthStateChanged(auth, u => {
  if (!u || String(u.email).toLowerCase() !== ADMIN_MAIL) { show("denied"); return; }
  me = u; show("home");
  loadKpis(); loadTarifs(); loadOffers(); loadLog();
});

/* ---------- Vue d'ensemble ---------- */
async function loadKpis() {
  const box = $("[data-kpis]");
  try {
    const [cs, ab, tk] = await Promise.all([getDocs(collection(db, "comptes")), getDocs(collection(db, "abonnements")), getDocs(query(collection(db, "tickets"), where("status", "==", "ouvert"))).catch(() => null)]);
    const now = new Date(), act = ab.docs.map(d => d.data()).filter(a => a.statut !== "expire" && !(toDate(a.fin) && toDate(a.fin) < now));
    const n = p => act.filter(a => a.plan === p).length, off = p => act.filter(a => a.plan === p && a.source === "admin").length;
    const st = cs.docs.filter(d => d.data().role !== "parent").length, pa = cs.docs.length - st;
    box.innerHTML = [[st, "comptes élèves" + (pa ? " · " + pa + " parents" : "")], [n("pro"), "Pro (dont " + off("pro") + " offerts)"], [n("ultra"), "Ultra (dont " + off("ultra") + " offerts)"], [tk ? tk.docs.length : "—", "tickets ouverts"]]
      .map(([v, l]) => '<div class="kpi"><b>' + v + "</b><span>" + esc(l) + "</span></div>").join("") +
      '<p class="plan-note" style="grid-column:1/-1;margin:0">Les comptes apparaissent ici après leur première connexion depuis cette mise à jour.</p>';
  } catch (e) { box.innerHTML = '<p class="empty">' + esc(err(e)) + "</p>"; }
}

/* ---------- Tarifs ---------- */
const PERS = ["mois", "semestre", "an"], PLANS = ["pro", "ultra"];
const EXAM_DEFAULT = { mois: { pro: "0,99 €", ultra: "2,99 €" } };
async function loadTarifs() {
  const f = $("#tarifs-form");
  let t = {};
  try { const s = await getDoc(doc(db, "config", "tarifs")); if (s.exists()) t = s.data(); } catch (e) { $("#tarifs-msg").textContent = err(e); }
  const P = t.prix || {};
  PERS.forEach(per => PLANS.forEach(pl => {
    f["n-" + per + "-" + pl].value = (P.normal && P.normal[per] && P.normal[per][pl]) || BASE[per][pl];
    f["e-" + per + "-" + pl].value = (P.examen && P.examen[per] && P.examen[per][pl]) || (EXAM_DEFAULT[per] && EXAM_DEFAULT[per][pl]) || BASE[per][pl];
  }));
  f.examen.checked = !!t.examen; f.examDebut.value = t.examDebut || ""; f.examFin.value = t.examFin || "";
  const pr = t.promo || {};
  f.promoOn.checked = !!pr.on; f.promoTexte.value = pr.texte || ""; f.promoPct.value = pr.pct || ""; f.promoPlans.value = pr.plans || "ultra"; f.promoFin.value = pr.fin || "";
}
$("#tarifs-form").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target, m = $("#tarifs-msg"), prix = { normal: {}, examen: {} };
  for (const per of PERS) for (const pl of PLANS) for (const [k, key] of [["n", "normal"], ["e", "examen"]]) {
    const n = toNum(f[k + "-" + per + "-" + pl].value);
    if (n == null || n < 0) { m.textContent = "Prix invalide : " + per + " · " + pl + "."; return; }
    (prix[key][per] = prix[key][per] || {})[pl] = euro(n);
  }
  const pct = Math.max(0, Math.min(90, Math.round(+f.promoPct.value || 0)));
  if (f.promoOn.checked && !pct) { m.textContent = "Indique le pourcentage de la promo."; return; }
  const data = { prix, examen: f.examen.checked, examDebut: f.examDebut.value || "", examFin: f.examFin.value || "",
    promo: { on: f.promoOn.checked, texte: f.promoTexte.value.trim().slice(0, 140), pct, plans: f.promoPlans.value, fin: f.promoFin.value || "" }, updated: serverTimestamp() };
  m.textContent = "Enregistrement…";
  try {
    await setDoc(doc(db, "config", "tarifs"), data);
    m.textContent = "Enregistré : le site affiche les nouveaux prix.";
    log("Tarifs enregistrés · mode examen " + (data.examen ? "activé" : "désactivé") + (data.promo.on ? " · promo −" + pct + " % (" + data.promo.plans + ")" : "") + " · mois Pro " + prix.normal.mois.pro + ", Ultra " + prix.normal.mois.ultra);
  } catch (x) { m.textContent = err(x); }
});

/* ---------- Comptes ---------- */
async function findUid(q) {
  q = q.trim().toLowerCase();
  if (!q) return null;
  const s = await getDoc(doc(db, q.includes("@") ? "emails" : "identifiants", q));
  return s.exists() ? s.data().uid : null;
}
async function accountCard(uid) {
  const [c, a] = await Promise.all([getDoc(doc(db, "comptes", uid)), getDoc(doc(db, "abonnements", uid))]);
  const p = c.exists() ? c.data() : {}, sub = a.exists() ? a.data() : { plan: "free" };
  const fin = toDate(sub.fin), expired = sub.statut === "expire" || (fin && fin < new Date());
  const plan = expired ? "free" : (PLAN[sub.plan] ? sub.plan : "free");
  const roles = Array.isArray(p.roles) ? p.roles : [];
  const def = new Date(); def.setMonth(def.getMonth() + 1);
  return '<article class="acc" data-uid="' + uid + '"><header><b>@' + esc(p.username || "?") + '</b><span class="pill p-' + plan + '">' + PLAN[plan] + "</span>" +
    (sub.source === "admin" && !expired ? '<span class="pill p-off">Offert</span>' : "") + (p.role === "parent" ? '<span class="pill">Parent</span>' : "") +
    '<small>' + esc(p.email || "pas d’e-mail") + " · créé le " + fmt(p.created) + (fin ? " · " + (expired ? "fini le " : "jusqu’au ") + fmt(fin) : "") + (sub.source && sub.source !== "admin" && !expired ? " · payé" : "") + "</small></header>" +
    '<div class="acc-f"><label>Offrir<select name="plan"><option value="ultra">Ultra</option><option value="pro">Pro</option></select></label><label>Jusqu’au<input type="date" name="fin" value="' + ymd(fin && !expired ? fin : def) + '"></label><label>Motif<input name="motif" maxlength="80" placeholder="Ambassadeur, concours…" value="' + esc(sub.motif || "") + '"></label></div>' +
    '<div class="acc-a"><button type="button" class="btn btn-main" data-act="give">Offrir</button>' + (plan !== "free" && sub.source === "admin" ? '<button type="button" class="btn btn-line" data-act="remove">Retirer l’offre</button>' : "") + "</div>" +
    '<div class="acc-r"><span>Rôles :</span>' + Object.entries(ROLES).map(([k, l]) => '<label class="ck"><input type="checkbox" data-role="' + k + '"' + (roles.includes(k) ? " checked" : "") + "> " + l + "</label>").join("") + "</div>" +
    '<p class="form-msg" role="status"></p></article>';
}
$("#find-form").addEventListener("submit", async e => {
  e.preventDefault();
  const m = $("#find-msg"), box = $("[data-found]"), q = $("#find-in").value;
  m.textContent = "Recherche…"; box.innerHTML = "";
  try {
    const uid = await findUid(q);
    if (!uid) { m.textContent = "Aucun compte trouvé pour « " + q.trim() + " ». Un ancien compte apparaît après sa prochaine connexion."; return; }
    box.innerHTML = await accountCard(uid); m.textContent = "";
  } catch (x) { m.textContent = err(x); }
});
$("[data-recent]").addEventListener("click", async () => {
  const m = $("#find-msg"), box = $("[data-found]");
  m.textContent = "Chargement…"; box.innerHTML = "";
  try {
    const s = await getDocs(query(collection(db, "comptes"), orderBy("created", "desc"), limit(20)));
    box.innerHTML = '<table class="adm-tbl"><thead><tr><th>Compte</th><th>E-mail</th><th>Type</th><th>Créé le</th><th></th></tr></thead><tbody>' +
      s.docs.map(d => { const p = d.data(); return "<tr><td>@" + esc(p.username) + "</td><td>" + esc(p.email || "—") + "</td><td>" + (p.role === "parent" ? "Parent" : "Élève") + "</td><td>" + fmt(p.created) + '</td><td><button type="button" class="btn btn-line" data-open="' + d.id + '">Ouvrir</button></td></tr>'; }).join("") + "</tbody></table>";
    m.textContent = s.docs.length ? "" : "Aucun compte pour l’instant.";
  } catch (x) { m.textContent = err(x); }
});
document.addEventListener("click", async e => {
  const o = e.target.closest("[data-open]");
  if (o) { $("[data-found]").innerHTML = await accountCard(o.dataset.open).catch(x => '<p class="empty">' + esc(err(x)) + "</p>"); return; }
  const b = e.target.closest(".acc [data-act]"); if (!b) return;
  const card = b.closest(".acc"), uid = card.dataset.uid, m = card.querySelector(".form-msg"), who = card.querySelector("header b").textContent;
  try {
    if (b.dataset.act === "give") {
      const plan = card.querySelector("[name=plan]").value, finV = card.querySelector("[name=fin]").value, motif = card.querySelector("[name=motif]").value.trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(finV)) { m.textContent = "Choisis une date de fin."; return; }
      const fin = new Date(finV + "T23:59:59");
      if (fin < new Date()) { m.textContent = "La date de fin est déjà passée."; return; }
      const cur = await getDoc(doc(db, "abonnements", uid)), c = cur.exists() ? cur.data() : null;
      if (c && c.source !== "admin" && c.statut !== "expire" && c.plan && c.plan !== "free" && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Il a un abonnement payé : remplacer ?"; return; }
      await setDoc(doc(db, "abonnements", uid), { plan, periode: "offert", statut: "actif", debut: serverTimestamp(), fin: Timestamp.fromDate(fin), renouvellement: false, source: "admin", motif });
      m.textContent = PLAN[plan] + " offert jusqu’au " + fmt(fin) + ".";
      log(PLAN[plan] + " offert à " + who + " jusqu’au " + fmt(fin) + (motif ? " (" + motif + ")" : ""));
      card.outerHTML = await accountCard(uid); loadOffers(); loadKpis();
    } else if (b.dataset.act === "remove") {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Confirmer ?"; return; }
      await setDoc(doc(db, "abonnements", uid), { plan: "free", statut: "expire", fin: Timestamp.fromDate(new Date()), renouvellement: false, source: "admin", periode: "offert" });
      log("Offre retirée à " + who);
      card.outerHTML = await accountCard(uid); loadOffers(); loadKpis();
    }
  } catch (x) { m.textContent = err(x); }
});
document.addEventListener("change", async e => {
  const r = e.target.closest(".acc [data-role]"); if (!r) return;
  const card = r.closest(".acc"), uid = card.dataset.uid, m = card.querySelector(".form-msg"), who = card.querySelector("header b").textContent;
  const roles = $$("[data-role]", card).filter(x => x.checked).map(x => x.dataset.role);
  try { await updateDoc(doc(db, "comptes", uid), { roles }); m.textContent = "Rôles enregistrés."; log("Rôles de " + who + " : " + (roles.map(k => ROLES[k].split(" (")[0]).join(", ") || "aucun")); }
  catch (x) { r.checked = !r.checked; m.textContent = err(x) + (x && x.code === "not-found" ? " (ce compte n’a pas encore de profil)" : ""); }
});

/* ---------- Abonnements offerts ---------- */
async function loadOffers() {
  const box = $("[data-offers]");
  try {
    const s = await getDocs(query(collection(db, "abonnements"), where("source", "==", "admin")));
    const now = new Date();
    const rows = await Promise.all(s.docs.map(async d => { const a = d.data(), c = await getDoc(doc(db, "comptes", d.id)).catch(() => null); return { uid: d.id, a, name: c && c.exists() ? c.data().username : d.id.slice(0, 6) }; }));
    const live = rows.filter(r => r.a.plan !== "free" && r.a.statut !== "expire" && !(toDate(r.a.fin) && toDate(r.a.fin) < now)).sort((x, y) => (toDate(x.a.fin) || 0) - (toDate(y.a.fin) || 0));
    box.innerHTML = live.length ? '<table class="adm-tbl"><thead><tr><th>Compte</th><th>Plan</th><th>Jusqu’au</th><th>Motif</th><th></th></tr></thead><tbody>' + live.map(r => {
      const days = Math.ceil(((toDate(r.a.fin) || now) - now) / 864e5);
      return "<tr><td>@" + esc(r.name) + '</td><td><span class="pill p-' + r.a.plan + '">' + PLAN[r.a.plan] + "</span></td><td>" + fmt(r.a.fin) + (days <= 7 ? ' <span class="pill p-warn">dans ' + days + " j</span>" : "") + "</td><td>" + esc(r.a.motif || "") + '</td><td><button type="button" class="btn btn-line" data-open="' + r.uid + '">Gérer</button></td></tr>';
    }).join("") + "</tbody></table>" : '<p class="empty">Aucun abonnement offert en cours.</p>';
  } catch (x) { box.innerHTML = '<p class="empty">' + esc(err(x)) + "</p>"; }
}

/* ---------- Journal ---------- */
async function loadLog() {
  const box = $("[data-log]");
  try {
    const s = await getDocs(query(collection(db, "adminlog"), orderBy("ts", "desc"), limit(30)));
    box.innerHTML = s.docs.length ? s.docs.map(d => { const l = d.data(), t = toDate(l.ts); return "<li><b>" + (t ? t.toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "") + "</b> " + esc(l.text) + "</li>"; }).join("") : '<li class="empty">Rien pour l’instant.</li>';
  } catch (x) { box.innerHTML = '<li class="empty">' + esc(err(x)) + "</li>"; }
}
