// Mise à jour sans bouton : au retour sur l'app, elle compare sa version à celle en ligne et se recharge aussitôt,
// sur le même écran et à la même hauteur. Si la personne a déjà touché l'écran, si une saisie est en cours ou si le
// site tarde à répondre, elle ne coupe rien : `onReport` affiche aussitôt le bandeau « Mettre à jour ».
const DEJA = 'wfrp-maj-version';
const REPRISE = 'wfrp-maj-reprise';
// Posé par stockage-secours.js : pas de rechargement automatique tant que le stockage du téléphone est en panne.
const SECOURS = 'wfrp-stockage-secours';
// Au-delà, la personne a repris sa lecture : un rechargement la couperait.
const DELAI_MS = 5000;
const REPRISE_MAX_MS = 60 * 1000;
const GESTES = ['pointerdown', 'keydown', 'wheel'];

export function createMiseAJourAuto({
    windowRef = globalThis.window,
    documentRef = windowRef?.document,
    fetchRef = (...args) => windowRef.fetch(...args),
    storage = (() => { try { return windowRef?.sessionStorage; } catch { return null; } })(),
    estOccupe = () => false,
    lireEcran = () => ({}),
    onReport = () => {},
    now = () => Date.now(),
} = {}) {
    let gestes = 0;
    let retour = 0;
    let choixFichier = false;
    let actif = false;
    let recharge = false;
    let reportee = null;
    const lire = cle => { try { return storage?.getItem?.(cle) ?? null; } catch { return null; } };
    // Relit ce qu'elle écrit : sans mémoire fiable, recharger pourrait tourner en boucle.
    const ecrire = (cle, valeur) => {
        try { storage.setItem(cle, valeur); return storage.getItem(cle) === valeur; } catch { return false; }
    };
    const pageVersion = () => documentRef?.querySelector?.('meta[name="app-version"]')?.content || null;

    const versionEnLigne = async () => {
        // sw.js porte le numéro de version et ne pèse que quelques Ko.
        const reponse = await fetchRef('../sw.js', { cache: 'no-store' });
        return reponse?.ok ? (await reponse.text()).match(/APP_VERSION = '([^']+)'/u)?.[1] || null : null;
    };
    const verifier = async () => {
        const debut = retour = now();
        const avant = gestes;
        let version = null;
        try { version = await versionEnLigne(); } catch { return false; /* hors ligne : au prochain retour */ }
        if (!actif || recharge || retour !== debut || !version || version === pageVersion()
            || documentRef.visibilityState !== 'visible') return false;
        // Le choix d'une photo fait quitter puis retrouver l'app : son arrivée ne doit pas être coupée.
        if (gestes !== avant || choixFichier || now() - debut > DELAI_MS || lire(SECOURS) || lire(DEJA) === version
            || estOccupe() || !ecrire(DEJA, version)) {
            reportee = version;
            onReport(version);
            return false;
        }
        return recharger();
    };
    const recharger = () => {
        if (recharge) return false;
        ecrire(REPRISE, JSON.stringify({ ...lireEcran(), hash: windowRef.location.hash, le: now() }));
        recharge = true;
        windowRef.location.reload();
        return true;
    };

    const onVisibilite = () => { if (documentRef.visibilityState === 'visible') void verifier(); };
    const onGeste = () => { gestes += 1; };
    const estFichier = event => event.target?.type === 'file';
    const onClic = event => { if (estFichier(event)) choixFichier = true; };
    const onFichier = event => { if (estFichier(event)) choixFichier = false; };
    const ecouteurs = [['visibilitychange', onVisibilite], ['click', onClic], ['change', onFichier], ['cancel', onFichier],
        ...GESTES.map(geste => [geste, onGeste])];

    return Object.freeze({
        start() {
            if (actif) return;
            actif = true;
            for (const [type, ecouteur] of ecouteurs) documentRef.addEventListener(type, ecouteur, { capture: true, passive: true });
        },
        stop() {
            actif = false;
            for (const [type, ecouteur] of ecouteurs) documentRef.removeEventListener(type, ecouteur, { capture: true });
        },
        verifier,
        // Bouton du bandeau : mêmes écran et hauteur après le rechargement.
        recharger,
        // Vrai si un prochain retour appliquera cette version tout seul : le bandeau n'a alors rien à dire.
        seChargeDe: version => Boolean(version) && Boolean(storage) && !lire(SECOURS)
            && lire(DEJA) !== version && reportee !== version,
        // Écran quitté par le dernier rechargement automatique, rendu une seule fois.
        reprendre() {
            const brut = lire(REPRISE);
            if (!brut) return null;
            try {
                storage.removeItem(REPRISE);
                const ecran = JSON.parse(brut);
                return ecran?.hash === windowRef.location.hash && now() - ecran.le < REPRISE_MAX_MS ? ecran : null;
            } catch { return null; }
        },
    });
}

/** Remet la hauteur d'avant le rechargement dès que le contenu est assez long ; un geste ou un changement d'écran arrête tout. */
export function remettreHauteur({ container, hauteur, documentRef, windowRef, essais = 80, pas = 100 }) {
    if (!(hauteur > 0)) return () => {};
    const { hash } = windowRef.location;
    let restants = essais;
    let stables = 0;
    const arreter = () => {
        windowRef.clearInterval(minuterie);
        for (const geste of GESTES) documentRef.removeEventListener(geste, arreter, { capture: true });
    };
    const minuterie = windowRef.setInterval(() => {
        if (windowRef.location.hash !== hash || restants <= 0) { arreter(); return; }
        restants -= 1;
        // Les vues remettent le haut à leur premier rendu : attendre que la hauteur tienne.
        stables = Math.abs(container.scrollTop - hauteur) < 2 ? stables + 1 : 0;
        if (stables >= 3) arreter();
        else if (!stables) container.scrollTop = hauteur;
    }, pas);
    for (const geste of GESTES) documentRef.addEventListener(geste, arreter, { capture: true, passive: true });
    return arreter;
}
