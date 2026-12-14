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
  hero.innerHTML = samSVG(still ? "" : "draw");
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

/* ---------- La flèche qui suit le scroll (page d'accueil) ---------- */
const home = $("#home"), trailBox = $(".trail");
if (home && trailBox) {
  const NS = "http://www.w3.org/2000/svg";
  const dark = matchMedia("(prefers-color-scheme: dark)");
  const COL = () => dark.matches
    ? { adm: "#E4596D", scr: "#B9A4F2", mie: "#8DB4EE", cyc: ["#E4596D", "#B9A4F2", "#8DB4EE"] }
    : { adm: "#A3172C", scr: "#5B3FA0", mie: "#1F4E8C", cyc: ["#A3172C", "#5B3FA0", "#1F4E8C"] };
  let svg, ghost, line, head1, grad, samples = [], total = 0, shown = 0, target = 0, W = 0, H = 0;

  /* Courbe lisse passant par tous les points (Catmull-Rom -> Bézier). */
  const smooth = pts => {
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    }
    return d;
  };

  function build() {
    W = home.clientWidth; H = home.scrollHeight;
    const secs = $$("[data-trail]", home);
    const hb = home.getBoundingClientRect();
    const top = el => el.getBoundingClientRect().top - hb.top;
    const wrapW = Math.min(1180, W - 40), gut = (W - wrapW) / 2;
    const L = Math.max(10, gut / 2), R = W - L, wide = gut >= 70, r = Math.min(34, gut * .32);
    const pts = [];
    /* Départ : la flèche de SAM, dans le héros */
    const hs = $("#hero-sam"); let side = R;
    if (hs) { const b = hs.getBoundingClientRect(); const x = b.left - hb.left, y = b.top - hb.top; pts.push([x + b.width * .74, y + b.height * .2], [x + b.width * 1.02, y + b.height * .02], [Math.min(R, x + b.width * 1.5), y + b.height * .3]); }
    secs.forEach((s, i) => {
      if (i === 0) { const y0 = top(s), h = s.offsetHeight; pts.push([R, y0 + h * .55], [R, y0 + h - 40]); return; }
      side = i % 2 ? L : R;
      const y0 = top(s), h = s.offsetHeight, end = s.hasAttribute("data-trail-end");
      if (end) { pts.push([side, y0 - 30], [W / 2 + (side === L ? -120 : 120), y0 + 20], [W / 2, y0 + 62]); return; }
      const app = s.classList.contains("app");
      if (app && wide) {
        /* Une boucle, comme dans les logos (cycloïde allongée : le trait descend, fait un tour et repart) */
        const cy = y0 + h * .42, b = Math.min(30, gut * .22), c = b * .45, dir = side === L ? 1 : -1;
        pts.push([side, y0 + 50]);
        for (let j = 1; j < 16; j++) { const t = (j / 16) * 2 * Math.PI; pts.push([side - dir * b * Math.cos(t), cy + c * (t - Math.PI) - b * Math.sin(t)]); }
        pts.push([side, y0 + h - 50]);
      } else pts.push([side, y0 + Math.min(70, h * .2)], [side, y0 + h - Math.min(70, h * .2)]);
    });
    const d = smooth(pts);

    trailBox.innerHTML = "";
    svg = document.createElementNS(NS, "svg");
    svg.setAttribute("width", W); svg.setAttribute("height", H); svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const c = COL(), defs = document.createElementNS(NS, "defs");
    grad = document.createElementNS(NS, "linearGradient");
    Object.entries({ id: "trailg", gradientUnits: "userSpaceOnUse", x1: 0, y1: 0, x2: 0, y2: H }).forEach(([k, v]) => grad.setAttribute(k, v));
    let k = 0;
    const stops = [];
    secs.forEach(s => {
      const key = s.dataset.trail, y = top(s), h = s.offsetHeight;
      if (key === "saim") { [0, .5, 1].forEach(f => stops.push([(y + h * f) / H, c.cyc[k++ % 3]])); }
      else stops.push([(y + h * .25) / H, c[key]], [(y + h * .75) / H, c[key]]);
    });
    stops.sort((a, b) => a[0] - b[0]).forEach(([o, col]) => { const st = document.createElementNS(NS, "stop"); st.setAttribute("offset", Math.max(0, Math.min(1, o)).toFixed(4)); st.setAttribute("stop-color", col); grad.appendChild(st); });
    defs.appendChild(grad); svg.appendChild(defs);
    const sw = W < 700 ? 3.5 : 6;
    ghost = document.createElementNS(NS, "path"); ghost.setAttribute("d", d); ghost.setAttribute("stroke", "url(#trailg)"); ghost.setAttribute("stroke-width", sw * .5); ghost.setAttribute("stroke-dasharray", "1 12"); ghost.setAttribute("opacity", ".35");
    line = document.createElementNS(NS, "path"); line.setAttribute("d", d); line.setAttribute("stroke", "url(#trailg)"); line.setAttribute("stroke-width", sw);
    head1 = document.createElementNS(NS, "path"); head1.setAttribute("stroke", "url(#trailg)"); head1.setAttribute("stroke-width", sw);
    svg.append(ghost, line, head1); trailBox.appendChild(svg);
    total = line.getTotalLength();
    line.style.strokeDasharray = `${total} ${total + 50}`;
    /* Échantillons : pour chaque longueur, la hauteur la plus basse atteinte jusque-là */
    samples = []; let ym = -1;
    for (let i = 0; i <= 600; i++) { const l = total * i / 600, p = line.getPointAtLength(l); ym = Math.max(ym, p.y); samples.push([l, ym]); }
    shown = still ? total : Math.min(shown, total);
    computeTarget(); if (still) shown = total; paint();
  }

  function computeTarget() {
    if (still) { target = total; return; }
    const y = scrollY + innerHeight * .62 - (home.getBoundingClientRect().top + scrollY);
    let lo = 0, hi = samples.length - 1;
    if (!samples.length) return;
    if (y <= samples[0][1]) { target = 0; return; }
    while (lo < hi) { const m = (lo + hi) >> 1; if (samples[m][1] < y) lo = m + 1; else hi = m; }
    target = samples[lo][0];
  }

  function paint() {
    if (!line) return;
    const L = Math.max(0.01, shown);
    line.style.strokeDasharray = `${L} ${total + 50}`; line.style.strokeDashoffset = "0";
    const a = line.getPointAtLength(L), b = line.getPointAtLength(Math.max(0, L - 6));
    let dx = a.x - b.x, dy = a.y - b.y; const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
    const s = W < 700 ? 11 : 17, wx = -dy, wy = dx;
    head1.setAttribute("d", shown < 4 ? "" : `M${(a.x - dx * s + wx * s * .8).toFixed(1)} ${(a.y - dy * s + wy * s * .8).toFixed(1)}L${a.x.toFixed(1)} ${a.y.toFixed(1)}L${(a.x - dx * s - wx * s * .8).toFixed(1)} ${(a.y - dy * s - wy * s * .8).toFixed(1)}`);
  }

  let raf = 0;
  const loop = () => {
    const diff = target - shown;
    if (Math.abs(diff) < .5) { shown = target; paint(); raf = 0; return; }
    shown += diff * .12; paint(); raf = requestAnimationFrame(loop);
  };
  const kick = () => { computeTarget(); if (!raf) raf = requestAnimationFrame(loop); };
  addEventListener("scroll", kick, { passive: true });
  let rt; const rebuild = () => { clearTimeout(rt); rt = setTimeout(() => { build(); kick(); }, 120); };
  addEventListener("resize", rebuild);
  dark.addEventListener && dark.addEventListener("change", rebuild);
  if ("ResizeObserver" in window) new ResizeObserver(rebuild).observe(home);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { build(); kick(); });
}
