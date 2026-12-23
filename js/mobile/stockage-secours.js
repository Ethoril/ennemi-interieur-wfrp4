// Garde du stockage local (IndexedDB), chargée avant tout module.
// Il arrive que Chrome ne réponde plus du tout aux demandes d'IndexedDB pour le site : ni succès ni
// erreur. Connexion, App Check et Firestore attendent alors sans fin et tous les onglets restent figés.
// Ici : une sonde au démarrage ; si elle reste muette, un seul rechargement en « mode de secours »,
// où IndexedDB est masqué. Même bascule si la sonde passe mais que les données n'arrivent jamais : les
// bases de Firebase peuvent être bloquées seules (vu sur Brave Android le 23/12/2026). Firebase se replie alors de lui-même sur la mémoire et localStorage.
// Rien n'est effacé : les données locales sont retrouvées dès que le stockage répond de nouveau.
(() => {
    const CLE = 'wfrp-stockage-secours';
    const SONDE_S = 8;
    // Réseau coupé, Firestore se déclare hors ligne en 10 s et répond depuis son cache : au-delà, c'est le stockage.
    const DONNEES_S = 15;
    const DEMARRAGE_S = 20;
    let usine = null;
    try { usine = window.indexedDB; } catch { /* accès refusé : Firebase gère ce cas */ }
    // '1' : sonde muette ; 'donnees' : sonde saine, bases de Firebase bloquées.
    let secours = null;
    try { secours = window.sessionStorage.getItem(CLE); } catch { /* stockage de session refusé */ }

    // Seules les secondes où l'app est visible comptent : un onglet endormi n'est pas une panne.
    const attendre = (secondes, action) => {
        let restant = secondes;
        const minuterie = setInterval(() => {
            if (document.hidden) return;
            restant -= 1;
            if (restant > 0) return;
            clearInterval(minuterie);
            action();
        }, 1000);
        return () => clearInterval(minuterie);
    };

    const afficher = (message, avecBouton = false) => {
        const montrer = () => {
            const zone = document.querySelector('#m-stockage');
            const texte = document.querySelector('#m-stockage-texte');
            const bouton = document.querySelector('#m-stockage-secours');
            if (!zone || !texte) return;
            texte.textContent = message;
            if (bouton) bouton.hidden = !avecBouton;
            zone.hidden = !message;
        };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montrer, { once: true });
        else montrer();
    };

    const basculer = motif => {
        try {
            window.sessionStorage.setItem(CLE, motif);
            if (window.sessionStorage.getItem(CLE) !== motif) throw new Error('drapeau non conservé');
        } catch {
            // Sans drapeau, recharger tournerait en boucle.
            afficher('Le stockage de ton navigateur ne répond plus. Redémarre ton téléphone, puis rouvre l’app.');
            return;
        }
        window.location.reload();
    };

    // Ouvre une petite base et y écrit. `fini(true)` si l'écriture aboutit, `fini(false)` sur un refus franc.
    const sonder = fini => {
        try {
            const requete = usine.open('wfrp-sonde', 1);
            requete.onupgradeneeded = () => { requete.result.createObjectStore('s'); };
            requete.onerror = evenement => { evenement?.preventDefault?.(); fini(false); };
            requete.onsuccess = () => {
                const base = requete.result;
                const clore = ok => { base.close(); fini(ok); };
                try {
                    const tx = base.transaction('s', 'readwrite');
                    tx.oncomplete = () => clore(true);
                    tx.onabort = () => clore(false);
                    tx.objectStore('s').put(1, 'v');
                } catch { clore(false); }
            };
        } catch { fini(false); }
    };

    let annulerDemarrage = () => {};
    let annulerDonnees = null;
    window.wfrpStockage = Object.freeze({
        // L'app a démarré et attend ses premières données. Seul le premier appel compte.
        donneesAttendues() {
            if (secours || annulerDonnees) return;
            annulerDemarrage();
            annulerDonnees = attendre(DONNEES_S, () => basculer('donnees'));
        },
        donneesRecues() {
            annulerDemarrage();
            annulerDonnees?.();
            annulerDonnees ??= () => {};
            if (!secours) afficher('');
        },
    });

    if (secours) {
        Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true });
        afficher('Mode de secours : le stockage du téléphone ne répond plus. Tu peux continuer, en te reconnectant si besoin. Redémarre ton téléphone pour revenir à la normale. Si ce message revient, envoie tes brouillons, puis efface les données de ce site dans ton navigateur.');
        // Si le stockage répond de nouveau, le prochain chargement sera normal.
        if (usine && secours === '1') sonder(ok => { if (ok) window.sessionStorage.removeItem(CLE); });
        return;
    }

    if (usine) {
        const annulerSonde = attendre(SONDE_S, () => basculer('1'));
        sonder(annulerSonde);
    }
    // L'app n'a même pas démarré : connexion lente ou panne inconnue, on propose sans imposer.
    annulerDemarrage = attendre(DEMARRAGE_S, () => {
        afficher('Le chargement est anormalement long. Vérifie ta connexion, ou essaie sans le stockage du téléphone (il faudra peut-être te reconnecter).', true);
    });
    const brancher = () => document.querySelector('#m-stockage-secours')?.addEventListener('click', () => basculer('donnees'));
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', brancher, { once: true });
    else brancher();
})();
