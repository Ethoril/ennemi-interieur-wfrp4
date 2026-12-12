// Modèle pur du Tableau de liège : projection nœuds/arêtes, mise en page
// automatique sans chevauchement, recadrage et filtrage des positions.
// 100 % pur : aucun accès DOM, aucune couleur littérale, aucune mutation des entrées.
import { buildLinksIndex, dossierPieces } from './enquetes-view-model.js';
import { validId, BOARD_FRAME_COLORS } from './data/enquetes-domain.js';

const DEFAULT_TYPES = { documents: true, pnjs: true, notes: true, enquetes: true, relations: true };
const EXCERPT_PIECE = 90;
const EXCERPT_NOTE = 100;
const GAP = 12;               // marge minimale entre deux boîtes englobantes
const COORD_BOUND = 100000;    // bornes de coordonnées valides
const MAX_SAVED_POSITIONS = 1000; // limite du format serveur des dispositions
const LANE_STEP = 0.3;        // écartement d'une voie de courbure à la suivante
const LANE_WIDTH = 48;        // décalage latéral (px) d'une voie de courbure
const FIT_MIN = 0.25;
const FIT_MAX = 1.4;

const DIM_ENQUETE = { width: 220, height: 100 };
const DIM_PIECE = { width: 210, height: 124 };
const DIM_PIECE_SANS_FICHIER = { width: 210, height: 96 };
const DIM_PNJ = { width: 150, height: 104, radius: 32 };
const DIM_NOTE = { width: 185, height: 106 };

const SEMANTIC_NATURES = {
    Appuie: 'supports',
    Contredit: 'opposes',
    'Complète': 'completes',
    'Renvoie à': 'references',
};

const finite = (value, fallback = 0) => (Number.isFinite(value) ? value : fallback);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function excerptOf(text, fallback, max) {
    const source = String(text ?? '').trim() || String(fallback ?? '').trim();
    return source.slice(0, max);
}

function zoneOf(record) {
    return record?.zone ?? null;
}

// ---------------------------------------------------------------- nœuds
function enqueteNode(record, isRoot) {
    return {
        id: record.id, type: 'enquetes', zone: zoneOf(record),
        titre: record.titre ?? '', etat: record.etat ?? '', isRoot: Boolean(isRoot),
        width: DIM_ENQUETE.width, height: DIM_ENQUETE.height,
    };
}

function pieceNode(record, numero) {
    const files = Array.isArray(record.files) ? record.files : [];
    return {
        id: record.id, type: 'documents', zone: zoneOf(record), numero: numero ?? null,
        categorie: record.categorie ?? '', titre: record.titre ?? '',
        excerpt: excerptOf(record.description, record.texte, EXCERPT_PIECE),
        firstFileId: files.length ? files[0] : null,
        origine: record.origine ?? '',
        width: DIM_PIECE.width,
        height: files.length ? DIM_PIECE.height : DIM_PIECE_SANS_FICHIER.height,
    };
}

function pnjNode(pnj, role) {
    return {
        id: pnj.id, type: 'pnjs', zone: zoneOf(pnj), nom: pnj.nom ?? '', role: role ?? '',
        statut: pnj.statut ?? '', vivant: pnj.vivant, lieu: pnj.lieu ?? '',
        imagePath: pnj.imagePath || pnj.image?.path || null,
        imageUrl: pnj.imageUrl ?? null,
        radius: DIM_PNJ.radius, width: DIM_PNJ.width, height: DIM_PNJ.height,
    };
}

function noteNode(record) {
    return {
        id: record.id, type: 'notes', zone: zoneOf(record), titre: record.titre ?? '',
        excerpt: excerptOf(record.texte, record.description, EXCERPT_NOTE),
        private: true, width: DIM_NOTE.width, height: DIM_NOTE.height,
    };
}

function roleOfLink(records, rootId, otherId) {
    if (rootId == null || otherId == null) return '';
    for (const r of records) {
        if (r?.type !== 'liens') continue;
        if ((r.a === rootId && r.b === otherId) || (r.b === rootId && r.a === otherId)) return r.role || '';
    }
    return '';
}

// ---------------------------------------------------------------- arêtes
function pairKeyOf(a, b) {
    const [low, high] = a <= b ? [a, b] : [b, a];
    return `${low.length}:${low}${high}`;
}

