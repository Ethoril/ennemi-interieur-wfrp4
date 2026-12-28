import { auth, ADMIN_EMAIL } from './firebase-init.js';
import { signInWithPopup, GoogleAuthProvider, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js';

import { clearPrivateImages } from './data/image-disk-cache.js';

export { auth, ADMIN_EMAIL };

/**
 * Checks if the given user has administrator / Game Master access.
 * @param {Object} user - The Firebase User object.
 * @returns {boolean} True if the user is the admin/GM.
 */
export function isUserAdmin(user) {
    return !!(user && user.email === ADMIN_EMAIL && user.emailVerified === true);
}

/**
 * Monitors the authentication state and triggers the callback with updated admin status.
 * @param {Function} callback - Function called with (user, isAdmin).
 * @returns {Function} Unsubscribe function returned by onAuthStateChanged.
 */
export function watchAuth(callback) {
    return onAuthStateChanged(auth, (user) => {
        const isAdmin = isUserAdmin(user);
        callback(user, isAdmin);
    });
}

/**
 * Initiates the Google Sign-in flow.
 * @returns {Promise} Resolves with the Sign-in result.
 */
export async function loginWithGoogle() {
    const provider = new GoogleAuthProvider();
    // Toujours proposer le choix du compte : sur un téléphone à plusieurs
    // comptes, Google peut sinon reprendre d'office un compte sans accès.
    provider.setCustomParameters({ prompt: 'select_account' });
    return signInWithPopup(auth, provider);
}

/**
 * Initiates Google Sign-out.
 * @returns {Promise} Resolves when signed out.
 */
export async function logout() {
    await signOut(auth);
    await clearPrivateImages();
}
