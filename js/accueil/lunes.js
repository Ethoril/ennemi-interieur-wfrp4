// Les deux lunes du calendrier, dessinées avec leur phase du jour (noms de phase : js/calendar.js).
const LUNES = { mannslieb: { teinte: [238, 226, 198], graine: 3 }, morrslieb: { teinte: [128, 186, 98], graine: 8 } };
const ANG = {
    'Pleine Lune': 0,
    'Gibbeuse Décroissante': -50,
    'Dernier Quartier': -90,
    'Dernier Croissant': -130,
    'Nouvelle Lune': 180,
    'Premier Croissant': 130,
    'Premier Quartier': 90,
    'Gibbeuse Croissante': 50,
};
export function dessinerLune(c, phase, lune) {
    const { teinte, graine } = LUNES[lune],
        S = c.width,
        x = c.getContext('2d'),
        im = x.createImageData(S, S),
        R = S * 0.4,
        a = ((ANG[phase] || 24) * Math.PI) / 180,
        L = [Math.sin(a), 0.12, Math.cos(a)];
    const ha = (i, j) => {
            const v = Math.sin(i * 127.1 + j * 311.7 + graine) * 43758.5453;
            return v - Math.floor(v);
        },
        nz = (u, v) => {
            const i = Math.floor(u),
                j = Math.floor(v);
            let f = u - i,
                g = v - j;
            f = f * f * (3 - 2 * f);
            g = g * g * (3 - 2 * g);
            return (ha(i, j) * (1 - f) + ha(i + 1, j) * f) * (1 - g) + (ha(i, j + 1) * (1 - f) + ha(i + 1, j + 1) * f) * g;
        },
        fb = (u, v) => nz(u, v) * 0.5 + nz(u * 2.1, v * 2.1) * 0.27 + nz(u * 4.3, v * 4.3) * 0.15 + nz(u * 9, v * 9) * 0.08;
    const cr = Array.from({ length: 46 }, (_, i) => {
        const t = ha(i, 1) * 6.283,
            d = Math.sqrt(ha(i, 2)) * 0.93;
        return [Math.cos(t) * d, Math.sin(t) * d, 0.025 + 0.13 * ha(i, 3) ** 3];
    });
    for (let j = 0; j < S; j++)
        for (let i = 0; i < S; i++) {
            const X = (i + 0.5 - S / 2) / R,
                Y = (S / 2 - j - 0.5) / R,
                d = Math.hypot(X, Y),
                o = (j * S + i) * 4;
            let r, g, b, al;
            if (d < 1.012) {
                const Z = Math.sqrt(Math.max(1 - d * d, 0));
                let nx = X,
                    ny = Y,
                    cv = 0;
                for (const [cx, cy, q] of cr) {
                    const dx = X - cx,
                        dy = Y - cy,
                        l = Math.hypot(dx, dy) / q;
                    if (l < 1.4) {
                        const s = l < 1 ? -l * l * 0.75 : (1.4 - l) * 1.1;
                        nx += (dx / q) * s * 0.42;
                        ny += (dy / q) * s * 0.42;
                        if (l < 0.85) cv += 0.1;
                    }
                }
                const n = fb(X * 3 + 5, Y * 3 + 5),
                    mer = Math.min(Math.max((fb(X * 1.5 + 2, Y * 1.5 + 9) - 0.4) * 3, 0), 1),
                    di = Math.max(nx * L[0] + ny * L[1] + Z * L[2], 0),
                    e = (0.62 + 0.62 * n) * (1 - 0.36 * mer) * (1 - cv) * (Math.pow(di, 0.8) * 1.06 + 0.045);
                r = teinte[0] * e;
                g = teinte[1] * e;
                b = teinte[2] * e;
                al = Math.min(1, (1.012 - d) * R * 0.7);
            } else {
                const q = Math.max(0, 1 - (d - 1) / 0.24);
                r = teinte[0];
                g = teinte[1];
                b = teinte[2];
                al = q * q * 0.24 * Math.max(0.12, (1 + Math.cos(a)) / 2);
            }
            im.data[o] = r;
            im.data[o + 1] = g;
            im.data[o + 2] = b;
            im.data[o + 3] = al * 255;
        }
    x.putImageData(im, 0, 0);
}
