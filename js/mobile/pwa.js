const DISMISS_KEY = 'wfrp-pwa-install-dismissed-at';
const DISMISS_MS = 7 * 24 * 60 * 60 * 1000;
// Le précache pèse plusieurs Mo : sur mobile, l'installation dépasse souvent la seconde.
const INSTALL_WAIT_MS = 60 * 1000;
// Au retour au premier plan, une vérification silencieuse au plus toutes les 5 minutes.
const RESUME_CHECK_MS = 5 * 60 * 1000;

function isIos(windowRef, navigatorRef) {
    return /iphone|ipad|ipod/iu.test(navigatorRef?.userAgent || '')
        || (windowRef?.navigator?.platform === 'MacIntel' && navigatorRef?.maxTouchPoints > 1);
}

function isStandalone(windowRef, navigatorRef) {
    return navigatorRef?.standalone === true
        || windowRef?.matchMedia?.('(display-mode: standalone)')?.matches === true;
}

function readDismissed(storage, now) {
    try {
        const value = Number(storage?.getItem?.(DISMISS_KEY));
        return Number.isFinite(value) && value > 0 && value <= now && now - value < DISMISS_MS;
    } catch { return false; }
}

function safeMessage(announce, text) {
    if (typeof announce === 'function') announce(text);
}

function manualInstallMessage(navigatorRef) {
    if (/android/iu.test(navigatorRef?.userAgent || '')) {
        return 'Dans Chrome : ouvrez le menu ⋮, puis choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».';
    }
    return 'Ouvrez le menu du navigateur, puis choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».';
}

