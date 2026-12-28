import { createPublicMobileClient } from '../data/firebase-clients.js';
// Les anciennes pièces quittent les abonnements anonymes avec le remplacement V2.
import { createPublicImagesRepository } from '../data/images-repository.js';
import { createImageDiskCache, PUBLIC_SCOPE } from '../data/image-disk-cache.js';
import { createPublicPnjRepository } from '../data/pnjs-repository.js';
import { createPublicRelationsRepository } from '../data/relations-repository.js';
import { createPublicMobileSession } from './session.js';

const DEFAULT_BUILDERS = Object.freeze({
    client: createPublicMobileClient,
    pnjs: createPublicPnjRepository,
    relations: createPublicRelationsRepository,
    indices: () => ({ subscribeDiscovered(onData) { onData([], { fromCache: false, hasPendingWrites: false }); return () => {}; } }),
    images: createPublicImagesRepository,
});

// Un portrait repassé en secret quitte l'appareil dès que le serveur confirme la liste visible.
function forgetHiddenPortraits(repository, diskCache) {
    if (typeof repository?.subscribeVisible !== 'function') return repository;
    return Object.freeze({
        ...repository,
        subscribeVisible: (onData, onError) => repository.subscribeVisible((items, metadata) => {
            if (metadata?.fromCache === false) {
                const visible = new Set(items.map(item => item?.image?.path).filter(Boolean));
                void diskCache.retain(path => visible.has(path));
            }
            onData(items, metadata);
        }, onError),
    });
}

function cancelled(operation) {
    return Object.assign(new Error('public runtime cancelled'), { code: 'aborted', operation });
}

export function createPublicSessionComposition({
    sdk,
    storageSdk = null,
    config,
    options = {},
    builders = DEFAULT_BUILDERS,
} = {}) {
    if (!sdk || !config || !builders
        || !['client', 'pnjs', 'relations', 'indices'].every(name => typeof builders[name] === 'function')) {
        throw new TypeError('sdk, config et fabriques publiques requis');
    }
    const clientFactory = async ({ signal, recoveryMode = false } = {}) => {
        if (signal?.aborted) throw cancelled('public-client');
        const client = await builders.client({ sdk, config, recoveryMode: recoveryMode === true });
        if (!signal?.aborted) return client;
        await client?.close?.();
        throw cancelled('public-client');
    };
    const repositoryFactories = ({ client, signal } = {}) => {
        if (signal?.aborted) throw cancelled('public-repositories');
        const repositories = {
            pnjs: builders.pnjs({ sdk, client }),
            relations: builders.relations({ sdk, client }),
            indices: builders.indices({ sdk, client }),
        };
        if (typeof builders.images === 'function') {
            if (!storageSdk) throw new TypeError('storageSdk public requis');
            const diskCache = createImageDiskCache({ scope: PUBLIC_SCOPE });
            repositories.images = builders.images({ storageSdk, storage: client.storage, diskCache });
            repositories.pnjs = forgetHiddenPortraits(repositories.pnjs, diskCache);
        }
        return repositories;
    };
    return createPublicMobileSession({ ...options, clientFactory, repositoryFactories });
}

