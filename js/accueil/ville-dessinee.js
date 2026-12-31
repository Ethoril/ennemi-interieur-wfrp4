// EN RÉSERVE : la ville dessinée, sans image. David a choisi la ville peinte le 31/12/2026.
// Pour la revoir : index.html?ville=dessinee. Pour la remettre : VILLE dans js/accueil/index.js.
// La ville : trois plans dessinés une fois, puis simplement déplacés au défilement.
export function creerVille(boite) {
    boite.className = 'ville-dessinee';
    boite.replaceChildren(...[0, 1, 2].map(() => document.createElement('canvas')));
    const cs = [...boite.children];
    const alea = g => () => {
        g = (g + 0x6d2b79f5) | 0;
        let t = Math.imul(g ^ (g >>> 15), 1 | g);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const PL = [
        {
            h: 0.62,
            mur: '#1f2234',
            toit: '#191c2d',
            ar: 'rgba(226,170,104,.30)',
            bois: 'rgba(8,9,18,.32)',
            brume: '70,58,66',
            fb: 0.8,
            u: 0.03,
            graine: 11,
        },
        {
            h: 0.56,
            mur: '#1b1f31',
            toit: '#101321',
            ar: 'rgba(236,176,104,.42)',
            bois: 'rgba(4,5,11,.5)',
            brume: '44,38,50',
            fb: 0.62,
            u: 0.056,
            graine: 23,
        },
        {
            h: 0.62,
            mur: '#161a29',
            toit: '#090b14',
            ar: 'rgba(240,184,112,.50)',
            bois: 'rgba(2,3,7,.75)',
            brume: '8,11,20',
            fb: 0.92,
            u: 0.098,
            graine: 46,
        },
    ];
    function dessiner(i) {
        const c = cs[i],
            P = PL[i],
            W = window.innerWidth,
            V = window.innerHeight,
            Hh = V * P.h,
            k = Math.min(window.devicePixelRatio || 1, 1.5);
        c.width = W * k;
        c.height = Hh * k;
        c.style.height = Hh + 'px';
        const x = c.getContext('2d');
        x.scale(k, k);
        const r = alea(P.graine),
            U = V * P.u;
        const lum = [];
        const poly = (pts, f) => {
            x.beginPath();
            pts.forEach(([a, b], j) => (j ? x.lineTo(a, b) : x.moveTo(a, b)));
            x.closePath();
            x.fillStyle = f;
            x.fill();
        };
        const trait = (a, b, d, e, co, l) => {
            x.beginPath();
            x.moveTo(a, b);
            x.lineTo(d, e);
            x.strokeStyle = co;
            x.lineWidth = l;
            x.stroke();
        };
        const fen = (a, b, w, h, all) => {
            // fenêtre à croisillons
            if (!all) {
                x.fillStyle = 'rgba(3,4,9,.6)';
                x.fillRect(a - w / 2, b, w, h);
                return;
            }
            const g = x.createLinearGradient(0, b, 0, b + h);
            g.addColorStop(0, '#c9772c');
            g.addColorStop(1, '#ffcf7a');
            x.fillStyle = g;
            x.globalAlpha = 0.65 + 0.35 * r();
            x.fillRect(a - w / 2, b, w, h);
            x.globalAlpha = 1;
            if (w > 3.5) {
                x.fillStyle = P.mur;
                x.fillRect(a - w * 0.05, b, Math.max(w * 0.1, 0.8), h);
                x.fillRect(a - w / 2, b + h * 0.45, w, Math.max(h * 0.07, 0.8));
            }
            lum.push([a, b + h / 2, w]);
        };
        const chem = (a, b, s) => {
            const w = s * 0.24,
                h = s * (0.75 + r() * 0.5);
            x.fillStyle = P.toit;
            x.fillRect(a, b - h, w, h + s * 0.6);
            x.fillRect(a - w * 0.18, b - h, w * 1.36, s * 0.09);
            trait(a + w, b - h + s * 0.09, a + w, b, P.ar, 0.8);
        };
        function pignon(a, b, w, h) {
            // maison vue de face, étage en encorbellement
            const p = w * (0.85 + r() * 0.4),
                e = w * 0.1,
                m = a + w / 2,
                s = b - h;
            if (r() < 0.7) chem(a + w * (r() < 0.5 ? 0.16 : 0.68), s - p * 0.35, U);
            poly(
                [
                    [a + e * 0.6, Hh],
                    [a + e * 0.6, s + h * 0.5],
                    [a, s + h * 0.46],
                    [a, s],
                    [m, s - p],
                    [a + w, s],
                    [a + w, s + h * 0.46],
                    [a + w - e * 0.6, s + h * 0.5],
                    [a + w - e * 0.6, Hh],
                ],
                P.mur,
            );
            if (i) {
                x.save();
                const t = Math.max(U * 0.05, 1);
                for (const yy of [0, 0.24, 0.46, 0.52, 0.78]) trait(a, s + h * yy, a + w, s + h * yy, P.bois, t * 1.3);
                for (let j = 0; j <= 4; j++) trait(a + (w * j) / 4, s, a + (w * j) / 4, s + h * 0.46, P.bois, t);
                trait(a, s + h * 0.46, a + w / 4, s + h * 0.24, P.bois, t);
                trait(a + w, s + h * 0.46, a + w * 0.75, s + h * 0.24, P.bois, t);
                trait(m, s - p * 0.9, m, s, P.bois, t);
                trait(a + w * 0.22, s - p * 0.36, a + w * 0.78, s - p * 0.36, P.bois, t);
                x.restore();
            }
            const ep = U * 0.16;
            poly(
                [
                    [a - e, s + e * 0.9],
                    [m, s - p - ep],
                    [a + w + e, s + e * 0.9],
                    [a + w + e * 0.35, s + e * 0.9],
                    [m, s - p + ep * 0.9],
                    [a - e * 0.35, s + e * 0.9],
                ],
                P.toit,
            );
            trait(m, s - p - ep, a + w + e, s + e * 0.9, P.ar, i == 2 ? 1.5 : 1.1);
            if (r() < 0.4) trait(m, s - p - ep, m, s - p - ep - U * 0.55, P.toit, Math.max(U * 0.05, 1));
            const fw = Math.min(U * 0.24, w * 0.13),
                fh = fw * 1.5;
            if (r() < 0.55) fen(m, s - p * 0.33, fw, fh, r() < 0.6);
            for (const yy of [0.09, 0.6])
                for (let j = 0; j < 3; j++)
                    if (r() < 0.8) fen(a + w * (0.22 + j * 0.28), s + h * yy, fw, fh, r() < (i == 2 ? 0.36 : 0.46));
        }
        function long_(a, b, w, h) {
            // maison vue de côté, long toit et lucarnes
            const p = U * (1.15 + r() * 0.75),
                e = U * 0.18,
                s = b - h,
                t = p * 0.32;
            chem(a + w * (0.15 + r() * 0.2), s - p, U);
            if (w > U * 3) chem(a + w * (0.7 + r() * 0.15), s - p, U);
            x.fillStyle = P.mur;
            x.fillRect(a, s, w, Hh);
            if (i) {
                for (let j = 0; j <= w / (U * 0.62); j++)
                    trait(a + j * U * 0.62, s, a + j * U * 0.62, s + h * 0.5, P.bois, Math.max(U * 0.045, 1));
                trait(a, s + h * 0.5, a + w, s + h * 0.5, P.bois, U * 0.07);
            }
            // faîtage un peu affaissé : une vieille ville n'est jamais droite
            x.beginPath();
            x.moveTo(a - e, s + U * 0.08);
            x.lineTo(a + t, s - p);
            x.quadraticCurveTo(a + w / 2, s - p + U * 0.13, a + w - t, s - p);
            x.lineTo(a + w + e, s + U * 0.08);
            x.closePath();
            x.fillStyle = P.toit;
            x.fill();
            x.beginPath();
            x.moveTo(a + t, s - p);
            x.quadraticCurveTo(a + w / 2, s - p + U * 0.13, a + w - t, s - p);
            x.lineTo(a + w + e, s + U * 0.08);
            x.strokeStyle = P.ar;
            x.lineWidth = i == 2 ? 1.4 : 1;
            x.stroke();
            if (i) {
                x.globalAlpha = 0.1;
                for (let j = 1; j < 7; j++)
                    trait(a + t * (1 - j / 7), s - p * (1 - j / 7), a + w - t * (1 - j / 7), s - p * (1 - j / 7), '#e9b878', 0.8);
                x.globalAlpha = 1;
            }
            const nb = Math.floor(w / (U * 1.5));
            for (let j = 0; j < nb; j++) {
                const m = a + (w * (j + 0.5)) / nb,
                    dw = U * 0.52,
                    y0 = s - p * 0.22;
                poly(
                    [
                        [m - dw / 2, y0],
                        [m - dw / 2, y0 - U * 0.42],
                        [m, y0 - U * 0.95],
                        [m + dw / 2, y0 - U * 0.42],
                        [m + dw / 2, y0],
                    ],
                    P.mur,
                );
                trait(m - dw * 0.7, y0 - U * 0.34, m, y0 - U * 0.98, P.toit, U * 0.09);
                trait(m, y0 - U * 0.98, m + dw * 0.7, y0 - U * 0.34, P.toit, U * 0.09);
                trait(m, y0 - U * 1.03, m + dw * 0.72, y0 - U * 0.38, P.ar, 1);
                fen(m, y0 - U * 0.42, U * 0.2, U * 0.3, r() < 0.55);
            }
            for (let j = 0; j < w / (U * 0.62) - 1; j++)
                if (r() < 0.62) fen(a + (j + 0.5) * U * 0.62, s + h * 0.13, U * 0.22, U * 0.34, r() < 0.4);
        }
        function fleche(m, b, w, h, f) {
            // tour à flèche
            poly(
                [
                    [m - w / 2, Hh],
                    [m - w / 2, b - h],
                    [m + w / 2, b - h],
                    [m + w / 2, Hh],
                ],
                P.mur,
            );
            for (const g of [0.06, 0.38, 0.7])
                trait(m - w * 0.56, b - h + h * g, m + w * 0.56, b - h + h * g, P.toit, Math.max(w * 0.05, 1));
            for (const s of [-1, 1])
                poly(
                    [
                        [m + s * w * 0.5 - w * 0.09, b - h],
                        [m + s * w * 0.5, b - h - w * 0.75],
                        [m + s * w * 0.5 + w * 0.09, b - h],
                    ],
                    P.toit,
                );
            x.beginPath();
            x.moveTo(m - w * 0.5, b - h);
            x.quadraticCurveTo(m - w * 0.15, b - h - f * 0.28, m, b - h - f);
            x.quadraticCurveTo(m + w * 0.15, b - h - f * 0.28, m + w * 0.5, b - h);
            x.closePath();
            x.fillStyle = P.toit;
            x.fill();
            x.beginPath();
            x.moveTo(m, b - h - f);
            x.quadraticCurveTo(m + w * 0.15, b - h - f * 0.28, m + w * 0.5, b - h);
            x.lineTo(m + w * 0.5, b);
            x.strokeStyle = P.ar;
            x.lineWidth = 1.1;
            x.stroke();
            trait(m, b - h - f, m, b - h - f - w * 0.4, P.toit, 1.4);
            for (const s of [-0.2, 0.2]) {
                x.beginPath();
                const a = m + s * w,
                    y = b - h + h * 0.12,
                    q = w * 0.09,
                    l = h * 0.2;
                x.moveTo(a - q, y + l);
                x.lineTo(a - q, y + q * 2);
                x.quadraticCurveTo(a - q, y + q * 0.4, a, y);
                x.quadraticCurveTo(a + q, y + q * 0.4, a + q, y + q * 2);
                x.lineTo(a + q, y + l);
                x.fillStyle = '#d98a3c';
                x.globalAlpha = 0.75;
                x.fill();
                x.globalAlpha = 1;
                lum.push([a, y + l / 2, q * 1.6]);
            }
        }
        function cathedrale(m, b, s) {
            poly(
                [
                    [m - s * 0.2, Hh],
                    [m - s * 0.2, b - s * 0.78],
                    [m, b - s * 1.16],
                    [m + s * 0.2, b - s * 0.78],
                    [m + s * 0.2, Hh],
                ],
                P.mur,
            );
            poly(
                [
                    [m + s * 0.2, Hh],
                    [m + s * 0.2, b - s * 0.6],
                    [m + s * 0.32, b - s * 0.92],
                    [m + s * 1.35, b - s * 0.92],
                    [m + s * 1.42, b - s * 0.6],
                    [m + s * 1.42, Hh],
                ],
                P.toit,
            );
            trait(m + s * 0.32, b - s * 0.92, m + s * 1.35, b - s * 0.92, P.ar, 1.2);
            for (let j = 0; j < 6; j++) {
                const a = m + s * (0.5 + j * 0.16);
                poly(
                    [
                        [a - s * 0.018, Hh],
                        [a - s * 0.018, b - s * 0.66],
                        [a, b - s * 0.76],
                        [a + s * 0.018, b - s * 0.66],
                        [a + s * 0.018, Hh],
                    ],
                    P.mur,
                );
                x.fillStyle = '#c47a35';
                x.globalAlpha = 0.6;
                x.fillRect(a + s * 0.055, b - s * 0.5, s * 0.045, s * 0.26);
                x.globalAlpha = 1;
                lum.push([a + s * 0.077, b - s * 0.38, s * 0.05]);
            }
            fleche(m + s * 0.86, b, s * 0.12, s * 0.9, s * 0.62);
            fleche(m - s * 0.28, b, s * 0.27, s * 1.12, s * 0.92);
            fleche(m + s * 0.28, b, s * 0.27, s * 1.12, s * 0.92);
            const y = b - s * 0.66,
                R = s * 0.115;
            const g = x.createRadialGradient(m, y, 0, m, y, R);
            g.addColorStop(0, '#ffd88c');
            g.addColorStop(1, '#b8621f');
            x.beginPath();
            x.arc(m, y, R, 0, 7);
            x.fillStyle = g;
            x.fill();
            for (let j = 0; j < 8; j++) {
                const a = (j * Math.PI) / 4;
                trait(m, y, m + Math.cos(a) * R, y + Math.sin(a) * R, P.mur, Math.max(s * 0.012, 1));
            }
            x.beginPath();
            x.arc(m, y, R * 0.42, 0, 7);
            x.strokeStyle = P.mur;
            x.lineWidth = Math.max(s * 0.012, 1);
            x.stroke();
            lum.push([m, y, R * 1.1]);
        }
        // relief de la ville : creux au milieu pour ouvrir la vue
        const rel = t =>
            i == 2
                ? 0.17 + (t > 0.55 ? 0.42 * Math.pow((t - 0.55) / 0.45, 1.7) : 0.06 * Math.pow((0.55 - t) / 0.55, 2))
                : i == 1
                  ? 0.3 + 0.05 * Math.sin(t * 9 + 1) + 0.13 * t * t
                  : 0.38 + 0.1 * Math.sin(t * 5 + 0.6);
        if (i == 0) {
            x.fillStyle = '#262a40';
            x.beginPath();
            x.moveTo(0, Hh);
            for (let a = 0; a <= W; a += 12)
                x.lineTo(a, Hh * (0.6 - 0.07 * Math.sin((a / W) * 4 + 2) - 0.018 * Math.sin((a / W) * 19)));
            x.lineTo(W, Hh);
            x.fill();
            cathedrale(W * 0.6, Hh * 0.8, V * 0.235);
            fleche(W * 0.16, Hh * 0.8, V * 0.034, V * 0.15, V * 0.12);
            fleche(W * 0.41, Hh * 0.8, V * 0.028, V * 0.12, V * 0.1);
            fleche(W * 0.93, Hh * 0.8, V * 0.036, V * 0.17, V * 0.13);
        }
        if (i == 1) {
            fleche(W * 0.305, Hh * 0.9, V * 0.052, V * 0.23, V * 0.15);
            fleche(W * 0.86, Hh * 0.9, V * 0.046, V * 0.2, V * 0.14);
        }
        for (let rang = 0; rang < 2; rang++) {
            let a = -U * 2 * r();
            while (a < W + U) {
                const t = a / W,
                    b = Hh * (1 - (rang ? 0.0 : 0.1)),
                    h = Hh * rel(t) * (rang ? 0.72 : 0.92) * (0.82 + r() * 0.34);
                if (r() < 0.56) {
                    const w = U * (1.5 + r() * 0.9);
                    pignon(a, b, w, h);
                    a += w * 0.97;
                } else {
                    const w = U * (2.3 + r() * 2.4);
                    long_(a, b, w, h);
                    a += w * 0.98;
                }
            }
        }
        // lueur des fenêtres
        x.globalCompositeOperation = 'lighter';
        for (const [a, b, w] of lum) {
            const R = w * 3.4;
            const g = x.createRadialGradient(a, b, 0, a, b, R);
            g.addColorStop(0, 'rgba(255,160,70,.20)');
            g.addColorStop(1, 'rgba(255,140,50,0)');
            x.fillStyle = g;
            x.fillRect(a - R, b - R, 2 * R, 2 * R);
        }
        // brume au pied de chaque plan
        x.globalCompositeOperation = 'source-atop';
        const g = x.createLinearGradient(0, Hh * 0.42, 0, Hh);
        g.addColorStop(0, `rgba(${P.brume},0)`);
        g.addColorStop(1, `rgba(${P.brume},${P.fb})`);
        x.fillStyle = g;
        x.fillRect(0, 0, W, Hh);
        x.globalCompositeOperation = 'source-over';
    }
    const tout = () => [0, 1, 2].forEach(dessiner);
    tout();
    let m,
        w0 = window.innerWidth,
        h0 = window.innerHeight;
    window.addEventListener('resize', () => {
        clearTimeout(m);
        m = setTimeout(() => {
            if (window.innerWidth !== w0 || window.innerHeight !== h0) {
                w0 = window.innerWidth;
                h0 = window.innerHeight;
                tout();
            }
        }, 150);
    });
    return {
        placer(v) {
            const V = window.innerHeight,
                k = [0.55, 0.8, 1.15];
            cs.forEach((c, i) => {
                const y = v > 0 ? v * k[i] * V : v * V * [0.7, 0.85, 0.5][i];
                c.style.transform = `translate3d(0,${y}px,0)`;
                c.style.visibility = y > V * PL[i].h ? 'hidden' : 'visible';
            });
        },
    };
}
