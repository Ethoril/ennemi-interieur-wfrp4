// La ville peinte : deux images détourées (loin, près) et une nappe de brume entre les deux.
// Elles sont déjà dans index.html ; ici on ne fait que les déplacer au défilement.
export function creerVille(boite) {
    const [loin, brume, pres] = boite.children;
    return {
        placer(v) {
            const V = window.innerHeight;
            const H = loin.offsetHeight || V;
            const bouger = (el, y) => {
                el.style.transform = `translate3d(0,${y}px,0)`;
                el.style.visibility = y > H ? 'hidden' : 'visible';
            };
            const d = Math.max(v, 0);
            bouger(loin, -V * .035 + d * V * .62);
            bouger(brume, d * V * .85);
            bouger(pres, H * .10 + d * V * 1.2);
        }
    };
}
