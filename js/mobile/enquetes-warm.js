// Client Enquêtes gardé ouvert d'un écran à l'autre de l'application.
// Sans lui, chaque passage sur l'onglet, et chaque enquête ouverte, relançait toutes les lectures.
// Les écrans reçoivent un client à leur usage : le fermer les détache sans couper les abonnements.
const defaultLoad = () => import('../enquetes-runtime.js');

export function createWarmEnquetes({ loadRuntime = defaultLoad } = {}) {
    const views = new Set();
    const files = new Map();
    let shared = null;
    let sourceModule = null;
    let runtimePromise = null;
    let stopped = false;
    // Un abonnement en erreur est mort : l'écran suivant doit repartir d'une session fraîche.
    let broken = false;

    const load = () => {
        runtimePromise ??= loadRuntime().catch(error => { runtimePromise = null; throw error; });
        return runtimePromise;
    };
    const open = module => {
        if (shared) return shared;
        sourceModule = module;
        shared = module.createEnqueteClient({
            onChange: state => { for (const view of [...views]) view.onChange(state); },
            onError: error => {
                broken = true;
                for (const view of [...views]) view.onError(error);
            },
        });
        return shared;
    };

    // La liste des fichiers d'un document est gardée tant que rien n'a bougé autour de lui.
    const filesSignature = id => {
        const { session, dataEpoch, records } = shared.getState();
        const record = records.find(r => r.type === 'documents' && r.id === id);
        if (!record) return null;
        const annotations = records.filter(r => r.type === 'annotations' && r.document === id).map(r => [r.id, r.zone, r.revision]);
        return JSON.stringify([session?.uid, dataEpoch, record.zone, record.revision, record.files, annotations]);
    };
    const read = (action, id) => {
        const signature = action === 'files' ? filesSignature(id) : null;
        if (!signature) return shared.read(action, id);
        const known = files.get(id);
        if (known?.signature === signature) return known.promise;
        const entry = { signature, promise: shared.read(action, id) };
        files.set(id, entry);
        entry.promise.catch(() => { if (files.get(id) === entry) files.delete(id); });
        return entry.promise;
    };

    const createEnqueteClient = ({ onChange, onError = () => {} }) => {
        const client = open(sourceModule);
        const view = { onChange, onError };
        views.add(view);
        const retry = broken || client.getState().authState === 'error';
        // L'écran finit d'abord de ranger son client ; il reçoit ensuite ce qui est déjà en mémoire.
        globalThis.queueMicrotask(() => {
            if (!views.has(view)) return;
            if (retry) { broken = false; void client.retry(); }
            else { onChange(client.getState()); void client.revalidate(); }
        });
        return { ...client, read, close: () => { views.delete(view); } };
    };

    return Object.freeze({
        async loadRuntime() {
            const module = await load();
            sourceModule = module;
            return { ...module, createEnqueteClient };
        },
        // Lance les lectures avant que l'onglet soit ouvert. Un échec est sans effet : l'onglet réessaiera.
        async preload() {
            try {
                const module = await load();
                if (!stopped) open(module);
            } catch { /* réseau absent : l'onglet réessaiera */ }
        },
        stop() {
            stopped = true;
            views.clear();
            files.clear();
            shared?.close();
            shared = null;
        },
    });
}