/** Voies de courbure déterministes : une voie distincte par arête d'une même paire. */
function assignLanes(edges) {
    const groups = new Map();
    for (const e of edges) {
        const key = pairKeyOf(String(e.source), String(e.target));
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(e);
    }
    for (const group of groups.values()) {
        group.sort((a, b) => compareIds(a.id, b.id));
        group.forEach((e, i) => {
            const lane = group.length === 1 ? 0 : Math.floor(i / 2) + 1;
            e.lane = i % 2 === 0 ? lane : -lane;
            e.curveScale = e.lane * LANE_STEP;
        });
    }
}

function centerOf(node) {
    return { x: finite(node?.x), y: finite(node?.y) };
}

function idOf(value) {
    return value && typeof value === 'object' ? value.id : value;
}

/** Point d'ancrage au bord de la carte (boîte) ou du médaillon (cercle). */
function anchorOn(node, center, dx, dy) {
    const radius = finite(node?.radius, 0);
    if (radius > 0) return { x: center.x + dx * radius, y: center.y + dy * radius };
    const hw = finite(node?.width, 0) / 2;
    const hh = finite(node?.height, 0) / 2;
    const tx = dx !== 0 ? hw / Math.abs(dx) : Infinity;
    const ty = dy !== 0 ? hh / Math.abs(dy) : Infinity;
    const k = Math.min(tx, ty);
    if (!Number.isFinite(k)) return { x: center.x, y: center.y };
    return { x: center.x + dx * k, y: center.y + dy * k };
}

/**
 * Courbe quadratique M… Q… ancrée sur le bord des deux nœuds. Le point de contrôle
 * est décalé selon la voie et l'échelle de courbure dans le sens canonique de la paire.
 * Le chemin suit le sens de l'arête et mid est le point de Bézier à t = 0,5.
 */
function quadCurve(nodeA, centerA, nodeB, centerB, lane, curveScale, reversed) {
    const dx = centerB.x - centerA.x;
    const dy = centerB.y - centerA.y;
    const len = Math.hypot(dx, dy);
    // Quand les centres se confondent, les deux ancrages partent dans des directions opposées.
    const ux = len > 1e-9 ? dx / len : 1;
    const uy = len > 1e-9 ? dy / len : 0;
    const anchorA = anchorOn(nodeA, centerA, ux, uy);
    const anchorB = anchorOn(nodeB, centerB, -ux, -uy);
    const bend = Math.min(len * 0.3, 80) * finite(curveScale, 0) + finite(lane, 0) * LANE_WIDTH;
    const control = { x: (anchorA.x + anchorB.x) / 2 - uy * bend, y: (anchorA.y + anchorB.y) / 2 + ux * bend };
    const [start, end] = reversed ? [anchorB, anchorA] : [anchorA, anchorB];
    const num = value => String(finite(value));
    const path = `M${num(start.x)},${num(start.y)} Q${num(control.x)},${num(control.y)} ${num(end.x)},${num(end.y)}`;
    const mid = {
        x: 0.25 * anchorA.x + 0.5 * control.x + 0.25 * anchorB.x,
        y: 0.25 * anchorA.y + 0.5 * control.y + 0.25 * anchorB.y,
    };
    return { start, end, path, mid };
}

