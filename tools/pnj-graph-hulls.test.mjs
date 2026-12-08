import test from 'node:test';
import assert from 'node:assert/strict';
import { computeClusterHulls, convexHull } from '../js/pnj-graph-hulls.js';

const LITERAL_COLOR_RE = /(#[0-9a-f]{3,8}|\brgba?\s*\(|\bhsla?\s*\()/iu;
const DIM_VAR_RE = /^var\(--dim-[0-9]\)$/;

// Reconstruit un polygone échantillonné à partir d'un chemin SVG (M, L, A, Z)
// selon les équations d'arc SVG (annexe F.6.5/F.6.6) pour vérifier géométriquement l'inclusion.
function sampleSvgPath(path, arcSteps = 16) {
    const tokens = path.match(/[MLAZ]|-?\d+(?:\.\d+)?/gu) || [];
    const pts = [];
    let i = 0;
    let curX = 0;
    let curY = 0;

    const addArc = (x1, y1, rxIn, ryIn, largeArc, sweep, x2, y2) => {
        if (Math.hypot(x2 - x1, y2 - y1) < 1e-6) return;
        let rx = Math.abs(rxIn);
        let ry = Math.abs(ryIn);
        const dx2 = (x1 - x2) / 2;
        const dy2 = (y1 - y2) / 2;
        const lambda = (dx2 * dx2) / (rx * rx) + (dy2 * dy2) / (ry * ry);
        if (lambda > 1) {
            const s = Math.sqrt(lambda);
            rx *= s;
            ry *= s;
        }
        const rx2 = rx * rx;
        const ry2 = ry * ry;
        const num = Math.max(0, rx2 * ry2 - rx2 * dy2 * dy2 - ry2 * dx2 * dx2);
        const den = rx2 * dy2 * dy2 + ry2 * dx2 * dx2;
        const factor = den === 0 ? 0 : Math.sqrt(num / den) * (largeArc === sweep ? -1 : 1);
        const cxp = factor * ((rx * dy2) / ry);
        const cyp = factor * (-(ry * dx2) / rx);
        const cx = cxp + (x1 + x2) / 2;
        const cy = cyp + (y1 + y2) / 2;

        const angle = (ux, uy, vx, vy) => {
            const dot = ux * vx + uy * vy;
            const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
            const c = Math.max(-1, Math.min(1, dot / len));
            const sign = ux * vy - uy * vx < 0 ? -1 : 1;
            return sign * Math.acos(c);
        };

        const theta1 = angle(1, 0, (dx2 - cxp) / rx, (dy2 - cyp) / ry);
        let dTheta = angle(
            (dx2 - cxp) / rx,
            (dy2 - cyp) / ry,
            (-dx2 - cxp) / rx,
            (-dy2 - cyp) / ry
        );
        if (!sweep && dTheta > 0) dTheta -= 2 * Math.PI;
        if (sweep && dTheta < 0) dTheta += 2 * Math.PI;

        for (let step = 1; step <= arcSteps; step++) {
            const t = theta1 + (dTheta * step) / arcSteps;
            pts.push({ x: cx + rx * Math.cos(t), y: cy + ry * Math.sin(t) });
        }
    };

    while (i < tokens.length) {
        const cmd = tokens[i++];
        if (cmd === 'M' || cmd === 'L') {
            curX = Number(tokens[i++]);
            curY = Number(tokens[i++]);
            pts.push({ x: curX, y: curY });
        } else if (cmd === 'A') {
            const rx = Number(tokens[i++]);
            const ry = Number(tokens[i++]);
            i++; // x-axis-rotation
            const largeArc = Number(tokens[i++]);
            const sweep = Number(tokens[i++]);
            const nx = Number(tokens[i++]);
            const ny = Number(tokens[i++]);
            addArc(curX, curY, rx, ry, largeArc, sweep, nx, ny);
            curX = nx;
            curY = ny;
        }
    }
    return pts;
}

function pointInPolygon(point, polygon) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const xi = polygon[i].x;
        const yi = polygon[i].y;
        const xj = polygon[j].x;
        const yj = polygon[j].y;
        const intersect = ((yi > point.y) !== (yj > point.y))
            && (point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi);
        if (intersect) inside = !inside;
    }
    return inside;
}

