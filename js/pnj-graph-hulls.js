import { pnjGroups, groupKey } from './pnj-groups.js';

const EPS = 1e-6;

function roundCoord(value) {
    const rounded = Math.round(value * 100) / 100;
    return rounded === 0 ? 0 : rounded;
}

function cross(o, a, b) {
    return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

/**
 * Calcule l'enveloppe convexe par Monotone Chain dans l'ordre direct (cross > 0).
 * Réduit automatiquement les doublons et les points colinéaires intermédiaires.
 */
export function convexHull(points) {
    if (!Array.isArray(points)) return [];
    const sorted = points
        .filter(p => Number.isFinite(p?.x) && Number.isFinite(p?.y))
        .map(p => ({ x: p.x, y: p.y }))
        .sort((a, b) => (a.x - b.x) || (a.y - b.y));

    // Éviter les sommets quasi confondus qui produiraient des arêtes nulles lors de la dilatation.
    const unique = [];
    for (const p of sorted) {
        const last = unique[unique.length - 1];
        if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= EPS) {
            unique.push(p);
        }
    }
    if (unique.length <= 2) return unique;

    const lower = [];
    for (const p of unique) {
        while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
            lower.pop();
        }
        lower.push(p);
    }

    const upper = [];
    for (let i = unique.length - 1; i >= 0; i--) {
        const p = unique[i];
        while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
            upper.pop();
        }
        upper.push(p);
    }

    lower.pop();
    upper.pop();
    return lower.concat(upper);
}

function circlePath(cx, cy, r) {
    const y = roundCoord(cy);
    const rr = roundCoord(r);
    const xPlus = roundCoord(cx + r);
    const xMinus = roundCoord(cx - r);
    return `M ${xPlus},${y} A ${rr},${rr} 0 1 0 ${xMinus},${y} A ${rr},${rr} 0 1 0 ${xPlus},${y} Z`;
}

function capsulePath(p1, p2, r) {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy);
    if (len < EPS) {
        return circlePath((p1.x + p2.x) / 2, (p1.y + p2.y) / 2, r);
    }

    // Normale unitaire orientée à gauche du vecteur p1 -> p2 (côté extérieur en coordonnées SVG Y vers le bas).
    const nx = dy / len;
    const ny = -dx / len;
    const rr = roundCoord(r);

    const a1x = roundCoord(p1.x + r * nx);
    const a1y = roundCoord(p1.y + r * ny);
    const a2x = roundCoord(p2.x + r * nx);
    const a2y = roundCoord(p2.y + r * ny);
    const b2x = roundCoord(p2.x - r * nx);
    const b2y = roundCoord(p2.y - r * ny);
    const b1x = roundCoord(p1.x - r * nx);
    const b1y = roundCoord(p1.y - r * ny);

    // sweep-flag = 1 trace chaque demi-cercle par l'extérieur dans le repère SVG (axe Y vers le bas).
    return [
        `M ${a1x},${a1y}`,
        `L ${a2x},${a2y}`,
        `A ${rr},${rr} 0 0 1 ${b2x},${b2y}`,
        `L ${b1x},${b1y}`,
        `A ${rr},${rr} 0 0 1 ${a1x},${a1y}`,
        'Z',
    ].join(' ');
}

function extremePairOnLine(hull) {
    // Trouver la paire la plus éloignée pour couvrir tous les points quasi colinéaires dans la capsule.
    let bestA = hull[0];
    let bestB = hull[1];
    let bestDist = -1;
    for (let i = 0; i < hull.length; i++) {
        for (let j = i + 1; j < hull.length; j++) {
            const d = Math.hypot(hull[j].x - hull[i].x, hull[j].y - hull[i].y);
            if (d > bestDist) {
                bestDist = d;
                bestA = hull[i];
                bestB = hull[j];
            }
        }
    }
    return [bestA, bestB, bestDist];
}

