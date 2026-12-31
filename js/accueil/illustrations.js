// Tableau d'enquête et réseau de PNJ dessinés en SVG. Contenu fixe : aucune donnée extérieure n'y entre.
export function dessinerVolets() {
    const lignes = (x, y, w, n) =>
        Array.from(
            { length: n },
            (_, i) => `<path d="M${x} ${y + i * 13}h${w * (i == n - 1 ? 0.55 : 0.86 + 0.14 * Math.sin(i * 5))}"/>`,
        ).join('');
    const feuille = (x, y, w, h, r, c, inn = '') =>
        `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M6 9h${w}v${h}h-${w}z" fill="#000" opacity=".38"/><path d="M0 0l${w} 1-2 ${h * 0.5} 2 ${h * 0.5}-${w * 0.45}-2-${w * 0.55} 3 2-${h * 0.4}z" fill="${c}"/><g stroke="#4b3a24" stroke-width="2" opacity=".62" fill="none">${inn}</g></g>`;
    const cire = (x, y, r) =>
        `<path transform="translate(${x} ${y}) scale(${r / 20})" d="M0-20c7-1 9 4 14 6s8 7 6 14-3 9-6 14-9 5-14 5-10 1-14-5-7-9-6-15 2-10 6-13 8-6 14-6z" fill="#7d1a1c"/><circle cx="${x}" cy="${y}" r="${r * 0.62}" fill="#94262a"/><path d="M${x - r * 0.3} ${y + r * 0.25}L${x} ${y - r * 0.4}L${x + r * 0.3} ${y + r * 0.25}M${x} ${y - r * 0.4}V${y + r * 0.38}" stroke="#4c0c0f" stroke-width="${r * 0.12}" fill="none"/>`;
    const clou = (x, y) =>
        `<circle cx="${x + 2}" cy="${y + 4}" r="8" opacity=".4"/><circle cx="${x}" cy="${y}" r="7" fill="#c79b45"/><circle cx="${x - 2}" cy="${y - 2}" r="2.4" fill="#ffe6a8"/>`;
    const pts = [
        [170, 150],
        [452, 110],
        [690, 196],
        [330, 372],
        [596, 420],
    ];
    document.getElementById('art-enquetes').innerHTML =
        `<svg aria-hidden="true" viewBox="0 0 860 760" preserveAspectRatio="xMidYMin slice"><defs><linearGradient id="b" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#241710"/><stop offset="1" stop-color="#3a2516"/></linearGradient><radialGradient id="l" cx=".64" cy=".2" r=".85"><stop stop-color="#ffb35c" stop-opacity=".42"/><stop offset=".5" stop-color="#b8601f" stop-opacity=".10"/><stop offset="1" stop-color="#05060c" stop-opacity=".78"/></radialGradient></defs>
<rect width="860" height="760" fill="url(#b)"/>${[0, 1, 2, 3, 4].map(i => `<path d="M0 ${i * 152}h860" stroke="#120a06" stroke-width="5"/><path d="M0 ${i * 152 + 4}h860" stroke="#5a3a22" stroke-width="1.4" opacity=".6"/>${[0, 1, 2, 3].map(j => `<path d="M0 ${i * 152 + 28 + j * 31}c200 ${10 * Math.sin(i * 3 + j)} 420 ${-14 * Math.cos(i + j * 2)} 860 ${8 * Math.sin(j + i)}" stroke="#160c07" stroke-width="1.6" fill="none" opacity=".55"/>`).join('')}`).join('')}
${feuille(70, 130, 205, 250, -6, '#d9c69c', lignes(24, 46, 156, 13))}
${feuille(360, 92, 190, 150, 3, '#c9b184', '<path d="M22 118l34-54 24 30 30-58 54 82zM22 118h142"/><circle cx="142" cy="34" r="13"/>')}
${feuille(606, 176, 180, 235, 6, '#e0d0aa', lignes(22, 40, 136, 7) + '<path d="M30 160c20-26 34 22 52-4s30 18 54-6"/>')}
${feuille(230, 352, 200, 190, 4, '#cdb88c', '<circle cx="100" cy="84" r="50"/><path d="M100 24v120M40 84h120M58 42l84 84M142 42l-84 84"/><path d="M34 160h130"/>')}
${feuille(500, 402, 215, 170, -5, '#d5c196', lignes(24, 38, 166, 9))}
<path d="M${pts.map(p => p.join(' ')).join('L')}M${pts[1]}L${pts[3]}M${pts[0]}L${pts[3]}M${pts[2]}L${pts[4]}" stroke="#000" stroke-width="4" opacity=".35" fill="none" transform="translate(3 7)"/>
<path d="M${pts.map(p => p.join(' ')).join('L')}M${pts[1]}L${pts[3]}M${pts[0]}L${pts[3]}M${pts[2]}L${pts[4]}" stroke="#a3282b" stroke-width="3" fill="none"/>
${pts.map(p => clou(...p)).join('')}${cire(744, 372, 26)}<rect width="860" height="760" fill="url(#l)"/></svg>`;
    const md = [
            [330, 128, 64],
            [118, 92, 38],
            [186, 236, 42],
            [520, 84, 42],
            [572, 222, 50],
            [694, 120, 34],
            [396, 268, 32],
        ],
        li = [
            [0, 1],
            [0, 2],
            [0, 3],
            [0, 4],
            [3, 5],
            [4, 5],
            [0, 6],
            [2, 6],
            [1, 2],
        ];
    document.getElementById('art-pnjs').innerHTML =
        `<svg aria-hidden="true" viewBox="0 0 760 420" preserveAspectRatio="xMidYMin slice"><defs><radialGradient id="p" cx=".45" cy=".3" r=".8"><stop stop-color="#26304c"/><stop offset="1" stop-color="#090d18"/></radialGradient>${md.map(([x, y, r], i) => `<clipPath id="m${i}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath>`).join('')}</defs><rect width="760" height="420" fill="url(#p)"/>
<g fill="none" stroke-width="2.2">${li
            .map(([a, b], i) => {
                const A = md[a],
                    B = md[b];
                return `<path d="M${A[0]} ${A[1]}Q${(A[0] + B[0]) / 2 + (i % 2 ? 22 : -22)} ${(A[1] + B[1]) / 2 + ((i % 3) - 1) * 26} ${B[0]} ${B[1]}" stroke="${['#d9b45f', '#4f9a76', '#b5474a'][i % 3]}" opacity=".8"/>`;
            })
            .join('')}</g>
${md.map(([x, y, r], i) => `<circle cx="${x}" cy="${y + 5}" r="${r + 5}" fill="#000" opacity=".45"/><circle cx="${x}" cy="${y}" r="${r + 4}" fill="#d9b45f"/><circle cx="${x}" cy="${y}" r="${r + 1.5}" fill="#0b0e18"/><image href="img/pnj-default-medaillon.webp" x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" clip-path="url(#m${i})"/>`).join('')}</svg>`;
}
