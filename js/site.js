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

/* ---------- La flèche de SAM qui s'étire le long de la page (accueil) ----------
   Le trait du visage de SAM continue : sa flèche quitte le logo et descend en suivant le scroll.
   Le trait part à l'épaisseur du logo puis s'affine. */
const home = $("#home"), trailBox = $(".trail");
if (home && trailBox && hero) {
  const NS = "http://www.w3.org/2000/svg";
  const dark = matchMedia("(prefers-color-scheme: dark)");
  const COL = () => dark.matches
    ? { adm: "#E4596D", scr: "#B9A4F2", mie: "#8DB4EE", cyc: ["#E4596D", "#B9A4F2", "#8DB4EE"] }
    : { adm: "#A3172C", scr: "#5B3FA0", mie: "#1F4E8C", cyc: ["#A3172C", "#5B3FA0", "#1F4E8C"] };
  const mix = (a, b, t) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - t) + parseInt(b.substr(i, 2), 16) * t).toString(16).padStart(2, "0")).join("");
  /* Flèche du logo SAiM (repère du logo) : pointe et deux branches */
  const TIP = [66.24, 24.41], WING = [[56.26, 25.07], [61.30, 15.72]];
  let svg, line, rib, head1, samples = [], total = 0, shown = 0, target = 0, W = 0, H = 0;
  let w0 = 20, wEnd = 6, taper = 600, wings = null;

  /* Courbe lisse (Catmull-Rom), tangentes horizontales bornées pour rester dans la marge */
  let TX = 1e9;
  const smooth = pts => {
    const tan = i => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; return [Math.max(-TX, Math.min(TX, (b[0] - a[0]) / 6)), (b[1] - a[1]) / 6]; };
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p1 = pts[i], p2 = pts[i + 1], m1 = tan(i), m2 = tan(i + 1);
      d += `C${(p1[0] + m1[0]).toFixed(1)} ${(p1[1] + m1[1]).toFixed(1)} ${(p2[0] - m2[0]).toFixed(1)} ${(p2[1] - m2[1]).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    }
    return d;
  };
  const width = l => l >= taper ? wEnd : wEnd + (w0 - wEnd) * (1 + Math.cos(Math.PI * l / taper)) / 2;

  function build() {
    const face = hero.querySelector(".pD"), arrow = hero.querySelector(".pR");
    if (!face || !arrow) return;
    W = home.clientWidth; H = home.scrollHeight;
    const hb = home.getBoundingClientRect();
    const top = el => el.getBoundingClientRect().top - hb.top;
    /* Pointe et direction de la flèche du logo, en coordonnées de la page */
    const m = arrow.getScreenCTM();
    const toPage = ([x, y]) => { const q = new DOMPoint(x, y).matrixTransform(m); return [q.x - hb.left, q.y - hb.top]; };
    const tip = toPage(TIP), wa = toPage(WING[0]), wb = toPage(WING[1]);
    const unit = Math.hypot(...[0, 1].map(k => toPage([1, 0])[k] - toPage([0, 0])[k]));
    w0 = 8.46 * unit;
    /* Direction du trait à la pointe : bissectrice des deux branches, retournée */
    let dx = tip[0] - (wa[0] + wb[0]) / 2, dy = tip[1] - (wa[1] + wb[1]) / 2; const dm = Math.hypot(dx, dy); dx /= dm; dy /= dm;
    /* Branches exprimées dans le repère (direction, normale) pour les garder quand le trait tourne */
    const nx = -dy, ny = dx, rel = p => [(p[0] - tip[0]) * dx + (p[1] - tip[1]) * dy, (p[0] - tip[0]) * nx + (p[1] - tip[1]) * ny];
    wings = [rel(wa), rel(wb)];

    const secs = $$("[data-trail]", home).slice(1);
    const wrapW = Math.min(1180, W - 40), gut = (W - wrapW) / 2;
    const L = Math.max(12, gut / 2), R = W - L;
    TX = Math.max(8, L * .8);
    wEnd = W < 700 ? 3.5 : 6; taper = W < 700 ? 420 : 700;
    const pts = [tip, [tip[0] + dx * w0 * 2.2, tip[1] + dy * w0 * 2.2]];
    const heroSec = hero.closest("section"), hBot = top(heroSec) + heroSec.offsetHeight;
    pts.push([tip[0] + (R - tip[0]) * .55, tip[1] + 30], [R - 25, tip[1] + 150], [R, tip[1] + 300], [R, hBot - 80]);
    secs.forEach((s, i) => {
      const side = i % 2 ? R : L;
      const y0 = top(s), h = s.offsetHeight;
      if (s.hasAttribute("data-trail-end")) { pts.push([side, y0 - 30], [W / 2 + (side === L ? -120 : 120), y0 + 20], [W / 2, y0 + 62]); return; }
      if (s.classList.contains("app") && gut >= 70) {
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
    const c = COL(), defs = document.createElementNS(NS, "defs"), grad = document.createElementNS(NS, "linearGradient");
    Object.entries({ id: "trailg", gradientUnits: "userSpaceOnUse", x1: 0, y1: 0, x2: 0, y2: H }).forEach(([k, v]) => grad.setAttribute(k, v));
    /* Même couleur que le logo à l'endroit où part la flèche, puis la couleur de chaque section */
    const stops = [[tip[1] / H, mix(c.cyc[0], c.cyc[1], .83)]];
    let k = 1;
    secs.forEach(s => {
      const key = s.dataset.trail, y = top(s), hh = s.offsetHeight;
      if (key === "saim") [0, .5, 1].forEach(f => stops.push([(y + hh * f) / H, c.cyc[k++ % 3]]));
      else stops.push([(y + hh * .25) / H, c[key]], [(y + hh * .75) / H, c[key]]);
    });
    stops.sort((a, b) => a[0] - b[0]).forEach(([o, col]) => { const st = document.createElementNS(NS, "stop"); st.setAttribute("offset", Math.max(0, Math.min(1, o)).toFixed(4)); st.setAttribute("stop-color", col); grad.appendChild(st); });
    defs.appendChild(grad); svg.appendChild(defs);
    line = document.createElementNS(NS, "path"); line.setAttribute("d", d); line.setAttribute("stroke", "url(#trailg)"); line.setAttribute("stroke-width", wEnd);
    rib = document.createElementNS(NS, "path"); rib.style.fill = "url(#trailg)"; rib.style.stroke = "none";
    head1 = document.createElementNS(NS, "path"); head1.setAttribute("stroke", "url(#trailg)");
    svg.append(rib, line, head1); trailBox.appendChild(svg);
    total = line.getTotalLength();
    samples = []; let ym = -1;
    for (let i = 0; i <= 800; i++) { const l = total * i / 800, p = line.getPointAtLength(l); ym = Math.max(ym, p.y); samples.push([l, ym]); }
    hero.classList.add("has-trail");
    computeTarget(); if (still) shown = total; paint();
  }

  function computeTarget() {
    if (still) { target = total; return; }
    if (!samples.length) return;
    const y = scrollY + innerHeight * .62 - (home.getBoundingClientRect().top + scrollY);
    if (scrollY < 4 || y <= samples[0][1]) { target = 0; return; }
    let lo = 0, hi = samples.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (samples[m][1] < y) lo = m + 1; else hi = m; }
    target = samples[lo][0];
  }

  /* Partie épaisse du début : un ruban qui s'affine (un trait SVG ne peut pas changer d'épaisseur) */
  function ribbon(upTo) {
    if (upTo < .5) return "";
    const n = Math.max(2, Math.ceil(upTo / 5)), left = [], right = [];
    for (let i = 0; i <= n; i++) {
      const l = upTo * i / n, p = line.getPointAtLength(l), q = line.getPointAtLength(Math.min(total, l + .5)), o = line.getPointAtLength(Math.max(0, l - .5));
      let tx = q.x - o.x, ty = q.y - o.y; const tm = Math.hypot(tx, ty) || 1; tx /= tm; ty /= tm;
      const hw = width(l) / 2;
      left.push(`${(p.x - ty * hw).toFixed(1)} ${(p.y + tx * hw).toFixed(1)}`); right.push(`${(p.x + ty * hw).toFixed(1)} ${(p.y - tx * hw).toFixed(1)}`);
    }
    return "M" + left.join("L") + "L" + right.reverse().join("L") + "Z";
  }

  function paint() {
    if (!line) return;
    const Lg = Math.max(0, shown);
    rib.setAttribute("d", ribbon(Math.min(Lg, taper)));
    if (Lg > taper) { line.style.visibility = ""; line.style.strokeDasharray = `${Lg - taper} ${total * 2}`; line.style.strokeDashoffset = String(-taper); }
    else line.style.visibility = "hidden";
    /* Pointe : mêmes branches que le logo, tournées dans la direction du trait, à l'échelle de l'épaisseur */
    const a = line.getPointAtLength(Lg), b = line.getPointAtLength(Math.max(0, Lg - 3)), f = line.getPointAtLength(Math.min(total, Lg + 3));
    let dx = Lg < 3 ? f.x - a.x : a.x - b.x, dy = Lg < 3 ? f.y - a.y : a.y - b.y; const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
    const w = width(Lg), sc = Math.max(w / w0, .62), nx = -dy, ny = dx;
    const P = ([u, v]) => `${(a.x + (u * dx + v * nx) * sc).toFixed(1)} ${(a.y + (u * dy + v * ny) * sc).toFixed(1)}`;
    head1.setAttribute("stroke-width", w.toFixed(2));
    head1.setAttribute("d", `M${P(wings[0])}L${a.x.toFixed(1)} ${a.y.toFixed(1)}L${P(wings[1])}`);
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
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(() => { build(); kick(); }));
}
