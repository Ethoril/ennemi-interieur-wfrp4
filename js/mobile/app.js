import { observeMobileNavigation } from './navigation-layout.js';
import { createEnqueteWorkspaceView, lireMemoireEnquetes, remettreMemoireEnquetes, resetMobileEnquetesHome } from '../enquetes-workspace.js';
import { createAppLifecycle } from './lifecycle.js';
import { createRouter, documentTitleForRoute, parseRoute, ROUTE_NAMES } from './router.js';
import { createDefaultPublicSession } from './public-runtime.js';
import { createDefaultMjSession } from './mj-runtime.js';
import { announce, createDialogController, donneesAffichables, fondreOnglet, publicStatusKind, publicStatusMessage, renderState, signalerStockage } from './ui.js';
import { createPnjsListView, forgetOpenedPnjCard } from './views/pnjs-list.js';
import { createMjPnjsView } from './mj-pnjs-view.js';
import { createPnjDetailView } from './views/pnj-detail.js';
import { createEnquetesListView } from './views/enquetes-list.js';
import { createEnqueteDetailView } from './views/enquete-detail.js';
import { createEnquetesMjListView, clearEnquetesMjListMemory } from './views/enquetes-mj-list.js';
import { createEnqueteEditView } from './views/enquete-edit.js';
import { createPnjEditView } from './views/pnj-edit.js';
import { createFicheAccessView } from './views/fiche-access.js';
import { createFicheDetailView } from './views/fiche-detail.js';
import { getContributionClient, signInContribution as ouvrirConnexion } from './contribution-runtime.js';
import { createAdminRouteController } from './admin-route-controller.js';
import { createPublicDraftStore } from './drafts-store.js';
import { createWarmEnquetes } from './enquetes-warm.js';
import { createEnquetesDraftStore } from './enquetes-drafts-store.js';
import { createMiseAJourAuto, remettreHauteur } from './mise-a-jour.js';
import { createPwaController } from './pwa.js';
import { createPwaBanner } from './pwa-banner.js';

function placeholderView({ container, title, message, actionLabel = '', onAction = null }) {
    let mounted = false;
    return Object.freeze({
        mount({ signal } = {}) {
            if (mounted || signal?.aborted) return;
            mounted = true;
            container.replaceChildren();
            const screen = container.ownerDocument.createElement('section');
            screen.className = 'm-screen';
            const heading = container.ownerDocument.createElement('h2');
            heading.textContent = title;
            if (signal?.aborted) return;
            screen.append(heading);
            renderState(screen, { state: 'empty', title: 'Bientôt disponible', message, actionLabel, onAction });
            container.append(screen);
        },
        unmount() { container.replaceChildren(); mounted = false; },
    });
}

function sectionForRoute(route) {
    if (route?.name?.startsWith('enquete')) return 'enquetes';
    if (route?.name === ROUTE_NAMES.REGLAGES) return 'reglages';
    if (route?.name === ROUTE_NAMES.FICHES || route?.name === ROUTE_NAMES.FICHE) return 'fiches';
    return 'pnjs';
}

function sectionHash(section) {
    if (section === 'enquetes') return '#/enquetes';
    if (section === 'fiches') return '#/fiches';
    if (section === 'reglages') return '#/reglages';
    return '#/pnjs';
}

function applyTheme(documentRef, theme, toggle) {
    const normalized = theme === 'parchment' ? 'parchment' : 'dark';
    documentRef.documentElement.dataset.theme = normalized;
    if (toggle) {
        toggle.textContent = normalized === 'parchment'
            ? 'Passer au thème sombre' : 'Passer au thème parchemin';
    }
    return normalized;
}

function cacheMessage(state) {
    if (state?.cache?.persistent) return 'Les données publiques peuvent être relues hors connexion sur cet appareil.';
    if (state?.cache?.fallback) return 'Le cache durable est indisponible : gardez une connexion pour actualiser les données.';
    return 'Le mode de cache sera indiqué après le premier chargement.';
}