function roundedHullPath(hull, r) {
    if (hull.length === 1) {
        return circlePath(hull[0].x, hull[0].y, r);
    }
    if (hull.length === 2) {
        return capsulePath(hull[0], hull[1], r);
    }

    const [extA, extB, span] = extremePairOnLine(hull);
    if (span < EPS) {
        return circlePath(extA.x, extA.y, r);
    }
    let maxPerp = 0;
    for (const p of hull) {
        const perp = Math.abs(cross(extA, extB, p)) / span;
        if (perp > maxPerp) maxPerp = perp;
    }
    // Éviter des normales instables si les sommets sont quasi colinéaires.
    if (maxPerp < 1e-4) {
        return capsulePath(extA, extB, r);
    }

    // Somme de Minkowski avec un disque de rayon r : chaque arête est décalée selon sa normale
    // extérieure et reliée à la suivante par un arc de cercle centré sur le sommet.
    // Ainsi tous les sommets d'origine restent strictement à distance >= r du bord sans auto-intersection.
    const n = hull.length;
    const normals = [];
    for (let i = 0; i < n; i++) {
        const a = hull[i];
        const b = hull[(i + 1) % n];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy);
        normals.push({ x: dy / len, y: -dx / len });
    }

    const rr = roundCoord(r);
    const parts = [];
    for (let i = 0; i < n; i++) {
        const a = hull[i];
        const b = hull[(i + 1) % n];
        const nCurr = normals[i];
        const nNext = normals[(i + 1) % n];

        const startX = roundCoord(a.x + r * nCurr.x);
        const startY = roundCoord(a.y + r * nCurr.y);
        const endX = roundCoord(b.x + r * nCurr.x);
        const endY = roundCoord(b.y + r * nCurr.y);
        const nextStartX = roundCoord(b.x + r * nNext.x);
        const nextStartY = roundCoord(b.y + r * nNext.y);

        if (i === 0) {
            parts.push(`M ${startX},${startY}`);
        }
        parts.push(`L ${endX},${endY}`);
        if (Math.hypot(nextStartX - endX, nextStartY - endY) >= 1e-3) {
            parts.push(`A ${rr},${rr} 0 0 1 ${nextStartX},${nextStartY}`);
        }
    }
    parts.push('Z');
    return parts.join(' ');
}

function hullCentroidX(hull) {
    if (hull.length === 1) return hull[0].x;
    if (hull.length === 2) return (hull[0].x + hull[1].x) / 2;
    let area2 = 0;
    let cx = 0;
    for (let i = 0; i < hull.length; i++) {
        const a = hull[i];
        const b = hull[(i + 1) % hull.length];
        const f = a.x * b.y - b.x * a.y;
        area2 += f;
        cx += (a.x + b.x) * f;
    }
    if (Math.abs(area2) < EPS) {
        return hull.reduce((sum, p) => sum + p.x, 0) / hull.length;
    }
    return cx / (3 * area2);
}

function collectClusters(nodes, dim) {
    const clusters = new Map();
    const pushPoint = (key, label, node) => {
        if (!key || !label) return;
        let entry = clusters.get(key);
        if (!entry) {
            entry = { key, label, points: [] };
            clusters.set(key, entry);
        }
        entry.points.push({ x: node.x, y: node.y });
    };

    for (const node of nodes) {
        if (!Number.isFinite(node?.x) || !Number.isFinite(node?.y)) continue;
        if (dim === 'groupe') {
            for (const rawLabel of pnjGroups(node)) {
                const label = String(rawLabel || '').trim();
                const key = groupKey(label);
                pushPoint(key, label, node);
            }
        } else if (dim === 'lieu') {
            const label = String(node?.lieu || '').trim();
            if (!label) continue;
            pushPoint(label.toLocaleLowerCase('fr'), label, node);
        }
    }
    return clusters;
}

/**
 * Calcule les enveloppes SVG dilatées des clusters de nœuds selon 'groupe' ou 'lieu'.
 */
export function computeClusterHulls(nodes, dim, options = {}) {
    if ((dim !== 'groupe' && dim !== 'lieu') || !Array.isArray(nodes)) {
        return [];
    }
    const { margin = 64, colorIndexFor = () => 0 } = options || {};
    const radius = Number.isFinite(margin) && margin >= 1 ? margin : 1;
    const getColorIndex = typeof colorIndexFor === 'function' ? colorIndexFor : () => 0;

    const clusters = collectClusters(nodes, dim);
    const hulls = [];

    for (const { key, label, points } of clusters.values()) {
        if (points.length < 2) continue;

        const hull = convexHull(points);
        if (hull.length === 0) continue;

        const path = roundedHullPath(hull, radius);
        const minY = Math.min(...points.map(p => p.y));
        const labelX = roundCoord(hullCentroidX(hull));
        const labelY = roundCoord(minY - radius - 8);

        const raw = Number(getColorIndex(label));
        const idx = Number.isFinite(raw) ? ((Math.trunc(raw) % 10) + 10) % 10 : 0;

        hulls.push({
            key,
            label,
            path,
            labelX,
            labelY,
            colorVar: `var(--dim-${idx})`,
        });
    }

    hulls.sort((a, b) => a.label.localeCompare(b.label, 'fr', { sensitivity: 'base' }) || a.label.localeCompare(b.label));
    return hulls;
}