function readPosition(positions, id) {
    let value;
    if (positions instanceof Map) value = positions.get(id);
    else if (positions && Object.hasOwn(positions, id)) value = positions[id];
    if (Array.isArray(value) && value.length !== 2) return null;
    const [x, y] = Array.isArray(value) ? value : [value?.x, value?.y];
    return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

/**
 * E2 : géométrie des arêtes à partir de positions explicites ({ x, y } ou [x, y]).
 * Retourne un NOUVEAU tableau d'arêtes (entrées non modifiées) : start/end sur le bord
 * de la boîte ou du cercle des nœuds, chemin quadratique « M sx,sy Q cx,cy ex,ey »
 * et mid, point de Bézier à t = 0,5.
 */
export function computeEdgeGeometry(nodes, edges, positions) {
    const nodeById = new Map((Array.isArray(nodes) ? nodes : [])
        .filter(n => n && n.id != null).map(n => [n.id, n]));
    const positionOf = node => {
        const saved = node && readPosition(positions, node.id);
        if (saved) return saved;
        if (Number.isFinite(node?.x) && Number.isFinite(node?.y)) return centerOf(node);
        return { x: 0, y: 0 };
    };
    return (Array.isArray(edges) ? edges : []).map(edge => {
        const source = idOf(edge?.source);
        const target = idOf(edge?.target);
        const reversed = String(source) > String(target);
        const a = nodeById.get(reversed ? target : source);
        const b = nodeById.get(reversed ? source : target);
        return { ...edge, ...quadCurve(a, positionOf(a), b, positionOf(b), edge?.lane, edge?.curveScale, reversed) };
    });
}

export function buildBoardModel({
    enquete = null, records = [], pnjs = [], linksIndex = null, visibleTypes = null, positions = null,
} = {}) {
    const types = { ...DEFAULT_TYPES, ...(visibleTypes || {}) };
    const index = linksIndex instanceof Map ? linksIndex : buildLinksIndex(records || []);
    const rootId = enquete?.id ?? null;

    const linked = new Set();
    if (rootId != null) {
        linked.add(rootId);
        for (const nb of index.get(rootId) || []) linked.add(nb);
    }

    const numeroById = new Map();
    if (enquete) {
        for (const piece of dossierPieces(enquete, records || [], index)) numeroById.set(piece.record.id, piece.numero);
    }

    const nodes = [];
    if (enquete && rootId != null) nodes.push(enqueteNode(enquete, true));
    for (const r of records || []) {
        if (!r || r.id == null || r.id === rootId || !linked.has(r.id)) continue;
        if (r.type === 'documents' && types.documents) nodes.push(pieceNode(r, numeroById.get(r.id) ?? null));
        else if (r.type === 'notes' && types.notes) nodes.push(noteNode(r));
        else if (r.type === 'enquetes' && types.enquetes) nodes.push(enqueteNode(r, false));
    }
    for (const p of pnjs || []) {
        if (!p || p.id == null || !linked.has(p.id) || !types.pnjs) continue;
        nodes.push(pnjNode(p, roleOfLink(records || [], rootId, p.id)));
    }

    const nodeById = new Map(nodes.map(n => [n.id, n]));
    const edges = [];
    for (const r of records || []) {
        if (!r || (r.type !== 'relations' && r.type !== 'liens')) continue;
        const a = nodeById.get(r.a);
        const b = nodeById.get(r.b);
        if (!a || !b) continue;
        if (r.type === 'relations') {
            if (!types.relations || a.type !== 'documents' || b.type !== 'documents') continue;
            edges.push({
                id: r.id, kind: 'relation', source: r.a, target: r.b, nature: r.nature,
                semantic: SEMANTIC_NATURES[r.nature] || 'references',
                dashed: r.nature === 'Contredit', directed: true, label: r.nature,
            });
        } else {
            edges.push({
                id: r.id, kind: 'link', source: r.a, target: r.b, label: r.role || '',
                private: String(r.zone ?? '').startsWith('user:'), directed: false,
            });
        }
    }
    assignLanes(edges);
    return { nodes, edges: positions == null ? edges : computeEdgeGeometry(nodes, edges, positions) };
}

// ---------------------------------------------------------------- mise en page
function compareIds(left, right) {
    const a = String(left);
    const b = String(right);
    return a.localeCompare(b, 'en') || (a < b ? -1 : Number(a > b));
}

function sortForRings(list) {
    const rank = n => (n.type === 'documents' ? 0 : n.type === 'pnjs' ? 1 : n.type === 'notes' ? 2 : 3);
    return list.slice().sort((a, b) => rank(a) - rank(b)
        || finite(a.numero, Infinity) - finite(b.numero, Infinity)
        || compareIds(a.id, b.id));
}

function ringRadius(group) {
    if (!group.length) return 0;
    const need = group.reduce((sum, n) => sum + finite(n.width, 0) + GAP, 0);
    return Math.max(160, need / (2 * Math.PI));
}

function ringPlace(group, center, radius, place, linkedAngles = new Map()) {
    group.forEach((node, i) => {
        const linkedAngle = linkedAngles.get(node.id);
        const angle = linkedAngle ?? (2 * Math.PI * i) / group.length - Math.PI / 2;
        const point = { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) };
        // En cas d'encombrement, chercher d'abord dans le secteur de la pièce liée.
        const favors = linkedAngle === undefined ? null : p =>
            Math.cos(Math.atan2(p.y - center.y, p.x - center.x) - angle) >= Math.SQRT1_2;
        place(node, point, favors);
    });
}

function boxOfNode(node, p) {
    return { x: p.x, y: p.y, w: Math.max(0, finite(node.width)), h: Math.max(0, finite(node.height)) };
}