function createSettingsView({
    container,
    publicSession,
    mjSession,
    documentRef,
    draftStore = null,
    draftStores = [],
    pwa = null,
    announce = () => {},
    getContributionClientFn = getContributionClient,
}) {
    let unsubscribePublic = null;
    let unsubscribeMj = null;
    let unsubscribePwa = null;
    let unsubscribeContribution = null;
    let contributionClientRef = null;
    let mounted = false;
    let contributionLoaded = false;
    let contributionError = false;
    let retryingCapabilities = false;
    let contributionState = { user: null, capabilities: { role: 'public', contribution: false, characterIds: [] } };
    const allDraftStores = [...new Set([draftStore, ...draftStores].filter(store => store && typeof store.clear === 'function'))];
    const render = () => {
        if (!mounted) return;
        container.replaceChildren();
        const section = documentRef.createElement('section');
        section.className = 'm-screen m-settings';
        const heading = documentRef.createElement('h2');
        heading.textContent = 'Réglages';
        section.append(heading);
        const state = mjSession.getState();
        const busy = ['checking', 'signing-in', 'signing-out'].includes(state.status);
        const signedIn = state.status === 'gm' || state.status === 'authenticated-non-gm';
        // L'adresse permet de repérer d'un coup d'œil un mauvais compte Google
        // quand le téléphone en possède plusieurs.
        const account = state.user?.email || state.user?.displayName || 'compte Google';
        const capabilitiesMatchUser = Boolean(state.user?.uid && contributionState.user?.uid === state.user.uid);
        const hasPlayerAccess = capabilitiesMatchUser
            && (contributionState.capabilities.contribution || (contributionState.capabilities.characterIds?.length > 0));
        const authStatus = documentRef.createElement('p');
        authStatus.setAttribute('role', 'status');
        if (state.status === 'gm') {
            authStatus.textContent = `Mode MJ actif — ${account}`;
        } else if (state.status === 'authenticated-non-gm') {
            authStatus.textContent = hasPlayerAccess
                ? `Compte joueur connecté — ${account}`
                : `Compte connecté — ${account}`;
        } else if (state.status === 'signing-in') {
            authStatus.textContent = 'Connexion en cours…';
        } else if (state.status === 'checking') {
            authStatus.textContent = 'Vérification de la session…';
        } else if (state.status === 'signing-out') {
            authStatus.textContent = 'Déconnexion en cours…';
        } else {
            authStatus.textContent = 'Non connecté — consultation publique.';
        }
        section.append(authStatus);
        if (state.status === 'gm') {
            const detail = documentRef.createElement('p');
            detail.textContent = 'Fiches, enquêtes, PNJs masqués et outils MJ actifs.';
            section.append(detail);
        } else if (state.status === 'authenticated-non-gm') {
            if (hasPlayerAccess) {
                const detail = documentRef.createElement('p');
                detail.textContent = 'Fiches, enquêtes et contributions actives.';
                section.append(detail);
            } else if (contributionError) {
                const error = documentRef.createElement('p');
                error.className = 'm-settings-error';
                error.textContent = 'Impossible de vérifier les droits de campagne pour le moment.';
                section.append(error);
            } else if (!contributionLoaded || !capabilitiesMatchUser) {
                const detail = documentRef.createElement('p');
                detail.textContent = 'Vérification des droits de campagne…';
                section.append(detail);
            } else {
                const detail = documentRef.createElement('p');
                detail.textContent = 'Ce compte n’a pas d’accès MJ ou joueur sur cette campagne. Déconnectez-vous puis choisissez le compte Google relié à la campagne.';
                section.append(detail);
            }
        }
        if (state.error) {
            const error = documentRef.createElement('p');
            error.className = 'm-settings-error';
            error.textContent = state.error.kind === 'offline'
                ? 'Connexion indisponible. Réessayez lorsque le réseau sera revenu.'
                : 'La connexion Google n’a pas abouti. Vous pouvez réessayer.';
            section.append(error);
        }
        const authActions = documentRef.createElement('div');
        authActions.className = 'm-settings-actions';
        if (!signedIn) {
            const action = documentRef.createElement('button');
            action.type = 'button';
            action.className = 'm-button m-button-primary';
            action.disabled = busy;
            action.setAttribute('aria-disabled', String(busy));
            action.textContent = 'Se connecter avec Google';
            action.addEventListener('click', () => {
                if (busy) return;
                return mjSession.signIn();
            });
            authActions.append(action);
        } else {
            if (state.status === 'authenticated-non-gm' && contributionError && contributionClientRef?.refreshCapabilities) {
                const retryAction = documentRef.createElement('button');
                retryAction.type = 'button';
                retryAction.className = 'm-button';
                retryAction.disabled = busy || retryingCapabilities;
                retryAction.textContent = retryingCapabilities ? 'Vérification…' : 'Réessayer';
                retryAction.addEventListener('click', async () => {
                    if (busy || retryingCapabilities) return;
                    retryingCapabilities = true;
                    contributionError = false;
                    render();
                    try { await contributionClientRef.refreshCapabilities(); }
                    catch { contributionError = true; }
                    finally { retryingCapabilities = false; render(); }
                });
                authActions.append(retryAction);
            }
            const logoutAction = documentRef.createElement('button');
            logoutAction.type = 'button';
            logoutAction.className = 'm-button';
            logoutAction.disabled = busy;
            logoutAction.setAttribute('aria-disabled', String(busy));
            logoutAction.textContent = 'Déconnexion';
            logoutAction.addEventListener('click', () => {
                if (busy) return;
                return mjSession.signOut();
            });
            authActions.append(logoutAction);
        }
        section.append(authActions);
        const cache = documentRef.createElement('p');
        cache.textContent = cacheMessage(publicSession.getState());
        section.append(cache);
        if (allDraftStores.length) {
            const clearDrafts = documentRef.createElement('button');
            clearDrafts.type = 'button'; clearDrafts.className = 'm-button'; clearDrafts.textContent = 'Effacer les brouillons';
            clearDrafts.addEventListener('click', () => {
                if (!documentRef.defaultView?.confirm?.('Effacer tous les brouillons publics locaux, y compris les enquêtes ?')) return;
                const count = allDraftStores.reduce((total, store) => {
                    try { const cleared = store.clear(); return total + (Number.isFinite(cleared) ? cleared : 0); } catch { return total; }
                }, 0);
                render(); announce(`${count} brouillon${count === 1 ? '' : 's'} local${count === 1 ? '' : 'aux'} effacé${count === 1 ? '' : 's'}.`);
            });
            section.append(clearDrafts);
        }
        const version = documentRef.createElement('p');
        const versionMeta = documentRef.querySelector?.('meta[name="app-version"]');
        version.textContent = `Version ${versionMeta?.content || 'inconnue'}`;
        section.append(version);
        if (pwa) {
            const pwaHeading = documentRef.createElement('h3');
            pwaHeading.textContent = 'Installation et mises à jour';
            section.append(pwaHeading);
            const pwaState = pwa.getState();
            const worker = documentRef.createElement('p');
            worker.textContent = `Worker ${pwaState.workerVersion || 'non interrogé'}`;
            section.append(worker);
            const check = documentRef.createElement('button');
            check.type = 'button';
            check.className = 'm-button';
            check.textContent = pwaState.checkingForUpdate ? 'Recherche en cours…' : 'Rechercher une mise à jour';
            check.disabled = pwaState.updateRequested || pwaState.checkingForUpdate;
            check.setAttribute('aria-busy', String(pwaState.checkingForUpdate));
            check.addEventListener('click', () => { void pwa.checkForUpdate(); });
            section.append(check);
            const checkStatus = documentRef.createElement('p');
            checkStatus.setAttribute('role', 'status');
            checkStatus.setAttribute('aria-live', 'polite');
            checkStatus.setAttribute('aria-atomic', 'true');
            checkStatus.textContent = pwaState.updateCheckMessage || '';
            checkStatus.hidden = !checkStatus.textContent;
            section.append(checkStatus);
            if (pwaState.updateAvailable) {
                const update = documentRef.createElement('button');
                update.type = 'button';
                update.className = 'm-button m-button-primary';
                update.textContent = 'Appliquer la mise à jour';
                update.disabled = pwaState.updateRequested || pwaState.checkingForUpdate;
                update.addEventListener('click', () => { void (pwa.requestUpdate?.() ?? pwa.applyUpdate()); });
                section.append(update);
            }
            const hint = pwa.getInstallationHint();
            if (hint) {
                const install = documentRef.createElement('p');
                install.textContent = hint.text;
                section.append(install);
                if (hint.kind === 'android' || hint.kind === 'manual') {
                    const installButton = documentRef.createElement('button');
                    installButton.type = 'button';
                    installButton.className = 'm-button';
                    installButton.textContent = hint.kind === 'android'
                        ? 'Installer l’application' : 'Voir comment installer';
                    installButton.addEventListener('click', () => { void pwa.promptInstall(); });
                    section.append(installButton);
                }
            }
        }
        container.append(section);
    };
    return Object.freeze({
        mount() {
            if (mounted) return;
            mounted = true;
            unsubscribePublic = publicSession.subscribe(render);
            unsubscribeMj = mjSession.subscribe(render);
            void getContributionClientFn().then(client => {
                if (!mounted) return;
                contributionClientRef = client;
                unsubscribeContribution = client.watch(value => {
                    contributionState = value;
                    contributionLoaded = true;
                    contributionError = false;
                    render();
                }, () => {
                    contributionLoaded = true;
                    contributionError = true;
                    render();
                });
            }).catch(() => {});
            unsubscribePwa = pwa?.subscribe(render) || null;
            render();
        },
        unmount() {
            mounted = false;
            unsubscribePublic?.();
            unsubscribeMj?.();
            unsubscribePwa?.();
            unsubscribeContribution?.();
            unsubscribePublic = null;
            unsubscribeMj = null;
            unsubscribePwa = null;
            unsubscribeContribution = null;
            contributionClientRef = null;
            container.replaceChildren();
        },
    });
}