export function createPwaController({
    windowRef = globalThis.window,
    navigatorRef = windowRef?.navigator,
    documentRef = windowRef?.document,
    router = null,
    announce = () => {},
    now = () => Date.now(),
    // Vrai quand la mise à jour automatique (mise-a-jour.js) appliquera cette version au prochain retour.
    majAutomatique = () => false,
    // Recharge la page tout de suite ; le code vient du réseau d'abord, inutile d'attendre le worker.
    recharger = () => windowRef?.location?.reload?.(),
    storage = (() => { try { return windowRef?.localStorage; } catch { return null; } })(),
} = {}) {
    let registration = null;
    let waiting = null;
    let deferredPrompt = null;
    let updateAvailable = false;
    let updateQuiet = false;
    let versionEnLigne = null;
    let updateRequested = false;
    let reloadScheduled = false;
    let started = false;
    let stopped = false;
    let generation = 0;
    let checkGeneration = 0;
    let checkingForUpdate = false;
    let updateCheckMessage = '';
    let updateActionPromise = null;
    let workerVersion = null;
    let error = null;
    let installError = false;
    let lastResumeCheck = 0;
    const listeners = new Set();
    const handlers = {};
    const installingListeners = new Map();

    const standalone = () => isStandalone(windowRef, navigatorRef);
    const ios = () => isIos(windowRef, navigatorRef);
    const canOfferInstall = () => !standalone() && !readDismissed(storage, now());
    const getState = () => Object.freeze({
        supported: Boolean(navigatorRef?.serviceWorker),
        registered: Boolean(registration),
        updateAvailable: updateAvailable || Boolean(versionEnLigne),
        updateQuiet: updateQuiet && !versionEnLigne,
        updateRequested,
        checkingForUpdate,
        updateCheckMessage,
        installAvailable: Boolean(deferredPrompt) && canOfferInstall(),
        iosInstallHint: ios() && canOfferInstall(),
        standalone: standalone(),
        workerVersion,
        error,
        installError,
    });
    const emit = () => { const state = getState(); listeners.forEach(listener => listener(state)); };
    const subscribe = listener => {
        if (typeof listener !== 'function') return () => {};
        listeners.add(listener);
        listener(getState());
        return () => listeners.delete(listener);
    };

    const pageVersion = () => documentRef?.querySelector?.('meta[name="app-version"]')?.content || null;
    const askVersion = async target => {
        if (!target || typeof target.postMessage !== 'function') return null;
        if (typeof windowRef?.MessageChannel !== 'function' && typeof globalThis.MessageChannel !== 'function') return null;
        const Channel = windowRef?.MessageChannel || globalThis.MessageChannel;
        const channel = new Channel();
        const result = new Promise(resolve => {
            let settled = false;
            const finish = value => {
                if (settled) return;
                settled = true;
                channel.port1.close?.();
                channel.port2.close?.();
                resolve(value);
            };
            channel.port1.onmessage = event => finish(event.data?.version || null);
            windowRef?.setTimeout?.(() => finish(null), 800);
        });
        try { target.postMessage({ type: 'GET_VERSION' }, [channel.port2]); } catch { return null; }
        return result;
    };
    const askWorkerVersion = async (token = generation) => {
        if (stopped || !started || token !== generation) return null;
        const target = registration?.active || registration?.waiting;
        if (!target) return null;
        workerVersion = await askVersion(target);
        if (stopped || !started || token !== generation) return null;
        emit();
        return workerVersion;
    };

    const markWaiting = async (worker, token = generation) => {
        if (!worker || stopped || !started || token !== generation) return;
        waiting = worker;
        if (!navigatorRef?.serviceWorker?.controller) return;
        const signaler = quiet => {
            updateAvailable = true;
            updateQuiet = quiet;
            if (updateCheckMessage && !checkingForUpdate) updateCheckMessage = 'Mise à jour disponible.';
            if (!quiet) safeMessage(announce, 'Mise à jour disponible. Vous pouvez l’appliquer depuis Réglages.');
            emit();
        };
        const page = pageVersion();
        if (!page) { signaler(false); return; }
        const version = await askVersion(worker);
        if (stopped || !started || token !== generation || waiting !== worker || updateRequested) return;
        // La page ouverte est déjà la nouvelle (le code vient du réseau d'abord) : le worker prend le relais sans rien demander.
        if (version === page) { try { worker.postMessage({ type: 'SKIP_WAITING' }); } catch { /* au prochain lancement */ } return; }
        signaler(majAutomatique(version) === true);
    };

    const watchInstalling = (worker, token = generation) => {
        if (!worker?.addEventListener || stopped || !started || token !== generation) return;
        const previous = installingListeners.get(worker);
        if (previous) worker.removeEventListener('statechange', previous);
        const onStateChange = () => {
            if (stopped || !started || token !== generation) return;
            if (worker.state === 'installed') void markWaiting(worker, token);
            if (worker.state === 'activated' && waiting === worker) completeUpdate();
        };
        worker.addEventListener('statechange', onStateChange);
        installingListeners.set(worker, onStateChange);
        if (worker.state === 'installed') onStateChange();
    };

    const clearWaiting = () => {
        const previous = waiting;
        waiting = null;
        updateAvailable = false;
        updateQuiet = false;
        updateRequested = false;
        const listener = installingListeners.get(previous);
        if (listener) {
            previous.removeEventListener?.('statechange', listener);
            installingListeners.delete(previous);
        }
        emit();
    };

    const completeUpdate = () => {
        if (stopped) return;
        const shouldReload = updateRequested;
        clearWaiting();
        if (!shouldReload || reloadScheduled) return;
        reloadScheduled = true;
        windowRef?.location?.reload?.();
    };
    const waitForInstalled = worker => new Promise(resolve => {
        if (!worker?.addEventListener || worker.state !== 'installing') { resolve(); return; }
        let timer = null;
        const onStateChange = () => { if (worker.state !== 'installing') done(); };
        const done = () => {
            worker.removeEventListener?.('statechange', onStateChange);
            windowRef?.clearTimeout?.(timer);
            resolve();
        };
        worker.addEventListener('statechange', onStateChange);
        timer = windowRef?.setTimeout?.(done, INSTALL_WAIT_MS) ?? null;
    });
    const onUpdateFound = () => watchInstalling(registration?.installing, generation);
    const onControllerChange = () => completeUpdate();
    const onVisibilityChange = () => {
        if (stopped || !started || documentRef?.visibilityState !== 'visible') return;
        if (checkingForUpdate || updateAvailable || !registration?.update) return;
        const current = now();
        if (current - lastResumeCheck < RESUME_CHECK_MS) return;
        lastResumeCheck = current;
        // updatefound puis statechange affichent le bandeau quand le worker est prêt.
        Promise.resolve().then(() => registration.update()).catch(() => {});
    };
    const onBeforeInstallPrompt = event => {
        event.preventDefault?.();
        deferredPrompt = event;
        installError = false;
        emit();
    };
    const onAppInstalled = () => {
        deferredPrompt = null;
        installError = false;
        emit();
        safeMessage(announce, 'Application installée sur cet appareil.');
    };

    const register = async token => {
        if (!navigatorRef?.serviceWorker?.register) return null;
        try {
            const candidate = await navigatorRef.serviceWorker.register('../sw.js', {
                scope: '../', updateViaCache: 'none',
            });
            if (stopped || !started || token !== generation) return null;
            registration = candidate;
            error = null;
            registration.addEventListener?.('updatefound', onUpdateFound);
            if (registration.waiting) void markWaiting(registration.waiting, token);
            watchInstalling(registration.waiting, token);
            watchInstalling(registration.installing, token);
            emit();
            await askWorkerVersion(token);
            return registration;
        } catch {
            if (stopped || !started || token !== generation) return null;
            error = 'registration-failed';
            emit();
            return null;
        }
    };

    const start = async () => {
        if (started || stopped) return getState();
        started = true;
        handlers.beforeInstallPrompt = onBeforeInstallPrompt;
        handlers.appInstalled = onAppInstalled;
        handlers.controllerChange = onControllerChange;
        windowRef?.addEventListener?.('beforeinstallprompt', handlers.beforeInstallPrompt);
        windowRef?.addEventListener?.('appinstalled', handlers.appInstalled);
        navigatorRef?.serviceWorker?.addEventListener?.('controllerchange', handlers.controllerChange);
        lastResumeCheck = now();
        documentRef?.addEventListener?.('visibilitychange', onVisibilityChange);
        const token = ++generation;
        await register(token);
        return getState();
    };

    const checkForUpdate = async () => {
        if (!started || stopped) return false;
        const checkToken = ++checkGeneration;
        const currentRegistration = registration;
        checkingForUpdate = true;
        updateCheckMessage = 'Recherche de mise à jour en cours…';
        emit();
        const report = message => {
            updateCheckMessage = message;
            safeMessage(announce, message);
        };
        try {
            if (!currentRegistration?.update) {
                const token = ++generation;
                const retried = await register(token);
                if (stopped || !started || token !== generation || checkToken !== checkGeneration) return false;
                const succeeded = Boolean(retried);
                report(succeeded ? 'Service worker reconnecté.' : 'Service worker indisponible.');
                return succeeded;
            }
            await currentRegistration.update();
            if (stopped || !started || checkToken !== checkGeneration) return false;
            // update() rend la main dès que le nouveau worker commence à s'installer :
            // conclure à ce moment-là affichait « Aucune mise à jour » à tort.
            const installing = currentRegistration.installing;
            if (installing) {
                updateCheckMessage = 'Téléchargement de la mise à jour…';
                emit();
                await waitForInstalled(installing);
                if (stopped || !started || checkToken !== checkGeneration) return false;
            }
            if (currentRegistration.waiting) await markWaiting(currentRegistration.waiting, generation);
            if (stopped || !started || checkToken !== checkGeneration) return false;
            if (updateAvailable) report('Mise à jour disponible.');
            else if (installing?.state === 'installing') report('Mise à jour en cours de téléchargement : elle sera proposée dès qu’elle sera prête.');
            else if (installing?.state === 'redundant') report('Téléchargement de la mise à jour interrompu. Réessayez.');
            else report('Aucune mise à jour disponible.');
            return true;
        } catch {
            if (stopped || !started || checkToken !== checkGeneration) return false;
            report('Recherche de mise à jour impossible hors connexion.');
            return false;
        } finally {
            if (!stopped && started && checkToken === checkGeneration) {
                checkingForUpdate = false;
                emit();
            }
        }
    };

    const applyUpdate = () => {
        if (stopped || !started || !waiting || updateRequested) return false;
        if (router?.canLeaveCurrent?.() === false) {
            safeMessage(announce, 'Mise à jour différée : terminez ou enregistrez votre saisie.');
            return false;
        }
        updateRequested = true;
        emit();
        try { waiting.postMessage({ type: 'SKIP_WAITING' }); } catch { updateRequested = false; emit(); return false; }
        return true;
    };

    // Une version plus récente est en ligne et l'app ne s'est pas rechargée seule : le bandeau apparaît sans attendre le worker.
    const signalerVersion = version => {
        if (stopped || !started || !version || versionEnLigne === version) return;
        versionEnLigne = version;
        safeMessage(announce, 'Mise à jour disponible.');
        emit();
    };

    const requestUpdate = () => {
        if (updateActionPromise) return updateActionPromise;
        if (versionEnLigne && !stopped) {
            if (router?.canLeaveCurrent?.() === false) {
                safeMessage(announce, 'Mise à jour différée : terminez ou enregistrez votre saisie.');
                return Promise.resolve(false);
            }
            return Promise.resolve(recharger() !== false);
        }
        updateActionPromise = (async () => {
            const checked = await checkForUpdate();
            if (stopped || !started) return false;
            const activeWaiting = registration?.waiting || waiting;
            if (activeWaiting && waiting !== activeWaiting) void markWaiting(activeWaiting, generation);
            if (!checked && !activeWaiting) { clearWaiting(); return false; }
            if (!waiting) return false;
            return applyUpdate();
        })().finally(() => { updateActionPromise = null; });
        return updateActionPromise;
    };

    const promptInstall = async () => {
        if (standalone()) return false;
        if (!deferredPrompt || !canOfferInstall()) {
            safeMessage(announce, manualInstallMessage(navigatorRef));
            return false;
        }
        const prompt = deferredPrompt;
        deferredPrompt = null;
        try {
            await prompt.prompt();
            const choice = await prompt.userChoice;
            installError = false;
            if (choice?.outcome === 'dismissed') {
                try { storage?.setItem?.(DISMISS_KEY, String(now())); } catch { /* storage unavailable */ }
            }
            emit();
            return choice?.outcome === 'accepted';
        } catch {
            deferredPrompt = prompt;
            installError = true;
            safeMessage(announce, 'Installation impossible pour le moment. Réessayez.');
            emit();
            return false;
        }
    };

    const dismissInstall = () => {
        try { storage?.setItem?.(DISMISS_KEY, String(now())); } catch { /* storage unavailable */ }
        deferredPrompt = null;
        installError = false;
        emit();
    };

    const getInstallationHint = () => {
        if (standalone()) return null;
        if (deferredPrompt && canOfferInstall()) return {
            kind: 'android',
            text: installError
                ? 'Installation impossible pour le moment. Réessayez.'
                : 'Installez cette application sur votre appareil.',
        };
        if (ios()) return { kind: 'ios', text: 'Dans Safari : Partager, puis Sur l’écran d’accueil.' };
        return { kind: 'manual', text: manualInstallMessage(navigatorRef) };
    };

    const stop = () => {
        if (stopped) return;
        stopped = true;
        generation += 1;
        checkGeneration += 1;
        checkingForUpdate = false;
        updateActionPromise = null;
        windowRef?.removeEventListener?.('beforeinstallprompt', handlers.beforeInstallPrompt);
        windowRef?.removeEventListener?.('appinstalled', handlers.appInstalled);
        navigatorRef?.serviceWorker?.removeEventListener?.('controllerchange', handlers.controllerChange);
        documentRef?.removeEventListener?.('visibilitychange', onVisibilityChange);
        registration?.removeEventListener?.('updatefound', onUpdateFound);
        installingListeners.forEach((listener, worker) => worker.removeEventListener?.('statechange', listener));
        installingListeners.clear();
        listeners.clear();
    };

    return Object.freeze({
        start, stop, subscribe, getState, checkForUpdate, applyUpdate, requestUpdate, signalerVersion, promptInstall, dismissInstall,
        getInstallationHint, getDiagnostics: () => ({ appVersion: pageVersion(), workerVersion }),
    });
}
