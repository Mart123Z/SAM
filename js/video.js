/* Vidéo publicitaire en bas de la page d'accueil.
   - Ordinateur : vidéo horizontale (version 2 par défaut).
   - Téléphone (700 px de large ou moins) : vidéo verticale.
   - Compte administrateur (« mat »), sur ordinateur : choix entre la version 1 et la version 2,
     retenu sur l'appareil. C'est un simple choix d'affichage : les fichiers restent publics. */
const PC = {
  1: { src: "video/pub-pc-1.mp4", poster: "video/pub-pc-1.jpg" },
  2: { src: "video/pub-pc-2.mp4", poster: "video/pub-pc-2.jpg" }
};
const MOBILE = { src: "video/pub-mobile.mp4", poster: "video/pub-mobile.jpg" };
const ADMIN_EMAIL = "mat@fiches-ieseg.example.com";   // même compte que dans regles-firestore.txt et js/compte.js
const KEY = "sam-pub-version";

const frame = document.getElementById("video-frame");
const video = document.getElementById("pub-video");
const panel = document.getElementById("video-admin");
const phone = matchMedia("(max-width: 700px)");

let isAdmin = false;
let version = 2;
try { if (localStorage.getItem(KEY) === "1") version = 1; } catch (e) {}

function apply() {
  if (!video) return;
  const mobile = phone.matches;
  const v = mobile ? MOBILE : PC[isAdmin ? version : 2];
  frame.classList.toggle("portrait", mobile);
  if (video.getAttribute("src") !== v.src) {
    video.pause();
    video.setAttribute("src", v.src);
    video.setAttribute("poster", v.poster);
    video.load();
  }
  if (panel) {
    panel.hidden = !(isAdmin && !mobile);
    panel.querySelectorAll("[data-pub]").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.pub === version)));
  }
}

phone.addEventListener ? phone.addEventListener("change", apply) : phone.addListener(apply);
panel && panel.addEventListener("click", e => {
  const b = e.target.closest("[data-pub]");
  if (!b) return;
  version = +b.dataset.pub;
  try { localStorage.setItem(KEY, String(version)); } catch (err) {}
  apply();
});
apply();

/* Le compte n'est lu qu'à l'approche de la vidéo, pour ne pas charger Firebase pour rien. */
let started = false;
async function checkAdmin() {
  if (started || !window.FIREBASE_CONFIG) return;
  started = true;
  try {
    const { initializeApp, getApps } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js");
    const { getAuth, onAuthStateChanged } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");
    const app = getApps()[0] || initializeApp(window.FIREBASE_CONFIG);
    onAuthStateChanged(getAuth(app), u => { isAdmin = !!u && u.email === ADMIN_EMAIL; apply(); });
  } catch (e) { /* sans connexion : la vidéo par défaut reste affichée */ }
}
if ("IntersectionObserver" in window && frame) {
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); checkAdmin(); } }, { rootMargin: "600px 0px" });
  io.observe(frame);
} else checkAdmin();