function inBounds({ x, y }) {
    return Math.abs(x) <= COORD_BOUND && Math.abs(y) <= COORD_BOUND;
}

function boundedPoint({ x, y }) {
    return { x: clamp(x, -COORD_BOUND, COORD_BOUND), y: clamp(y, -COORD_BOUND, COORD_BOUND) };
}

function tooClose(a, b) {
    return Math.abs(a.x - b.x) - (a.w + b.w) / 2 < GAP
        && Math.abs(a.y - b.y) - (a.h + b.h) / 2 < GAP;
}

function* ringCells(ring) {
    if (ring === 0) yield [0, 0];
    for (let i = -ring; i < ring; i++) {
        yield [i, -ring];
        yield [ring, i];
        yield [-i, ring];
        yield [-ring, -i];
    }
}

/** En cas de collision, explore une grille locale sans déplacer les boîtes déjà placées. */
function findFreeBox(preferred, occupied, favors) {
    const stepX = preferred.w + GAP + 1;
    const stepY = preferred.h + GAP + 1;
    const lastRing = Math.floor(2 * COORD_BOUND / Math.min(stepX, stepY));
    // Dans un secteur bloqué (par exemple au bord du tableau), garder une place libre en repli.
    const sectorRings = favors ? Math.ceil(Math.sqrt(occupied.length)) : 0;
    let fallback = null;
    for (let ring = 0; ring <= lastRing; ring++) {
        let best = null;
        let bestDistance = Infinity;
        for (const [i, j] of ringCells(ring)) {
            const dx = i * stepX;
            const dy = j * stepY;
            const box = { ...preferred, x: preferred.x + dx, y: preferred.y + dy };
            if (!inBounds(box) || occupied.some(other => tooClose(box, other))) continue;
            if (favors && !favors(box)) {
                fallback ??= box;
                continue;
            }
            const distance = dx * dx + dy * dy;
            if (distance < bestDistance) {
                best = box;
                bestDistance = distance;
            }
        }
        if (best) return best;
        if (fallback && ring >= sectorRings) return fallback;
    }
    if (fallback) return fallback;
    throw new RangeError('Aucune place libre dans les limites du tableau');
}

/**
 * Vise les pièces depuis leur position finale. Plusieurs arêtes vers une même pièce
 * comptent une seule fois dans la direction moyenne.
 */
function linkedPnjAngles(list, outer, edges, positions, center) {
    const docAngle = new Map();
    for (const node of list) {
        if (node.type !== 'documents') continue;
        const { x, y } = positions.get(node.id);
        docAngle.set(node.id, Math.atan2(y - center.y, x - center.x));
    }
    const pnjIds = new Set(outer.filter(n => n.type === 'pnjs').map(n => n.id));
    const linked = new Map();
    for (const e of Array.isArray(edges) ? edges : []) {
        const s = idOf(e?.source);
        const t = idOf(e?.target);
        for (const [pnj, doc] of [[s, t], [t, s]]) {
            if (!pnjIds.has(pnj) || !docAngle.has(doc)) continue;
            if (!linked.has(pnj)) linked.set(pnj, new Set());
            linked.get(pnj).add(doc);
        }
    }
    const angles = new Map();
    for (const [pnjId, docs] of linked) {
        let sx = 0;
        let sy = 0;
        for (const d of [...docs].sort(compareIds)) {
            const a = docAngle.get(d);
            sx += Math.cos(a);
            sy += Math.sin(a);
        }
        if (Math.hypot(sx, sy) > 1e-9) angles.set(pnjId, Math.atan2(sy, sx));
    }
    return angles;
}

