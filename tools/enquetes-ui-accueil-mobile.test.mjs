// Accueil Enquêtes sur téléphone : bouton « Nouvelle enquête » visible, retour à l’accueil
// par l’onglet du bas, menu ⋯ gardé à l’écran.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fixture } from './lib/enquetes-ui-fixture.mjs';
import { createDocument, flush } from './lib/enquetes-test-dom.mjs';
import { createActionMenu } from '../js/enquetes-menu.js';
import { resetMobileEnquetesHome } from '../js/enquetes-workspace.js';

const visible = f => f.container.querySelectorAll('button').filter(b => b.getAttribute('role') !== 'menuitem').map(b => b.textContent);
const title = f => f.container.querySelectorAll('h2')[0]?.textContent;

for (const layout of ['mobile', 'desktop']) {
    test(`${layout} : le MJ voit un bouton « Nouvelle enquête » sur l’accueil, qui ouvre l’éditeur`, async () => {
        const f = await fixture({ role: 'mj', layout, id: null });
        assert.ok(visible(f).includes('＋ Nouvelle enquête'));
        f.button('＋ Nouvelle enquête').click(); await flush();
        assert.ok(f.container.querySelectorAll('h2').some(h => h.textContent === 'Créer une enquête'));
        f.view.unmount();
    });
    test(`${layout} : un joueur ne voit pas ce bouton`, async () => {
        const f = await fixture({ role: 'joueur', layout, id: null });
        assert.ok(!visible(f).some(t => t.includes('Nouvelle enquête')));
        f.view.unmount();
    });
}

test('mobile : depuis « Mes notes », l’onglet Enquêtes ramène à l’accueil (même écran ou nouvel affichage)', async () => {
    let f = await fixture({ role: 'joueur', layout: 'mobile', id: null });
    f.button('Mes notes').click(); await flush();
    assert.equal(title(f), 'Mes notes');
    f.view.goHome(); await flush();
    assert.equal(title(f), 'Enquêtes');
    f.button('Mes notes').click(); await flush();
    f.view.unmount();
    // Nouvel affichage (on venait d’une enquête ouverte) : sans remise à zéro, on retrouverait « Mes notes ».
    resetMobileEnquetesHome();
    f = await fixture({ role: 'joueur', layout: 'mobile', id: null });
    assert.equal(title(f), 'Enquêtes');
    f.view.unmount();
});

test('menu ⋯ : décalé pour rester entier à l’écran quand il sortirait par la gauche', () => {
    const d = createDocument(); d.documentElement = { clientWidth: 360 };
    const m = createActionMenu({ documentRef: d, label: 'Plus d’actions', items: [{ label: 'Chercher', action() {} }] });
    const menu = m.element.children[1];
    menu.getBoundingClientRect = () => ({ left: -90, right: 140 });
    m.open(); assert.equal(menu.style.transform, 'translateX(98px)');
    m.close(false);
    menu.getBoundingClientRect = () => ({ left: 100, right: 330 });
    m.open(); assert.equal(menu.style.transform, '', 'pas de décalage s’il tient');
});

test('l’appli mobile branche l’onglet Enquêtes sur le retour à l’accueil', () => {
    const app = readFileSync('js/mobile/app.js', 'utf8');
    assert.match(app, /bottomNav\?\.addEventListener\('click', onBottomNavClick\)/);
    assert.match(app, /resetMobileEnquetesHome\(\)/);
    assert.match(app, /currentView\?\.goHome\?\.\(\)/);
});
