// Pont lecture seule entre les PNJs et le module Enquêtes V2.
// Aucun import Firebase ici pour garder les projections testables sous Node sans DOM.

export const BRIDGE_TYPES = Object.freeze(['enquetes', 'documents', 'liens', 'evenements']);

function recordSortTitle(record) {
    return String(record?.titre || record?.repere || record?.id || '');
}

function compareRecordsByTitle(a, b) {
    const cmp = recordSortTitle(a).localeCompare(recordSortTitle(b), 'fr', { sensitivity: 'base' });
    if (cmp !== 0) return cmp;
    return String(a?.id || '').localeCompare(String(b?.id || ''), 'fr');
}

function indexRecords(records) {
    const activeRecords = [];
    const activeById = new Map();
    const allById = new Map();
    if (!Array.isArray(records)) {
        return { activeRecords, activeById, allById };
    }
    for (const record of records) {
        if (!record || typeof record.id !== 'string' || !record.id) continue;
        if (!allById.has(record.id) || record.state !== 'trashed') {
            allById.set(record.id, record);
        }
        if (record.state === 'trashed') continue;
        if (!activeById.has(record.id)) {
            activeById.set(record.id, record);
            activeRecords.push(record);
        }
    }
    return { activeRecords, activeById, allById };
}

function otherEndpoint(lien, id) {
    if (lien.a === id) return lien.b;
    if (lien.b === id) return lien.a;
    return null;
}

export function enquetesForPnj(pnjId, records = []) {
    if (!pnjId || typeof pnjId !== 'string') {
        return { enquetes: [], documents: [] };
    }

    const { activeRecords, activeById } = indexRecords(records);
    const liens = [];
    const evenements = [];
    for (const record of activeRecords) {
        if (record.type === 'liens') liens.push(record);
        else if (record.type === 'evenements') evenements.push(record);
    }

    const enquetesMap = new Map();
    const documentsMap = new Map();

    const addEnquete = (record, role, throughDocument) => {
        const existing = enquetesMap.get(record.id);
        if (!existing) {
            enquetesMap.set(record.id, { record, role, throughDocument });
            return;
        }
        // Un lien direct vers l'enquête prévaut toujours sur un lien indirect via une pièce.
        if (existing.throughDocument && !throughDocument) {
            enquetesMap.set(record.id, { record, role, throughDocument: false });
            return;
        }
        if (existing.throughDocument === throughDocument && !existing.role && role) {
            existing.role = role;
        }
    };

    const addDocument = (record, role) => {
        const existing = documentsMap.get(record.id);
        if (!existing) {
            documentsMap.set(record.id, { record, role });
            return;
        }
        if (!existing.role && role) {
            existing.role = role;
        }
    };

    for (const lien of liens) {
        const otherId = otherEndpoint(lien, pnjId);
        if (!otherId) continue;
        const target = activeById.get(otherId);
        if (!target) continue;
        const role = String(lien.role || '').trim();
        if (target.type === 'enquetes') {
            addEnquete(target, role, false);
        } else if (target.type === 'documents') {
            addDocument(target, role);
        }
    }

    for (const ev of evenements) {
        if (!Array.isArray(ev.pnjs) || !ev.pnjs.includes(pnjId) || !ev.enquete) continue;
        const enquete = activeById.get(ev.enquete);
        if (enquete?.type === 'enquetes') {
            addEnquete(enquete, '', false);
        }
    }

    for (const [docId, docEntry] of documentsMap.entries()) {
        for (const lien of liens) {
            const otherId = otherEndpoint(lien, docId);
            if (!otherId) continue;
            const enquete = activeById.get(otherId);
            if (enquete?.type === 'enquetes') {
                addEnquete(enquete, docEntry.role || '', true);
            }
        }
        for (const ev of evenements) {
            if (!Array.isArray(ev.documents) || !ev.documents.includes(docId) || !ev.enquete) continue;
            const enquete = activeById.get(ev.enquete);
            if (enquete?.type === 'enquetes') {
                addEnquete(enquete, docEntry.role || '', true);
            }
        }
    }

    const enquetes = [...enquetesMap.values()].sort((a, b) => compareRecordsByTitle(a.record, b.record));
    const documents = [...documentsMap.values()].sort((a, b) => compareRecordsByTitle(a.record, b.record));
    return { enquetes, documents };
}