export function computeAutoLayout(nodes, edges, options = {}) {
    const list = sortForRings(Array.isArray(nodes) ? nodes : []);
    const opts = options || {};
    const viewCenter = { x: finite(opts.width, 960) / 2, y: finite(opts.height, 640) / 2 };
    const positions = new Map();
    const occupied = [];
    const hints = new Map();
    const save = (node, box) => {
        positions.set(node.id, { x: box.x, y: box.y });
        occupied.push(box);
    };
    for (const node of list) {
        const point = readPosition(opts.existingPositions, node.id);
        if (!point) continue;
        // Une position hors bornes reste une préférence : la borner peut créer une collision.
        if (inBounds(point)) save(node, boxOfNode(node, point));
        else hints.set(node.id, point);
    }
    const place = (node, point, favors = null) => {
        const hint = hints.get(node.id);
        const preferred = boxOfNode(node, boundedPoint(hint ?? point));
        save(node, findFreeBox(preferred, occupied, hint ? null : favors));
    };
    const root = list.find(n => n.isRoot);
    if (root && !positions.has(root.id)) place(root, viewCenter);
    const center = positions.get(root?.id) ?? boundedPoint(viewCenter);

    const rest = list.filter(n => !positions.has(n.id));
    const inner = rest.filter(n => n.type === 'documents');
    const outer = rest.filter(n => n.type !== 'documents');
    const rInner = ringRadius(inner);
    ringPlace(inner, center, rInner, place);
    const rOuter = Math.max(ringRadius(outer), rInner + 260 + 2 * GAP);
    ringPlace(outer, center, rOuter, place, linkedPnjAngles(list, outer, edges, positions, center));
    return { positions: Object.fromEntries(positions) };
}

// ---------------------------------------------------------------- recadrage
export function computeFitTransform(nodes = [], frames = [], view = {}) {
    const width = finite(view?.width, 960);
    const height = finite(view?.height, 640);
    const padding = finite(view?.padding, 48);
    const usableW = Math.max(width - 2 * padding, 1e-6);
    const usableH = Math.max(height - 2 * padding, 1e-6);

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const addBox = (left, top, right, bottom) => {
        minX = Math.min(minX, left);
        maxX = Math.max(maxX, right);
        minY = Math.min(minY, top);
        maxY = Math.max(maxY, bottom);
    };
    for (const n of nodes || []) {
        const x = finite(n?.x), y = finite(n?.y);
        const halfWidth = finite(n?.width) / 2, halfHeight = finite(n?.height) / 2;
        addBox(x - halfWidth, y - halfHeight, x + halfWidth, y + halfHeight);
    }
    for (const f of frames || []) {
        const x = finite(f?.x), y = finite(f?.y);
        addBox(x, y, x + finite(f?.width), y + finite(f?.height));
    }

    if (minX > maxX || minY > maxY) return { x: width / 2, y: height / 2, k: 1 };

    const bw = Math.max(maxX - minX, 1e-6);
    const bh = Math.max(maxY - minY, 1e-6);
    const k = clamp(Math.min(usableW / bw, usableH / bh), FIT_MIN, FIT_MAX);
    return {
        x: width / 2 - k * (minX + maxX) / 2,
        y: height / 2 - k * (minY + maxY) / 2,
        k,
    };
}

// ---------------------------------------------------------------- filtrage des positions
// `frames` : les cadres nommés de la disposition sont conservés tels quels (ils ne sont pas
// des enregistrements) : un ID de cadre présent dans `positions` ne doit jamais être purgé.
export function sanitizeBoardPositions(positions, activeRecords = [], activePnjs = [], { targetZone = null, frames = null } = {}) {
    const zoneOfId = new Map();
    for (const r of [...(activeRecords || []), ...(activePnjs || [])]) {
        if (r && r.id != null) zoneOfId.set(r.id, r.zone ?? null);
    }
    const frameIds = new Set((frames || []).map(f => f?.id).filter(id => validId(id)));
    const entries = [];
    for (const id of Object.keys(positions || {})) {
        if (!validId(id)) continue;
        const point = readPosition(positions, id);
        if (!point || !inBounds(point)) continue;
        if (frameIds.has(id)) {
            entries.push([id, [point.x, point.y]]);
            if (entries.length === MAX_SAVED_POSITIONS) break;
            continue;
        }
        if (!zoneOfId.has(id)) continue;
        const zone = zoneOfId.get(id);
        if (targetZone === 'commun' && zone !== 'commun') continue;
        if (targetZone === 'mj' && String(zone ?? '').startsWith('user:')) continue;
        entries.push([id, [point.x, point.y]]);
        if (entries.length === MAX_SAVED_POSITIONS) break;
    }
    return Object.fromEntries(entries);
}

// ---------------------------------------------------------------- disposition active (T-03)
/**
 * Vues de tableau proposées pour une enquête :
 * - enquête `commun` : « Tableau du groupe » (défaut, zone `commun`) + « Ma vue perso »
 *   (zone `user:<uid>`) ; le MJ y ajoute « Vue MJ » (zone `mj`) s'il a sa couche secrète,
 *   jamais proposée à un joueur ;
 * - enquête `mj` : « Vue MJ » + « Ma vue perso » (MJ uniquement pour la couche mj) ;
 * - enquête `user:*` : uniquement « Ma vue perso ».
 * `active` vaut l'option préférée si elle existe encore, sinon le défaut (groupe > mj > perso).
 */