function boot(documentRef = globalThis.document, windowRef = globalThis.window) {
    const container = documentRef?.querySelector?.('#m-main');
    const app = documentRef?.querySelector?.('#m-app');
    const status = documentRef?.querySelector?.('#m-status');
    const routeStatus = documentRef?.querySelector?.('#m-route-status');
    const title = documentRef?.querySelector?.('#m-title');
    const back = documentRef?.querySelector?.('#m-back');
    const headerAction = documentRef?.querySelector?.('#m-header-action');
    const dialogElement = documentRef?.querySelector?.('#m-dialog');
    const dialogClose = documentRef?.querySelector?.('#m-dialog-close');
    const dialogOk = documentRef?.querySelector?.('#m-dialog-ok');
    const themeToggle = documentRef?.querySelector?.('#m-theme-toggle');
    const cacheNote = documentRef?.querySelector?.('#m-cache-note');
    if (!container || !app || !windowRef || !title || !back || !headerAction || !dialogElement) return null;

    // Une mise à jour peut conserver une ancienne coque HTML dans l'onglet ouvert.
    // Raccorder ses éléments au même layout avant de démarrer les vues et la PWA.
    if (!app.querySelector('.m-topbar')) {
        const topbar = documentRef.createElement('div');
        topbar.className = 'm-topbar';
        app.insertBefore(topbar, container);
        for (const selector of ['.m-header', '#m-pwa-banner', '#m-status', '#m-route-status']) {
            const element = app.querySelector(selector);
            if (element) topbar.append(element);
        }
    }
    if (!app.querySelector('#m-navigation')) {
        const navigation = documentRef.createElement('div');
        navigation.id = 'm-navigation';
        navigation.className = 'm-navigation';
        const nav = app.querySelector('.m-bottom-nav');
        if (nav) navigation.append(nav);
        app.append(navigation);
    }

    const stopNavigationLayout = observeMobileNavigation({ app, navigation: app.querySelector('#m-navigation'), windowRef });

    const session = createDefaultPublicSession({ navigatorRef: windowRef.navigator });
    const draftStore = createPublicDraftStore({ storage: (() => { try { return windowRef.localStorage; } catch { return null; } })() });
    const enqueteDraftStore = createEnquetesDraftStore({ storage: (() => { try { return windowRef.localStorage; } catch { return null; } })() });
    const bottomNav = documentRef.querySelector('.m-bottom-nav');
    let router;
    let currentView = null;
    let sectionAffichee = null;
    let pendingInitialRoute = null;
    let connexions = 0;
    const signInContribution = async () => {
        connexions += 1;
        try { return await ouvrirConnexion(); } finally { connexions -= 1; }
    };
    const mjSession = createDefaultMjSession({
        windowRef,
        onNavigate: target => {
            if (!router) { pendingInitialRoute = target; return; }
            windowRef.history?.replaceState?.({}, '', target);
            router.render(target, { skipGuard: true });
        },
    });
    const store = session.store;
    const warmEnquetes = createWarmEnquetes();
    let enquetesPrechargees = false;
    // Liste et fiche PNJ : tous les PNJs en session MJ, les seuls visibles sinon.
    const pnjsStore = createMjPnjsView({ store, mjSession });
    const pnjImages = () => (mjSession.getState().status === 'gm' && mjSession.getState().private?.repositories?.images) || session.getImages();
    const initialPreferences = session.getState().preferences;
    let pwa = null;
    applyTheme(documentRef, initialPreferences.theme, themeToggle);
    if (!windowRef.location?.hash) {
        windowRef.history?.replaceState?.({}, '', sectionHash(initialPreferences.lastSection));
    }

    const dialog = createDialogController({ dialog: dialogElement, documentRef });
    const retry = () => session.restart({ recoveryMode: true });
    const views = {
        [ROUTE_NAMES.PNJS]: () => createPnjsListView({
            container,
            store: pnjsStore,
            getImageService: pnjImages,
            onRetry: retry,
            getSession: () => mjSession,
            getContributionClient,
            signInContribution,
            announce: message => announce(routeStatus, message),
            onCreate: () => router.navigate({ name: ROUTE_NAMES.PNJ_NEW }),
        }),
        [ROUTE_NAMES.PNJ]: route => createPnjDetailView({
            container,
            id: route.id,
            store: pnjsStore,
            getImageService: pnjImages,
            onBack: () => router.back(),
            onRetry: retry,
            getSession: () => mjSession.getState(),
            onEdit: () => router.navigate({ name: ROUTE_NAMES.PNJ_EDIT, id: route.id }),
            getContributionClient,
            signInContribution,
            announce: message => announce(routeStatus, message),
        }),
        [ROUTE_NAMES.PNJ_NEW]: () => {
            const state = mjSession.getState();
            if (['checking', 'signing-in', 'signing-out'].includes(state.status)) {
                return placeholderView({ container, title: 'Vérification', message: 'Vérification de la session MJ…' });
            }
            if (state.status !== 'gm' || state.role !== 'mj' || typeof state.user?.uid !== 'string' || !state.user.uid) {
                return placeholderView({ container, title: 'Accès MJ requis', message: 'Cette action est réservée au MJ.', actionLabel: 'Retour', onAction: () => router.back() });
            }
            return createPnjEditView({ container, getSession: () => mjSession.getState(),
                draftStore,
                isOnline: () => windowRef.navigator?.onLine !== false,
                getRepository: () => mjSession.getState().private?.repositories?.pnjs,
                getRelationsRepository: () => mjSession.getState().private?.repositories?.relations,
                getPnjRepository: () => mjSession.getState().private?.repositories?.pnjs,
                getImageService: () => mjSession.getState().private?.repositories?.images,
                onBack: () => router.back({ skipGuard: true }), onNavigate: target => router.navigate(parseRoute(target), { replace: true, skipGuard: true }),
                announce: message => announce(routeStatus, message) });
        },
        [ROUTE_NAMES.ENQUETES]: () => {
            const state = mjSession.getState();
            if (state.status === 'gm' && state.role === 'mj' && state.user?.uid) return createEnquetesMjListView({
                container, getRepository: () => mjSession.getState().private?.repositories?.indices,
                getImageService: () => mjSession.getState().private?.repositories?.images,
                getSession: () => mjSession.getState(), onRetry: retry,
                onCreate: () => router.navigate({ name: ROUTE_NAMES.ENQUETE_NEW }),
                onEdit: id => router.navigate({ name: ROUTE_NAMES.ENQUETE_EDIT, id }),
            });
            return createEnquetesListView({ container, store, getImageService: () => session.getImages(), onRetry: retry,
                getContributionClient, signInContribution, announce: message => announce(routeStatus, message),
                onOpen: id => router.navigate({ name: ROUTE_NAMES.ENQUETE, id }) });
        },
        [ROUTE_NAMES.ENQUETE]: route => createEnqueteDetailView({
            container, id: route.id, store, getImageService: () => session.getImages(), onRetry: retry,
            onBack: () => router.back(),
            onOpenPnj: id => router.navigate({ name: ROUTE_NAMES.PNJ, id }),
            getContributionClient,
            signInContribution,
            announce: message => announce(routeStatus, message),
        }),
        [ROUTE_NAMES.ENQUETE_NEW]: () => {
            const state = mjSession.getState();
            if (['checking', 'signing-in', 'signing-out'].includes(state.status)) return placeholderView({ container, title: 'Vérification', message: 'Vérification de la session MJ…' });
            if (state.status !== 'gm' || state.role !== 'mj' || !state.user?.uid) return placeholderView({ container, title: 'Accès MJ requis', message: 'Cette action est réservée au MJ.', actionLabel: 'Retour', onAction: () => router.back() });
            return createEnqueteEditView({ container, getSession: () => mjSession.getState(), getRepository: () => mjSession.getState().private?.repositories?.indices,
                getPnjRepository: () => mjSession.getState().private?.repositories?.pnjs, getImageService: () => mjSession.getState().private?.repositories?.images,
                getContributionClient: () => mjSession.getState().private?.contributions,
                draftStore: enqueteDraftStore, isOnline: () => windowRef.navigator?.onLine !== false,
                onBack: () => router.back({ skipGuard: true }), onNavigate: target => router.navigate(parseRoute(target), { replace: true, skipGuard: true }), announce: message => announce(routeStatus, message) });
        },
        [ROUTE_NAMES.ENQUETE_EDIT]: route => {
            const state = mjSession.getState();
            if (['checking', 'signing-in', 'signing-out'].includes(state.status)) return placeholderView({ container, title: 'Vérification', message: 'Vérification de la session MJ…' });
            if (state.status !== 'gm' || state.role !== 'mj' || !state.user?.uid) return placeholderView({ container, title: 'Accès MJ requis', message: 'Cette action est réservée au MJ.', actionLabel: 'Retour', onAction: () => router.back() });
            return createEnqueteEditView({ container, id: route.id, getSession: () => mjSession.getState(), getRepository: () => mjSession.getState().private?.repositories?.indices,
                getPnjRepository: () => mjSession.getState().private?.repositories?.pnjs, getImageService: () => mjSession.getState().private?.repositories?.images,
                getContributionClient: () => mjSession.getState().private?.contributions,
                draftStore: enqueteDraftStore, isOnline: () => windowRef.navigator?.onLine !== false,
                onBack: () => router.back({ skipGuard: true }), onNavigate: target => router.navigate(parseRoute(target), { replace: true, skipGuard: true }), announce: message => announce(routeStatus, message) });
        },
        [ROUTE_NAMES.REGLAGES]: () => placeholderView({
            container, title: 'Réglages', message: 'Chargement des réglages…',
        }),
        [ROUTE_NAMES.FICHES]: () => createFicheAccessView({
            container, documentRef,
            getClient: getContributionClient,
            signIn: signInContribution,
            onOpenFiche: id => router.navigate({ name: ROUTE_NAMES.FICHE, id }),
            announce: message => announce(routeStatus, message),
        }),
        [ROUTE_NAMES.FICHE]: route => createFicheDetailView({
            container, documentRef, windowRef, route,
            navigationContainer: documentRef.querySelector('#m-navigation'),
            getClient: getContributionClient,
            signIn: signInContribution,
            // Modules chargés à la demande : les SDK de données restent hors de la coque.
            loadRuntime: () => import('./fiche-runtime.js'),
            loadCatalogue: () => import('./fiche-catalogue.js').then(module => module.loadFicheCatalogue()),
            setTitle: text => { title.textContent = text; },
            navigate: target => router.navigate(target, { replace: true }),
            announce: message => announce(routeStatus, message),
        }),
        [ROUTE_NAMES.PNJ_EDIT]: route => {
            const status = mjSession.getState();
            if (status.status === 'checking' || status.status === 'signing-in' || status.status === 'signing-out') {
                return placeholderView({ container, title: 'Vérification', message: 'Vérification de la session MJ…' });
            }
            if (status.status !== 'gm' || status.role !== 'mj' || typeof status.user?.uid !== 'string' || !status.user.uid) {
                return placeholderView({ container, title: 'Accès MJ requis', message: 'Cette action est réservée au MJ.', actionLabel: 'Retour', onAction: () => router.back() });
            }
            return createPnjEditView({ container, id: route.id, getSession: () => mjSession.getState(),
                draftStore,
                isOnline: () => windowRef.navigator?.onLine !== false,
                getRepository: () => mjSession.getState().private?.repositories?.pnjs,
                getRelationsRepository: () => mjSession.getState().private?.repositories?.relations,
                getPnjRepository: () => mjSession.getState().private?.repositories?.pnjs,
                getImageService: () => mjSession.getState().private?.repositories?.images,
                getContributionClient: () => mjSession.getState().private?.contributions,
                onBack: () => router.back({ skipGuard: true }), onNavigate: target => router.navigate(parseRoute(target), { replace: true, skipGuard: true }),
                announce: message => announce(routeStatus, message) });
        },
        [ROUTE_NAMES.UNKNOWN]: () => placeholderView({
            container,
            title: 'Écran introuvable',
            message: 'Cette adresse ne correspond pas à un écran mobile.',
            actionLabel: 'Retour',
            onAction: () => router.back(),
        }),
    };
    for (const routeName of [ROUTE_NAMES.ENQUETES, ROUTE_NAMES.ENQUETE, ROUTE_NAMES.ENQUETE_NEW, ROUTE_NAMES.ENQUETE_EDIT]) {
      views[routeName] = route => createEnqueteWorkspaceView({container,loadRuntime:warmEnquetes.loadRuntime,layout:'mobile',onMenuLabelChange:label=>headerAction.setAttribute('aria-label',label),id:route.id,initialAction:routeName.endsWith('-new')?'new':routeName.endsWith('-edit')?'edit':null,onOpen:id=>router.navigate({name:ROUTE_NAMES.ENQUETE,id}),onOpenPnj:id=>router.navigate({name:ROUTE_NAMES.PNJ,id})});
    }
    views[ROUTE_NAMES.REGLAGES] = () => createSettingsView({ container, publicSession: session, mjSession, documentRef, draftStore, draftStores: [enqueteDraftStore], pwa, announce: message => announce(routeStatus, message) });
    router = createRouter({
        windowRef,
        mountRoute: route => (views[route.name] || views[ROUTE_NAMES.UNKNOWN])(route),
        announce: message => announce(routeStatus, message),
        setScrollY: value => { container.scrollTop = value; },
        getScrollY: () => container.scrollTop,
        onRoute: (route, view) => {
            const section = sectionForRoute(route);
            // Ni au premier affichage, ni en restant dans le même onglet.
            if (sectionAffichee && sectionAffichee !== section) fondreOnglet(container, windowRef);
            sectionAffichee = section;
            // Quitter la section PNJs périme la carte ouverte : au retour, le focus va au h1.
            if (section !== 'pnjs') forgetOpenedPnjCard();
            documentRef.title = documentTitleForRoute(route);
            title.textContent = section === 'pnjs' ? 'PNJs' : section === 'enquetes' ? 'Enquêtes'
                : route.name === ROUTE_NAMES.FICHE ? 'Fiche' : section === 'fiches' ? 'Fiches' : 'Réglages';
            // La vue désigne son point d'entrée (nom de la fiche, carte d'où l'on revient) ; sinon le h1.
            (view?.focusTarget?.() || title).focus?.({ preventScroll: true });
            back.hidden = !(route.name === ROUTE_NAMES.PNJ || route.name === ROUTE_NAMES.PNJ_NEW || route.name === ROUTE_NAMES.PNJ_EDIT
                || route.name === ROUTE_NAMES.ENQUETE || route.name === ROUTE_NAMES.ENQUETE_NEW || route.name === ROUTE_NAMES.ENQUETE_EDIT || route.name === ROUTE_NAMES.FICHE || route.name === ROUTE_NAMES.UNKNOWN);
            // La fiche remplace la barre basse par ses propres onglets et a son propre menu ⋯.
            const onFiche = route.name === ROUTE_NAMES.FICHE;
            currentView = view;
            if (bottomNav) bottomNav.hidden = Boolean(documentRef.querySelector('#m-navigation .m-fiche-tabs'));
            headerAction.setAttribute('aria-label', onFiche ? 'Menu de la fiche' : route.name === ROUTE_NAMES.ENQUETE ? (view?.menuLabel?.() || 'Actions de l’enquête') : 'Actions');
            headerAction.hidden = !(onFiche || route.name === ROUTE_NAMES.ENQUETE || route.name === ROUTE_NAMES.REGLAGES);
            if (onFiche || route.name === ROUTE_NAMES.ENQUETE) {
                headerAction.setAttribute('aria-haspopup', 'menu');
                headerAction.setAttribute('aria-expanded', 'false');
            } else {
                headerAction.removeAttribute('aria-haspopup');
                headerAction.removeAttribute('aria-expanded');
            }
            documentRef.querySelectorAll('.m-bottom-nav a[data-route]').forEach(link => {
                if (link.dataset.route === section) link.setAttribute('aria-current', 'page');
                else link.removeAttribute('aria-current');
            });
            if (route.name !== ROUTE_NAMES.UNKNOWN
                && store.getState().preferences.lastSection !== section) {
                session.setPreferences({ lastSection: section });
            }
        },
    });
    // Un rechargement ferait-il perdre quelque chose ? Ne pose aucune question (contrairement à beforeLeave).
    const estOccupe = () => connexions > 0
        || ['checking', 'signing-in', 'signing-out'].includes(mjSession.getState().status)
        || [ROUTE_NAMES.PNJ_NEW, ROUTE_NAMES.PNJ_EDIT, ROUTE_NAMES.ENQUETE_NEW, ROUTE_NAMES.ENQUETE_EDIT].includes(router.getRoute()?.name)
        || Boolean(documentRef.querySelector('dialog[open]'))
        || Boolean(documentRef.activeElement?.matches?.('input, textarea, select, [contenteditable]'))
        || currentView?.saisieEnCours?.() === true;
    // Bouton « Mettre à jour » : la vue protège déjà ses formulaires (beforeLeave) ; pour le reste, on demande.
    const peutQuitter = () => router.canLeaveCurrent() !== false && (currentView?.perteSiRechargement?.() !== true
        || windowRef.confirm('Une modification n’est pas encore enregistrée. Mettre à jour maintenant peut la faire perdre. Continuer ?'));
    const majAuto = createMiseAJourAuto({
        onReport: version => pwa.signalerVersion(version),
        windowRef,
        documentRef,
        estOccupe,
        lireEcran: () => ({ hauteur: container.scrollTop, enquetes: lireMemoireEnquetes() }),
    });
    const reprise = majAuto.reprendre();
    if (reprise) remettreMemoireEnquetes(reprise.enquetes);
    pwa = createPwaController({
        majAutomatique: majAuto.seChargeDe,
        recharger: majAuto.recharger,
        windowRef,
        navigatorRef: windowRef.navigator,
        documentRef,
        router: { canLeaveCurrent: peutQuitter },
        announce: message => announce(routeStatus, message),
    });
    const pwaBanner = createPwaBanner({ documentRef, pwa });
    if (pendingInitialRoute) {
        const target = pendingInitialRoute;
        pendingInitialRoute = null;
        windowRef.history?.replaceState?.({}, '', target);
        router.render(target, { skipGuard: true });
    }

    const onBack = () => router.back();
    const onHeaderAction = event => {
        if ([ROUTE_NAMES.FICHE, ROUTE_NAMES.ENQUETE].includes(router.getRoute()?.name)) currentView?.openMenu?.(event.currentTarget);
        else dialog.show(event.currentTarget);
    };
    // Onglet « Enquêtes » de la barre du bas : toujours l'accueil Enquêtes, même depuis « Mes notes »
    // ou une enquête ouverte. Sur la même adresse, le navigateur ne déclenche rien : on le fait ici.
    const onBottomNavClick = event => {
        const link = event.target?.closest?.('a[data-route]');
        if (link?.dataset.route !== 'enquetes') return;
        resetMobileEnquetesHome();
        if (router.getRoute()?.name === ROUTE_NAMES.ENQUETES) { event.preventDefault(); currentView?.goHome?.(); }
    };
    const onDialogClose = () => dialog.close();
    const onDialogCancel = event => { event.preventDefault(); dialog.close(); };
    const onThemeToggle = () => {
        const current = store.getState().preferences.theme;
        const nextTheme = current === 'parchment' ? 'dark' : 'parchment';
        session.setPreferences({ theme: nextTheme });
        announce(routeStatus, nextTheme === 'parchment'
            ? 'Thème parchemin activé.' : 'Thème sombre activé.');
    };
    back.addEventListener('click', onBack);
    bottomNav?.addEventListener('click', onBottomNavClick);
    dialogClose?.addEventListener('click', onDialogClose);
    dialogOk?.addEventListener('click', onDialogClose);
    dialogElement.addEventListener('cancel', onDialogCancel);
    headerAction.addEventListener('click', onHeaderAction);
    themeToggle?.addEventListener('click', onThemeToggle);

    const stopRouter = router.start();
    void pwa.start();
    majAuto.start();
    const arreterHauteur = remettreHauteur({ container, hauteur: reprise?.hauteur, documentRef, windowRef });
    const unsubscribeSession = session.subscribe(state => {
        announce(status, publicStatusMessage(state));
        if (status) status.dataset.kind = publicStatusKind(state);
        signalerStockage(state, windowRef.wfrpStockage);
        // Les PNJ d'abord ; les Enquêtes se chargent ensuite, avant même d'ouvrir l'onglet.
        if (!enquetesPrechargees && donneesAffichables(state)) {
            enquetesPrechargees = true;
            void warmEnquetes.preload();
        }
        applyTheme(documentRef, state.preferences.theme, themeToggle);
        if (cacheNote) cacheNote.textContent = cacheMessage(state);
    });
    session.start();
    mjSession.start();
    pnjsStore.start();
    const adminRouteController = createAdminRouteController({
        routeNames: ROUTE_NAMES,
        onRefresh: () => router.refresh(),
        onNavigatePublic: () => router.navigate({ name: ROUTE_NAMES.PNJS }, { replace: true, skipGuard: true }),
        onAnnounce: message => announce(routeStatus, message),
    });
    const unsubscribeMj = mjSession.subscribe(() => {
        const route = router.getRoute();
        const next = mjSession.getState();
        if (next.status !== 'gm') clearEnquetesMjListMemory();
        adminRouteController.transition({ routeName: route?.name, status: next.status, role: next.role, uid: next.user?.uid });
    });
    let stopPromise = null;
    const stop = () => {
        if (stopPromise) return stopPromise;
        stopPromise = (async () => {
            stopRouter();
            pwa.stop();
            majAuto.stop();
            arreterHauteur();
            pwaBanner.stop();
            clearEnquetesMjListMemory();
            unsubscribeSession();
            unsubscribeMj();
            warmEnquetes.stop();
            dialog.close();
            back.removeEventListener('click', onBack);
            bottomNav?.removeEventListener('click', onBottomNavClick);
            dialogClose?.removeEventListener('click', onDialogClose);
            dialogOk?.removeEventListener('click', onDialogClose);
            dialogElement.removeEventListener('cancel', onDialogCancel);
            headerAction.removeEventListener('click', onHeaderAction);
            themeToggle?.removeEventListener('click', onThemeToggle);
            stopNavigationLayout();
            await session.stop();
            pnjsStore.stop();
            // Fermer uniquement les abonnements et caches mémoire : ne jamais
            // déconnecter le compte Google lors d'un pagehide ou rechargement.
            await mjSession.stop();
        })();
        return stopPromise;
    };
    return Object.freeze({ router, session, mjSession, stop });
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
    createAppLifecycle({ windowRef: window, startApp: () => boot(document, window) });
}

export { boot };