export function pnjIdsForEnquete(enqueteId, records = []) {
    const result = new Set();
    if (!enqueteId || typeof enqueteId !== 'string') return result;

    const { activeRecords, activeById, allById } = indexRecords(records);
    const enquete = activeById.get(enqueteId);
    if (!enquete || enquete.type !== 'enquetes') return result;

    const isPnjCandidateId = id => {
        if (typeof id !== 'string' || !id || id === enqueteId) return false;
        const known = allById.get(id);
        // Les PNJs ne sont pas souscrits dans ce pont (subscribePnjs: false),
        // donc un ID absent de records est accepté, mais tout type non-PNJ connu est exclu.
        if (!known) return true;
        return known.type === 'pnjs' && known.state !== 'trashed';
    };

    const liens = [];
    const evenements = [];
    for (const record of activeRecords) {
        if (record.type === 'liens') liens.push(record);
        else if (record.type === 'evenements') evenements.push(record);
    }

    const attachedDocIds = new Set();

    for (const lien of liens) {
        const otherId = otherEndpoint(lien, enqueteId);
        if (!otherId) continue;
        if (isPnjCandidateId(otherId)) {
            result.add(otherId);
        } else if (activeById.get(otherId)?.type === 'documents') {
            attachedDocIds.add(otherId);
        }
    }

    for (const ev of evenements) {
        if (ev.enquete !== enqueteId) continue;
        if (Array.isArray(ev.pnjs)) {
            for (const pnjId of ev.pnjs) {
                if (isPnjCandidateId(pnjId)) result.add(pnjId);
            }
        }
        if (Array.isArray(ev.documents)) {
            for (const docId of ev.documents) {
                if (activeById.get(docId)?.type === 'documents') {
                    attachedDocIds.add(docId);
                }
            }
        }
    }

    if (attachedDocIds.size > 0) {
        for (const lien of liens) {
            if (attachedDocIds.has(lien.a) && isPnjCandidateId(lien.b)) {
                result.add(lien.b);
            }
            if (attachedDocIds.has(lien.b) && isPnjCandidateId(lien.a)) {
                result.add(lien.a);
            }
        }
    }

    return result;
}

export function availableEnquetesList(records = []) {
    const { activeRecords } = indexRecords(records);
    return activeRecords
        .filter(record => record.type === 'enquetes')
        .sort((a, b) => {
            const archA = a.archive === true ? 1 : 0;
            const archB = b.archive === true ? 1 : 0;
            if (archA !== archB) return archA - archB;
            return compareRecordsByTitle(a, b);
        });
}

function isUsableSession(session) {
    return Boolean(session && session.active === true && !session.maintenance && session.role !== 'ancien');
}

function emptyBridgeState() {
    return { authenticated: false, ready: false, session: null, records: [] };
}

export function createPnjEnquetesBridge({
    onChange = () => {},
    onError = () => {},
    loadRuntime = () => import('./enquetes-runtime.js'),
} = {}) {
    let active = true;
    let generation = 0;
    let currentUid = null;
    let client = null;
    let state = emptyBridgeState();

    const getState = () => ({ ...state, records: [...state.records] });

    const closeClient = () => {
        const previous = client;
        client = null;
        previous?.close?.();
    };

    const syncAuth = async user => {
        if (!active) return;
        const uid = user?.uid || null;
        if (!uid) {
            generation += 1;
            currentUid = null;
            closeClient();
            state = emptyBridgeState();
            onChange(getState());
            return;
        }

        if (uid === currentUid) return;

        const token = ++generation;
        currentUid = uid;
        closeClient();
        state = { authenticated: true, ready: false, session: null, records: [] };

        let runtime;
        try {
            runtime = await loadRuntime();
        } catch (error) {
            if (!active || token !== generation) return;
            currentUid = null;
            onError(error);
            return;
        }

        if (!active || token !== generation) return;

        const created = runtime.createEnqueteClient({
            enablePersistence: false,
            subscribePnjs: false,
            types: BRIDGE_TYPES,
            onChange: snapshot => {
                if (!active || token !== generation) return;
                const session = snapshot?.session || null;
                const ready = Boolean(snapshot?.authState === 'ready' && isUsableSession(session));
                const records = ready && Array.isArray(snapshot?.records)
                    ? snapshot.records.filter(r => r && r.state !== 'trashed')
                    : [];
                state = { authenticated: true, ready, session, records };
                onChange(getState());
            },
            onError,
        });

        // Un appel à syncAuth(null) ou close() a pu survenir pendant le callback initial synchrone.
        if (!active || token !== generation) {
            created?.close?.();
            return;
        }
        client = created;
    };

    const close = () => {
        active = false;
        generation += 1;
        currentUid = null;
        closeClient();
        state = emptyBridgeState();
    };

    return {
        syncAuth,
        getState,
        close,
    };
}