export function resolveBoardDisposition({ enquete = null, session = null, records = [], preferredKey = null } = {}) {
    const uid = session?.uid ?? null;
    const isGm = session?.role === 'mj';
    const zone = enquete?.zone ?? null;
    const findRecord = z => (records || []).find(r => r && r.type === 'dispositions' && r.enquete === enquete?.id && r.zone === z) || null;
    const options = [];
    const push = (key, label, z) => options.push({ key, label, zone: z, record: findRecord(z) });
    if (zone === 'commun') {
        push('groupe', 'Tableau du groupe', 'commun');
        if (uid) push('perso', 'Ma vue perso', 'user:' + uid);
        if (isGm && findRecord('mj')) push('mj', 'Vue MJ', 'mj');
    } else if (zone === 'mj') {
        if (isGm) push('mj', 'Vue MJ', 'mj');
        if (uid) push('perso', 'Ma vue perso', 'user:' + uid);
    } else if (typeof zone === 'string' && zone.startsWith('user:') && uid) {
        push('perso', 'Ma vue perso', 'user:' + uid);
    }
    const active = options.find(o => o.key === preferredKey)
        || options.find(o => o.key === 'groupe')
        || options.find(o => o.key === 'mj')
        || options[0] || null;
    return { options, active };
}

// ---------------------------------------------------------------- cadres nommés (T-03)
export const FRAME_MIN_SIZE = 120;
export const FRAME_MAX_SIZE = 20000;
export const FRAME_DEFAULT_SIZE = { width: 360, height: 260 };
export const FRAME_DEFAULT_TITLE = 'Nouvelle piste';
export const FRAME_DEFAULT_COLOR = 'gold';
// Bornes du format serveur (js/data/enquetes-domain.js) : titre ≤ 80 caractères, ≤ 30 cadres.
export const FRAME_TITLE_MAX = 80;
export const FRAME_MAX_COUNT = 30;

/** Cadre normalisé : titre « Nouvelle piste » tronqué à 80 caractères, couleur gold, taille 360×260 par défaut. */
export function createBoardFrame({ id, x = 0, y = 0, title = null, color = null, width = null, height = null } = {}) {
    return {
        id: String(id),
        title: String(title ?? FRAME_DEFAULT_TITLE).slice(0, FRAME_TITLE_MAX),
        x: finite(x), y: finite(y),
        width: clamp(finite(width, FRAME_DEFAULT_SIZE.width), FRAME_MIN_SIZE, FRAME_MAX_SIZE),
        height: clamp(finite(height, FRAME_DEFAULT_SIZE.height), FRAME_MIN_SIZE, FRAME_MAX_SIZE),
        color: BOARD_FRAME_COLORS.includes(color) ? color : FRAME_DEFAULT_COLOR,
    };
}

/** Redimensionnement borné au minimum 120×120 (et au maximum serveur 20000). */
export function resizeBoardFrame(frame, width, height) {
    return {
        ...frame,
        width: clamp(finite(width, frame?.width), FRAME_MIN_SIZE, FRAME_MAX_SIZE),
        height: clamp(finite(height, frame?.height), FRAME_MIN_SIZE, FRAME_MAX_SIZE),
    };
}

/** Nœuds dont le centre (x, y) tombe dans le rectangle du cadre : bords haut/gauche inclus, coin opposé exclu. */
export function cardsInsideFrame(frame, nodes) {
    if (!frame) return [];
    const x = finite(frame.x), y = finite(frame.y);
    const w = finite(frame.width), h = finite(frame.height);
    return (Array.isArray(nodes) ? nodes : []).filter(n => n && n.id != null
        && Number.isFinite(n.x) && Number.isFinite(n.y)
        && n.x >= x && n.x < x + w && n.y >= y && n.y < y + h);
}

/** Audience la plus restrictive entre deux zones : user:* > mj > commun. */
export function mostRestrictiveZone(zones) {
    const list = (Array.isArray(zones) ? zones : []).filter(Boolean).map(String);
    const owner = list.find(z => z.startsWith('user:'));
    if (owner) return owner;
    return list.includes('mj') ? 'mj' : 'commun';
}