function distToSegment(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) return Math.hypot(p.x - a.x, p.y - a.y);
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function assertValidPath(path) {
    assert.equal(typeof path, 'string');
    assert.ok(path.startsWith('M '), `le chemin doit commencer par M : ${path}`);
    assert.ok(path.endsWith(' Z'), `le chemin doit finir par Z : ${path}`);
    assert.doesNotMatch(path, /NaN|Infinity|undefined/u);
}

test('retourne [] pour dim === statut ou toute autre dimension non gérée', () => {
    const nodes = [
        { id: 'pnj-1', groupes: ['Garde'], lieu: 'Altdorf', x: 0, y: 0 },
        { id: 'pnj-2', groupes: ['Garde'], lieu: 'Altdorf', x: 100, y: 50 },
    ];
    assert.deepEqual(computeClusterHulls(nodes, 'statut'), []);
    assert.deepEqual(computeClusterHulls(nodes, 'autre'), []);
    assert.deepEqual(computeClusterHulls(nodes, ''), []);
    assert.deepEqual(computeClusterHulls(nodes, null), []);
    assert.deepEqual(computeClusterHulls(null, 'groupe'), []);
});

test('ignore les clusters à 1 seul nœud valide', () => {
    const nodes = [
        { id: 'pnj-1', groupes: ['Garde'], lieu: 'Altdorf', x: 10, y: 20 },
        { id: 'pnj-2', groupes: ['Marchand'], lieu: 'Nuln', x: 100, y: 40 },
        { id: 'pnj-3', groupes: ['Marchand'], lieu: 'Nuln', x: NaN, y: 40 },
    ];
    assert.deepEqual(computeClusterHulls(nodes, 'groupe'), []);
    assert.deepEqual(computeClusterHulls(nodes, 'lieu'), []);
});

test('génère une capsule ou un cercle SVG valide pour 2 nœuds (horizontaux, verticaux, diagonaux, confondus)', () => {
    const margin = 40;
    const cases = [
        ['horizontal', [{ x: 0, y: 0 }, { x: 120, y: 0 }]],
        ['vertical', [{ x: 50, y: -40 }, { x: 50, y: 140 }]],
        ['diagonal', [{ x: 10, y: 20 }, { x: 150, y: 110 }]],
        ['diagonal-inverse', [{ x: 150, y: 110 }, { x: 10, y: 20 }]],
        ['confondus', [{ x: 42, y: 84 }, { x: 42, y: 84 }]],
    ];

    for (const [label, pts] of cases) {
        const nodes = pts.map((p, idx) => ({ id: `pnj-${idx}`, groupes: [label], x: p.x, y: p.y }));
        const [hull] = computeClusterHulls(nodes, 'groupe', { margin });
        assert.ok(hull, label);
        assertValidPath(hull.path);
        assert.ok(hull.path.includes(' A '), `capsule/cercle doit contenir A (${label})`);

        const poly = sampleSvgPath(hull.path);
        for (const p of pts) {
            assert.ok(pointInPolygon(p, poly), `le point doit être dans l'enveloppe (${label})`);
        }
        // Vérifie l'absence de creux ou de boucle croisée : chaque sommet du bord est à distance ~margin.
        for (const bp of poly) {
            const d = distToSegment(bp, pts[0], pts[1]);
            assert.ok(d >= margin - 0.5 && d <= margin + 0.5, `distance bord=${d} hors tolérance (${label})`);
        }
    }
});

