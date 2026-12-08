import { stripAccents } from './utils.js';

// Normalise un identifiant d'extrémité en chaîne non vide pour ignorer les liens incomplets.
function normalizeEndpointId(raw) {
    if (typeof raw === 'string') return raw;
    if (raw != null && typeof raw !== 'object') return String(raw);
    return '';
}

function extractEndpoints(link) {
    const sourceId = normalizeEndpointId(link?.source?.id ?? link?.source);
    const targetId = normalizeEndpointId(link?.target?.id ?? link?.cible ?? link?.target);
    return { sourceId, targetId };
}

function addLinkIdentifiers(targetSet, link) {
    if (link?.id != null && link.id !== '') targetSet.add(link.id);
    if (Array.isArray(link?._curveMemberIds)) {
        for (const memberId of link._curveMemberIds) {
            if (memberId != null && memberId !== '') targetSet.add(memberId);
        }
    }
}

function buildAdjacency(links) {
    const adjacency = new Map();
    if (!Array.isArray(links)) return adjacency;
    for (const link of links) {
        const { sourceId, targetId } = extractEndpoints(link);
        if (!sourceId || !targetId) continue;
        if (!adjacency.has(sourceId)) adjacency.set(sourceId, []);
        if (!adjacency.has(targetId)) adjacency.set(targetId, []);
        adjacency.get(sourceId).push({ neighborId: targetId, link });
        adjacency.get(targetId).push({ neighborId: sourceId, link });
    }
    return adjacency;
}

/**
 * Retourne la clé normalisée d'un type de relation (sans accent, trimée, minuscules).
 */
export function relationTypeKey(value) {
    return stripAccents(String(value ?? '').trim()).toLowerCase();
}

/**
 * Retourne la liste triée sans doublon des types de relations non vides présents.
 */
export function collectRelationTypes(links = []) {
    if (!Array.isArray(links)) return [];
    const byKey = new Map();
    for (const link of links) {
        const label = String(link?.type ?? '').trim();
        if (!label) continue;
        const key = relationTypeKey(label);
        if (!byKey.has(key)) byKey.set(key, label);
    }
    return [...byKey.values()].sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }));
}

/**
 * Indique si le type d'un lien reste actif face à un ensemble de types masqués.
 */
export function isRelationTypeActive(link, hiddenTypes) {
    if (!hiddenTypes) return true;
    const typeKey = relationTypeKey(link?.type);
    if (hiddenTypes instanceof Set) {
        if (hiddenTypes.size === 0) return true;
        if (hiddenTypes.has(typeKey)) return false;
        for (const entry of hiddenTypes) {
            if (relationTypeKey(entry) === typeKey) return false;
        }
        return true;
    }
    let entries;
    if (Array.isArray(hiddenTypes)) entries = hiddenTypes;
    else if (typeof hiddenTypes === 'string') entries = [hiddenTypes];
    else if (typeof hiddenTypes?.[Symbol.iterator] === 'function') entries = [...hiddenTypes];
    else return true;

    if (entries.length === 0) return true;
    return !entries.some(entry => relationTypeKey(entry) === typeKey);
}

/**
 * Calcule le voisinage non orienté atteignable en 1 ou 2 sauts depuis startId.
 */
export function neighborhoodNetwork(startId, links = [], depth = 1) {
    if (!startId) return { nodeIds: new Set(), linkIds: new Set() };
    const numericDepth = Number(depth);
    const maxDepth = Number.isFinite(numericDepth) && numericDepth >= 2 ? 2 : 1;
    const adjacency = buildAdjacency(links);

    const distances = new Map([[startId, 0]]);
    const queue = [startId];
    let head = 0;
    while (head < queue.length) {
        const current = queue[head++];
        const currentDist = distances.get(current);
        if (currentDist >= maxDepth) continue;
        for (const { neighborId } of adjacency.get(current) ?? []) {
            if (!distances.has(neighborId)) {
                distances.set(neighborId, currentDist + 1);
                queue.push(neighborId);
            }
        }
    }

    const nodeIds = new Set(distances.keys());
    const linkIds = new Set();
    if (Array.isArray(links)) {
        for (const link of links) {
            const { sourceId, targetId } = extractEndpoints(link);
            if (!sourceId || !targetId) continue;
            const dSource = distances.get(sourceId);
            const dTarget = distances.get(targetId);
            // Un lien à la frontière (les deux bouts à distance maxDepth) n'est pas traversé depuis le centre.
            if (dSource !== undefined && dTarget !== undefined && Math.min(dSource, dTarget) < maxDepth) {
                addLinkIdentifiers(linkIds, link);
            }
        }
    }
    return { nodeIds, linkIds };
}

/**
 * Recherche un plus court chemin non orienté entre deux personnages via BFS.
 */
export function shortestPathBetween(fromId, toId, links = []) {
    if (!fromId || !toId) return null;
    if (fromId === toId) return { nodeIds: [fromId], linkIds: [], hops: 0 };

    const adjacency = buildAdjacency(links);
    const visited = new Set([fromId]);
    const parent = new Map();
    const queue = [fromId];
    let head = 0;
    let found = false;

    while (head < queue.length && !found) {
        const current = queue[head++];
        for (const { neighborId, link } of adjacency.get(current) ?? []) {
            if (visited.has(neighborId)) continue;
            visited.add(neighborId);
            parent.set(neighborId, { prevId: current, link });
            if (neighborId === toId) {
                found = true;
                break;
            }
            queue.push(neighborId);
        }
    }

    if (!found) return null;

    const nodeIds = [];
    const linkIds = [];
    const memberLinkIds = new Set();
    let hasCurveMembers = false;
    let cursor = toId;

    while (cursor !== fromId) {
        const step = parent.get(cursor);
        nodeIds.push(cursor);
        if (step.link?.id != null && step.link.id !== '') linkIds.push(step.link.id);
        if (Array.isArray(step.link?._curveMemberIds)) {
            hasCurveMembers = true;
            addLinkIdentifiers(memberLinkIds, step.link);
        }
        cursor = step.prevId;
    }
    nodeIds.push(fromId);
    nodeIds.reverse();
    linkIds.reverse();

    const result = { nodeIds, linkIds, hops: nodeIds.length - 1 };
    if (hasCurveMembers) result.memberLinkIds = memberLinkIds;
    return result;
}

/**
 * Filtre les PNJs cibles pour le sélecteur de relation sans sensibilité aux accents,
 * en excluant le personnage courant et en conservant l'option déjà sélectionnée.
 */
export function filterRelationTargets(nodes = [], { excludeId = '', query = '', selectedId = '' } = {}) {
    if (!Array.isArray(nodes)) return [];
    const normalizedQuery = stripAccents(String(query ?? '').trim().toLowerCase());
    return nodes
        .filter(node => {
            if (!node || !node.id || node.id === excludeId) return false;
            if (selectedId && node.id === selectedId) return true;
            if (!normalizedQuery) return true;
            const name = stripAccents(String(node.nom ?? '').toLowerCase());
            return name.includes(normalizedQuery);
        })
        .sort((a, b) => {
            const cmp = String(a.nom ?? '').localeCompare(String(b.nom ?? ''), 'fr', { sensitivity: 'base' });
            if (cmp !== 0) return cmp;
            return String(a.id).localeCompare(String(b.id), 'fr');
        });
}
