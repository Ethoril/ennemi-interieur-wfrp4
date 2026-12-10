# T-05c — `pnjs.html` : recherche de cible dans le formulaire de relation & liaison rapide sur le graphe

> Lire d’abord [`../00-CONVENTIONS.md`](../00-CONVENTIONS.md) et [`README.md`](README.md). Ce court brief facilite la saisie des relations sur `pnjs.html` : filtre texte au-dessus du sélecteur de PNJ cible et mode Admin « ⇢ Relier » en 2 clics directement sur le graphe.

| | |
|---|---|
| Objectif | Accélérer la création de relations PNJ via un filtre de cible et un mode liaison directe en 2 clics sur le graphe (Admin uniquement) |
| Fichiers | `pnjs.html`, `js/pnjs.js`, `js/pnj-graph-analysis.js` *(si helper pur de filtrage de cibles)*, `css/components.css`, `css/theme-parchment.css`, `tools/pnj-graph-analysis.test.mjs` |
| Serveur / Règles | Non |
| Dépend de | [`T-05b`](T-05b-pnjs-filtres-reseau-chemin.md) |

---

## À faire

### 1. Recherche instantanée dans `#rel-add-form` (`js/pnjs.js`)
- Ajouter un `<input type="search" id="rel-target-search" placeholder="Filtrer un PNJ…" aria-label="Filtrer un PNJ cible">` juste au-dessus de `<select id="rel-target">` dans `openPanel`.
- À la saisie, filtrer les options avec `stripAccents()` (helper pur testable dans `js/pnj-graph-analysis.js`) sans perdre l’option déjà sélectionnée.

### 2. Mode « ⇢ Relier sur le graphe » (Admin uniquement)
- Ajouter un bouton toggle `<button type="button" id="quick-link-btn" class="btn-auth" hidden aria-pressed="false">⇢ Relier</button>` dans `.pnj-admin-actions` (`pnjs.html`) — utiliser l’attribut natif `hidden` plutôt que `style="display:none"`.
- Afficher ce bouton uniquement quand `state.isAdmin` est vrai (et le masquer + quitter le mode dès que l’utilisateur se déconnecte).
- En mode actif :
  - 1er clic (ou `Entrée`) sur un nœud source A → mémorise A, annonce `role="status"` *« Source : <Nom A>. Cliquez sur le PNJ cible (Échap pour annuler). »*, applique la classe visuelle `.pnj-node--quick-link-source` sur A ;
  - 2e clic sur un nœud cible B ≠ A → quitte le mode, ouvre le panneau de A avec `openPanel(A, { addRelation: true })`, pré-sélectionne B dans `#rel-target` et place le focus sur `#rel-type` ;
  - `Échap` ou clic dans le vide annule proprement le mode.

---

## Pièges à éviter

- **Ne jamais laisser le mode `⇢ Relier` actif après déconnexion** : nettoyer dans `handleAuth(null, false)` et `resetPnjView()`.
- **Conserver la délégation d’événements sur `#pnj-detail-content`** et protéger le formulaire ouvert contre les réécritures temps réel (`_panelRewrite` / `focusKey`).

---

## Tests

Dans `tools/pnj-graph-analysis.test.mjs` :
- Filtrage sans accent des cibles de `#rel-target` (avec conservation de l’option sélectionnée et exclusion du PNJ courant).

---

## Recette

- [ ] `npm run check`, `npm run lint` verts.
- [ ] **En local (`node tools/dev-server.mjs`)** : `#quick-link-btn` est masqué en visiteur anonyme ; aucune erreur console.
- [ ] **Vérification contrôlée en production (à faire maintenant, déjà livré en `v2.45.0` : voir [`README.md`](README.md) § 1, « Vérifications en production à faire tout de suite »)** : côté Admin, tester `#rel-target-search` dans le formulaire et le flux `⇢ Relier` en 2 clics (clavier `Tab`/`Entrée`/`Échap` inclus) dans les deux thèmes et à 375 px.

---

## Commit

```text
feat(pnjs): ajouter la recherche de cible et la liaison rapide sur le graphe
```
