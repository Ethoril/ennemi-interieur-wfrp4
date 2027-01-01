import { redirectLegacyStandaloneEntry } from './pwa-entry.js';

const APP_VERSION = 'v2.48.17';

const NAV_ITEMS = [
    { href: 'index.html',   label: 'Accueil' },
    { href: 'groupe.html',  label: 'Le Groupe' },
    { href: 'videos.html',  label: 'Vidéos' },
    { href: 'tableau.html', label: 'Aides de Jeux' },
    { href: 'regles.html',  label: 'Règles' },
    { href: 'cartes.html',  label: 'Cartes' },
    { href: 'pnjs.html',    label: 'PNJs' },
    { href: 'enquetes.html', label: 'Enquêtes' },
    { href: 'carnaval.html', label: 'Carnaval · MJ' },
    { href: 'referentiels.html', label: 'Référentiels · MJ' },
    { href: 'app/',         label: 'Version mobile' },
    { href: 'doodle.html',  label: 'Calendrier' },
];

// ── Thème ───────────────────────────────────────────
(function initTheme() {
    // v2.13 : le thème sombre devient le défaut pour tous (il porte la scène
    // 3D de l'accueil). On réinitialise UNE fois les préférences stockées
    // (beaucoup avaient hérité du parchemin via prefers-color-scheme) ;
    // tout choix manuel fait ensuite via le bouton ☀️/🌙 reste respecté.
    if (!localStorage.getItem('themeResetV213')) {
        localStorage.removeItem('theme');
        localStorage.setItem('themeResetV213', '1');
    }
    const saved = localStorage.getItem('theme');
    const initial = saved || 'dark';
    if (initial === 'parchment') document.documentElement.setAttribute('data-theme', 'parchment');
})();

function getTheme() {
    return document.documentElement.getAttribute('data-theme') || 'dark';
}

function setTheme(theme) {
    if (theme === 'parchment') {
        document.documentElement.setAttribute('data-theme', 'parchment');
    } else {
        document.documentElement.removeAttribute('data-theme');
    }
    localStorage.setItem('theme', theme);
    updateToggleLabel();
    
    // Notifier le changement de thème (pour la scène 3D)
    document.dispatchEvent(new CustomEvent('themechange', { detail: theme }));
}

function updateToggleLabel() {
    const btn = document.getElementById('theme-toggle');
    if (!btn) return;
    const isParchment = getTheme() === 'parchment';
    btn.textContent = isParchment ? '🌙' : '☀️';
    btn.title       = isParchment ? 'Thème sombre' : 'Thème parchemin';
}

// ── Nav ─────────────────────────────────────────────
function injectNav() {
    const nav = document.getElementById('navbar');
    if (!nav) return;

    const linksHtml = NAV_ITEMS
        .map(item => `<li><a href="${item.href}">${item.label}</a></li>`)
        .join('');

    nav.innerHTML = `
        <div class="nav-container">
            <a href="index.html" class="nav-brand">
                <span>⚔️</span> L'Ennemi Intérieur <span class="nav-version">${APP_VERSION}</span>
            </a>
            <button class="nav-burger" id="nav-burger" aria-label="Menu" aria-controls="nav-links" aria-expanded="false">
                <span></span><span></span><span></span>
            </button>
            <ul class="nav-links" id="nav-links">${linksHtml}</ul>
            <button class="theme-toggle" id="theme-toggle" title="Thème parchemin">☀️</button>
        </div>`;

    updateToggleLabel();
    document.getElementById('theme-toggle').addEventListener('click', () => {
        setTheme(getTheme() === 'parchment' ? 'dark' : 'parchment');
    });
}

function injectFooter() {
    const footer = document.getElementById('site-footer');
    if (!footer) return;

    const note = footer.dataset.note
        ? `<br>${footer.dataset.note}`
        : '';

    footer.innerHTML = `
        <div class="container">
            <p>Warhammer Fantasy Roleplay — Campagne de l'Ennemi Intérieur</p>
            <p style="margin-top: 0.5rem; font-size: 0.8rem;">
                Warhammer Fantasy Roleplay © Games Workshop. Ce site est un outil non officiel à usage personnel.${note}
            </p>

        </div>`;
}

async function loadNextSession() {
    const el = document.getElementById('next-session');
    if (!el) return;

    const url = 'https://docs.google.com/spreadsheets/d/1SCnAJCthdto7ROjovuyDYmz4y9GJBBLfThuYNmYR_Cs'
        + '/gviz/tq?tqx=out:csv&sheet=date%20prochaine%20session';

    try {
        const res = await fetch(url);
        if (!res.ok) return;
        const firstRow = (await res.text()).trim().split('\n')[0];
        // B1 = second CSV field, strip surrounding quotes
        const b1 = firstRow.replace(/^[^,]*,\s*/, '').replace(/^"|"$/g, '').trim();
        if (b1) {
            el.textContent = b1;
            document.getElementById('session-libelle')?.removeAttribute('hidden');
        }
    } catch {}
}

if (!redirectLegacyStandaloneEntry()) {
    injectNav();
    injectFooter();
    loadNextSession();
}