test('génère une enveloppe convexe valide pour >= 3 nœuds (triangle, carré, nuage, points colinéaires)', () => {
    const margin = 50;
    const scenarios = [
        ['triangle', [{ x: 0, y: 0 }, { x: 160, y: 0 }, { x: 60, y: 120 }]],
        ['triangle-fin', [{ x: 0, y: 0 }, { x: 500, y: 0 }, { x: 500, y: 12 }]],
        ['carre', [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]],
        ['nuage', [
            { x: 0, y: 0 }, { x: 200, y: 10 }, { x: 180, y: 160 }, { x: 20, y: 150 },
            { x: 90, y: 70 }, { x: 110, y: 85 }, { x: 60, y: 50 },
        ]],
        ['colineaires', [{ x: 0, y: 0 }, { x: 50, y: 25 }, { x: 100, y: 50 }, { x: 150, y: 75 }]],
    ];

    for (const [name, pts] of scenarios) {
        const nodes = pts.map((p, idx) => ({ id: `pnj-${idx}`, lieu: name, x: p.x, y: p.y }));
        const [hull] = computeClusterHulls(nodes, 'lieu', { margin });
        assert.ok(hull, name);
        assertValidPath(hull.path);

        const poly = sampleSvgPath(hull.path);
        const xs = poly.map(p => p.x);
        const ys = poly.map(p => p.y);
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const minY = Math.min(...ys);
        const maxY = Math.max(...ys);

        for (const p of pts) {
            assert.ok(p.x > minX && p.x < maxX && p.y > minY && p.y < maxY, `boîte englobante (${name})`);
            assert.ok(pointInPolygon(p, poly), `point à l'intérieur de l'enveloppe (${name})`);
        }
        assert.ok(Number.isFinite(hull.labelX) && Number.isFinite(hull.labelY));
        assert.equal(hull.labelY, Math.min(...pts.map(p => p.y)) - margin - 8);
    }

    assert.equal(convexHull([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 100, y: 0 }]).length, 2);
    assert.equal(convexHull([
        { x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }, { x: 50, y: 50 },
    ]).length, 4);
});

test('un PNJ multi-groupes contribue à chaque groupe et les clés sont fusionnées sans doublon', () => {
    const nodes = [
        { id: 'pnj-1', groupes: ['Garde', 'Marchand'], x: 0, y: 0 },
        { id: 'pnj-2', groupes: ['garde'], x: 80, y: 0 },
        { id: 'pnj-3', groupes: ['Marchand', 'Affaire du Quai'], x: 40, y: 90 },
    ];
    const hulls = computeClusterHulls(nodes, 'groupe', { margin: 30 });
    assert.deepEqual(hulls.map(h => h.label), ['Garde', 'Marchand']);
    assert.deepEqual(hulls.map(h => h.key), ['garde', 'marchand']);
});

test('regroupe par lieu insensible à la casse en ignorant les lieux vides et bornant margin >= 1', () => {
    const nodes = [
        { id: 'pnj-1', lieu: '  Altdorf ', x: 0, y: 0 },
        { id: 'pnj-2', lieu: 'altdorf', x: 60, y: 0 },
        { id: 'pnj-3', lieu: '   ', x: 10, y: 10 },
        { id: 'pnj-4', x: 20, y: 20 },
    ];
    const hulls = computeClusterHulls(nodes, 'lieu', { margin: -5 });
    assert.equal(hulls.length, 1);
    assert.equal(hulls[0].label, 'Altdorf');
    assert.equal(hulls[0].labelY, -9);
});

test('exclut les nœuds sans coordonnées finies (undefined, NaN, Infinity)', () => {
    const nodes = [
        { id: 'pnj-1', groupes: ['Garde'], x: 0, y: 0 },
        { id: 'pnj-2', groupes: ['Garde'], x: 100, y: 0 },
        { id: 'pnj-3', groupes: ['Garde'], x: undefined, y: 50 },
        { id: 'pnj-4', groupes: ['Garde'], x: NaN, y: 50 },
        { id: 'pnj-5', groupes: ['Garde'], x: 50, y: Infinity },
        { id: 'pnj-6', groupes: ['Garde'], x: 50, y: -Infinity },
    ];
    const [hull] = computeClusterHulls(nodes, 'groupe', { margin: 20 });
    assertValidPath(hull.path);
    assert.equal(hull.labelX, 50);
    assert.equal(hull.labelY, -28);
});

test('colorVar est toujours au format var(--dim-0..9) sans aucune couleur littérale', () => {
    const nodes = [
        { id: 'pnj-1', groupes: ['A'], x: 0, y: 0 },
        { id: 'pnj-2', groupes: ['A'], x: 50, y: 0 },
    ];
    const indices = [0, 9, 10, 27, -1, -13, 3.9, NaN, Infinity, -Infinity, undefined];
    for (const idx of indices) {
        const [hull] = computeClusterHulls(nodes, 'groupe', { colorIndexFor: () => idx });
        assert.match(hull.colorVar, DIM_VAR_RE, `colorVar invalide pour ${String(idx)}: ${hull.colorVar}`);
        assert.doesNotMatch(hull.colorVar, LITERAL_COLOR_RE);
    }
});
