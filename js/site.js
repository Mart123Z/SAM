/* SAM — site vitrine : menu, apparitions, mascotte, plans et flèche qui suit le scroll. */
import { samSVG, samState } from "./sam.js?v=1";

/* ---------- Réglages faciles à changer ---------- */
/* Prix affichés (repris de la maquette « Abonnements »). */
export const PRICES = {
  mois: { pro: "0,99 €", ultra: "2,99 €", proSub: "par mois", ultraSub: "par mois", note: "Sans engagement, résiliable à tout moment." },
  semestre: { pro: "5,49 €", ultra: "14,99 €", proSub: "pour 6 mois, soit 0,92 € par mois", ultraSub: "pour 6 mois, soit 2,50 € par mois", note: "Payé une fois pour 6 mois, idéal pour une période de partiels. Sans renouvellement automatique." },
  an: { pro: "9,99 €", ultra: "24,99 €", proSub: "par an, soit 0,83 € par mois", ultraSub: "par an, soit 2,08 € par mois", note: "Payé une fois par an : Pro −16 %, Ultra −30 % par rapport au mensuel." }
};
/* Liens de paiement (Stripe, Lemon Squeezy…). Laisser vide tant que la vente n'est pas ouverte :
   le bouton affiche alors « Bientôt disponible ». */
const PAY = {
  pro: { mois: "", semestre: "", an: "" },
  ultra: { mois: "", semestre: "", an: "" }
};
const FREE_URL = "https://mart123z.github.io/admifreeble/";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- En-tête ---------- */
const head = $(".head");
const onScrollHead = () => head && head.classList.toggle("scrolled", scrollY > 8);
addEventListener("scroll", onScrollHead, { passive: true }); onScrollHead();
const menuBtn = $(".menu-btn"), nav = $("#nav");
if (menuBtn && nav) {
  menuBtn.addEventListener("click", () => {
    const open = !nav.classList.contains("open");
    nav.classList.toggle("open", open); menuBtn.setAttribute("aria-expanded", String(open));
  });
  nav.addEventListener("click", e => { if (e.target.closest("a")) { nav.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); } });
}
$$("[data-year]").forEach(e => e.textContent = new Date().getFullYear());

/* ---------- Apparitions au scroll ---------- */
if ("IntersectionObserver" in window && !still) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px", threshold: .08 });
  $$(".reveal").forEach(e => io.observe(e));
} else $$(".reveal").forEach(e => e.classList.add("in"));

/* ---------- SAM ---------- */
const hero = $("#hero-sam");
if (hero) {
  hero.innerHTML = samSVG();
  hero.addEventListener("click", () => samState(hero, "wake"));
}
const stage = $("#stage-sam");
if (stage) {
  stage.innerHTML = samSVG();
  stage.addEventListener("click", () => samState(stage, "happy"));
  $$(".states button").forEach(b => b.addEventListener("click", () => {
    $$(".states button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    samState(stage, b.dataset.state);
  }));
}
$$(".mini-sam").forEach(e => e.innerHTML = samSVG());
$$("[data-sam]").forEach(el => {
  el.innerHTML = samSVG();
  el.addEventListener("click", () => samState(el, "wake"));
});

/* ---------- Plans ---------- */
const CHECK = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.5l3.2 3.2L15 7"/></svg>';
const li = t => `<li>${CHECK}<span>${t}</span></li>`;
function planCards(p) {
  const v = PRICES[p];
  const btn = (plan, label, cls) => {
    const url = PAY[plan][p];
    return url ? `<a class="btn ${cls}" href="${url}" rel="noopener">${label}</a>`
      : `<span class="btn ${cls}" aria-disabled="true">Bientôt disponible</span>`;
  };
  return `
  <article class="plan free">
    <div><div class="label">SAM</div><h3>Free</h3></div>
    <div><div class="price">0 €</div><div class="per">Pour toujours</div></div>
    <ul>${["Toutes les synthèses, fiches, flashcards et QCM", "Calcul des moyennes et export PDF", "Un compte pour les quatre applications"].map(li).join("")}</ul>
    <a class="btn btn-line" href="${FREE_URL}">Commencer gratuitement</a>
  </article>
  <article class="plan pro">
    <div><div class="label">SAM</div><h3>Pro</h3></div>
    <div><div class="price">${v.pro}</div><div class="per">${v.proSub}</div></div>
    <ul>${["Tout ce qui est dans Free", "Stylet et notes sur les synthèses, simulateur de notes", "Examens blancs et révision sans limite dans Scrollib", "<b>SAM inclus</b> : à la voix, 5 clés d’API, 3 conversations sauvegardées"].map(li).join("")}</ul>
    ${btn("pro", "Choisir Pro", "btn-line")}
  </article>
  <article class="plan ultra">
    <div><div class="label">SAM <span class="tag">LE PLUS COMPLET</span></div><h3>Ultra</h3></div>
    <div><div class="price">${v.ultra}</div><div class="per">${v.ultraSub}</div></div>
    <ul>${["Tout ce qui est dans Pro", "<b>SAM connecté à tes cours, à tes notes et aux 4 applications</b>", "Stylet partout et whiteboard pour chaque chapitre", "Comptes parents dans Mieseg", "Clés d’API illimitées et bêtas en avant-première"].map(li).join("")}</ul>
    ${btn("ultra", "Choisir Ultra", "")}
  </article>`;
}
const cards = $("[data-plan-cards]");
if (cards) {
  const setPeriod = p => {
    $$("[data-period]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.period === p)));
    $$("[data-note]").forEach(n => n.textContent = PRICES[p].note);
    cards.innerHTML = planCards(p);
    $$("[data-price]").forEach(e => { const [plan, k] = e.dataset.price.split("."); e.textContent = PRICES[p][plan + (k || "")]; });
  };
  $$("[data-period]").forEach(b => b.addEventListener("click", () => setPeriod(b.dataset.period)));
  setPeriod("an");
}

/* ---------- Q&R : recherche ---------- */
const search = $("#q-search");
if (search) {
  const norm = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  search.addEventListener("input", () => {
    const q = norm(search.value.trim());
    let hits = 0;
    $$("details.q").forEach(d => {
      const ok = !q || norm(d.textContent).includes(q);
      d.hidden = !ok; if (ok) hits++;
      if (q && ok) d.open = true;
    });
    $$(".faq-group").forEach(g => g.hidden = !$$("details.q", g).some(d => !d.hidden));
    const nh = $(".no-hit"); if (nh) nh.style.display = hits ? "none" : "block";
  });
  if (location.hash) { const d = document.getElementById(location.hash.slice(1)); if (d && d.tagName === "DETAILS") d.open = true; }
}

/* ---------- La flèche de SAM qui traverse la page (accueil) : voir trail.js ---------- */
if ($("#home") && hero) import("./trail.js?v=6").then(m => m.startTrail(hero, still));
