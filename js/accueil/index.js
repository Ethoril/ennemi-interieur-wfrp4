// Accueil : le décor suit le défilement (comète, ville, calendrier, groupe, rubriques, Morrslieb).
import { creerCiel } from './ciel.js';
import { dessinerVolets } from './illustrations.js';

// 'peinte' ou 'dessinee' (en réserve). index.html?ville=dessinee la montre sans rien changer au site.
const VILLE = 'peinte';
const demandee = new URLSearchParams(location.search).get('ville');
const nomVille = ['peinte', 'dessinee'].includes(demandee) ? demandee : VILLE;

// Un jeu de positions par chapitre ; on glisse de l'une à l'autre.
// cx, cy, cz : comète (place, taille) ; mx, my, mr : Morrslieb (place, rayon) ; f : visage de la lune ;
// h : hauteur du regard ; v : descente de la ville ; o : voile sombre derrière les textes.
const ETAPES = [
    { cx: -.03, cy: .17, cz: 1, mx: .335, my: .07, mr: .036, f: 0, h: 0, v: 0, o: 0 },
    { cx: -.14, cy: .27, cz: 1.45, mx: -.65, my: .55, mr: .04, f: 0, h: .55, v: .62, o: .05 },
    { cx: .24, cy: .30, cz: .62, mx: -.72, my: .40, mr: .05, f: 0, h: .18, v: 0, o: .10 },
    { cx: .60, cy: .52, cz: .3, mx: .44, my: .40, mr: .07, f: 0, h: .42, v: .55, o: .42 },
    { cx: .70, cy: .60, cz: .2, mx: .40, my: .34, mr: .12, f: 0, h: .50, v: .62, o: .50 },
    { cx: .9, cy: .7, cz: 0, mx: -.12, my: .05, mr: .335, f: 1, h: .26, v: .12, o: 0 }
];
const etroit = () => window.innerWidth < window.innerHeight * 1.15;
if (nomVille === 'dessinee') {
    Object.assign(ETAPES[0], { cx: .10, cy: .08, mx: .03, my: .35, mr: .034 });
    Object.assign(ETAPES[5], { mx: 0, my: .05 });
}
// En écran étroit (téléphone, tablette debout), la comète passe sous les textes et la lune tient en largeur.
const ETAPES_ETROIT = ETAPES.map(e => ({ ...e }));
Object.assign(ETAPES_ETROIT[0], { cx: nomVille === 'peinte' ? -.05 : .26, cy: -.07, mx: .36, my: .35 });
Object.assign(ETAPES_ETROIT[5], { mx: 0, my: .13 });

const CHAPITRES = ['presage', 'imperial-calendar-widget', 'groupe', 'campagne', 'table', 'veille']
    .map(id => document.getElementById(id));
const voile = document.getElementById('voile');
const calme = window.matchMedia('(prefers-reduced-motion: reduce)');
const parchemin = () => document.documentElement.dataset.theme === 'parchment';

let ciel = null;
let ville = null;
let reperes = [];
let position = -1;
let dernier = 0;
let temps = 8;
let lenteur = 0;
let boucle = 0;

// Hauteur de défilement où chaque chapitre est bien en place.
function mesurer() {
    const V = window.innerHeight;
    const max = Math.max(document.documentElement.scrollHeight - V, 1);
    const [, calendrier, groupe, campagne, table] = CHAPITRES;
    const milieu = el => el.offsetTop + (el.offsetHeight - V) / 2;
    reperes = [0, milieu(calendrier), groupe.offsetTop + groupe.offsetHeight - V, campagne.offsetTop + V * .1, milieu(table), max];
    for (let i = 1; i < 6; i++) reperes[i] = Math.min(Math.max(reperes[i], reperes[i - 1] + 1), Math.max(max, reperes[i - 1] + 1));
    relancer();
}

function cible() {
    const y = window.scrollY;
    for (let i = 0; i < 5; i++) {
        if (y < reperes[i + 1]) return i + Math.max((y - reperes[i]) / (reperes[i + 1] - reperes[i]), 0);
    }
    return 5;
}

function dessiner() {
    const etapes = etroit() ? ETAPES_ETROIT : ETAPES;
    const i = Math.min(Math.floor(position), 4);
    const t = position - i;
    const doux = t * t * (3 - 2 * t);
    const e = {};
    for (const cle in etapes[i]) e[cle] = etapes[i][cle] + (etapes[i + 1][cle] - etapes[i][cle]) * doux;
    if (i === 4) e.f = Math.min(Math.max((t - .55) / .4, 0), 1);
    // Sur parchemin il n'y a pas de finale : la ville reste basse sous la liste des rubriques.
    if (parchemin() && i === 4) e.v = etapes[4].v;
    // La lune doit rester entière sur un écran plus étroit qu'elle.
    e.mr = Math.min(e.mr, window.innerWidth / window.innerHeight * .44);
    // Carte graphique perdue en route : on continue sans ciel.
    if (!parchemin() && ciel?.rendre(temps, e) === false) ciel = null;
    ville?.placer(e.v);
    voile.style.opacity = e.o;
}

function image(maintenant) {
    const ecart = dernier ? maintenant - dernier : 16;
    dernier = maintenant;
    // Machine trop lente pour le ciel : on le calcule en moins fin.
    lenteur = ecart > 40 ? lenteur + 1 : Math.max(0, lenteur - 1);
    if (lenteur > 24) { ciel?.alleger(); lenteur = 0; }

    const dt = Math.min(ecart / 1000, .1);
    const but = cible();
    const fige = calme.matches;
    position = position < 0 || fige ? but : position + (but - position) * (1 - Math.exp(-6 * dt));
    if (!fige) temps += dt;
    dessiner();

    // Animations réduites ou parchemin (sans ciel) : on s'arrête dès que tout est en place.
    const auRepos = (fige || parchemin() || !ciel) && Math.abs(but - position) < .0005;
    boucle = auRepos || document.hidden ? 0 : requestAnimationFrame(image);
}

function relancer() {
    if (boucle || document.hidden) return;
    dernier = 0;
    boucle = requestAnimationFrame(image);
}

async function demarrer() {
    dessinerVolets();
    ciel = creerCiel(document.getElementById('ciel'));
    const boite = document.getElementById('ville');
    const { creerVille } = nomVille === 'dessinee'
        ? await import('./ville-dessinee.js')
        : await import('./ville-peinte.js');
    ville = creerVille(boite);
    new ResizeObserver(mesurer).observe(document.body);
    window.addEventListener('resize', mesurer);
    window.addEventListener('scroll', relancer, { passive: true });
    document.addEventListener('visibilitychange', relancer);
    document.addEventListener('themechange', relancer);
    calme.addEventListener('change', relancer);
    mesurer();
}

demarrer();
