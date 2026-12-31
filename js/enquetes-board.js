import { buildBoardModel, computeAutoLayout, computeEdgeGeometry, computeFitTransform, sanitizeBoardPositions, resolveBoardDisposition, createBoardFrame, resizeBoardFrame, cardsInsideFrame, FRAME_DEFAULT_SIZE, FRAME_MAX_COUNT } from './enquetes-board-model.js';
import { fold, recordTitle, BOARD_FRAME_COLORS } from './data/enquetes-domain.js';
import * as d3 from './vendor/enquetes-d3.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const DEFAULT_PORTRAIT = new URL('../img/pnj-default-medaillon.webp', import.meta.url).href;
const SCALE_EXTENT = [0.2, 2.5];
const CLICK_DISTANCE = 5;
const EDGE_STYLES = ['supports', 'opposes', 'completes', 'references', 'link', 'private'];
const TYPE_LABELS = { documents: 'Document', pnjs: 'Personne', notes: 'Note privée', enquetes: 'Enquête' };
const STATE_STYLES = { 'En pause': 'paused', Résolue: 'solved' };
const STEPS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
// Le data-frame-id ne vit que sur le <g> du cadre : les comportements de drag posés sur le
// bandeau et la poignée le retrouvent via le plus proche ancêtre porteur de l’attribut.
const frameIdOf = el => {
    for (let n = el; n; n = n.parentNode) {
        const value = n.getAttribute?.('data-frame-id');
        if (value) return value;
    }
    return null;
};
let boardSequence = 0;

const attributes = (el, values) => {
    for (const [key, value] of Object.entries(values)) el.setAttribute(key, value);
    return el;
};
const translate = ({ x, y }) => `translate(${x},${y})`;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const shortText = (value, length) => value.length > length ? value.slice(0, length - 1).trimEnd() + '…' : value;
const titleOf = node => node.nom || recordTitle(node);
const audienceOf = node => node.zone === 'mj' ? 'Secret MJ' : node.zone?.startsWith('user:') ? 'Personnel' : '';

function wrapSvgText(text, columns, maxLines) {
    let remaining = text.trim().replace(/\s+/gu, ' ');
    const lines = [];
    while (remaining && lines.length < maxLines) {
        if (lines.length === maxLines - 1 || remaining.length <= columns) {
            lines.push(shortText(remaining, columns));
            break;
        }
        const space = remaining.lastIndexOf(' ', columns);
        const end = space > 0 ? space : columns;
        lines.push(remaining.slice(0, end));
        remaining = remaining.slice(end).trimStart();
    }
    return lines;
}

// Libellés affichés dans le choix de couleur d'un cadre (les valeurs restent celles du serveur).
const FRAME_COLOR_LABELS = Object.freeze({ gold: 'Or', blood: 'Sang', allie: 'Allié', neutre: 'Neutre', mentor: 'Mentor', rival: 'Rival' });

function boardFullscreen(element, button, documentRef, resize, onError) {
    const isolated = new Map();
    let overflow, isIsolated = false, fallback = false, entering = false, generation = 0, priorFocus = null;
    const active = () => fallback || documentRef.fullscreenElement === element;
    function sync() {
        const fullscreen = active();
        element.className = 'enq-board' + (fullscreen ? ' enq-board--fullscreen' : '');
        button.textContent = fullscreen ? 'Quitter le plein écran' : '⛶ Plein écran';
        button.setAttribute('aria-pressed', String(fullscreen));
        if (fallback && !isIsolated) {
            isIsolated = true;
            overflow = documentRef.body?.style.overflow;
            if (documentRef.body) documentRef.body.style.overflow = 'hidden';
            for (let branch = element; branch.parentNode && branch !== documentRef.body; branch = branch.parentNode) {
                for (const sibling of branch.parentNode.children) {
                    if (sibling === branch || ['script', 'style'].includes(sibling.tagName?.toLowerCase())) continue;
                    isolated.set(sibling, sibling.inert);
                    sibling.inert = true;
                }
            }
        } else if (!fallback && isIsolated) {
            isIsolated = false;
            if (documentRef.body) documentRef.body.style.overflow = overflow;
            for (const [sibling, inert] of isolated) sibling.inert = inert;
            isolated.clear();
        }
        resize();
        if (!fullscreen && !entering && priorFocus) {
            if (element.contains(priorFocus) || documentRef.contains?.(priorFocus)) priorFocus.focus();
            priorFocus = null;
        }
    }
    async function exit() {
        generation++;
        entering = false;
        fallback = false;
        if (documentRef.fullscreenElement === element) await documentRef.exitFullscreen?.();
        sync();
    }
    async function toggle() {
        if (active() || entering) return exit();
        const request = ++generation;
        priorFocus = documentRef.activeElement;
        entering = true;
        try {
            await element.requestFullscreen?.();
        } catch { /* Le repli CSS couvre notamment le refus du plein écran dans un dialogue. */ }
        if (request !== generation) {
            if (documentRef.fullscreenElement === element) await documentRef.exitFullscreen?.();
            return;
        }
        entering = false;
        fallback = documentRef.fullscreenElement !== element;
        sync();
        button.focus();
    }
    const onToggle = () => toggle().catch(onError);
    button.addEventListener('click', onToggle);
    button.setAttribute('aria-pressed', 'false');
    documentRef.addEventListener('fullscreenchange', sync);
    return {
        active,
        exit: () => exit().catch(onError),
        destroy() {
            button.removeEventListener('click', onToggle);
            documentRef.removeEventListener('fullscreenchange', sync);
            priorFocus = null;
            return exit().catch(onError);
        },
    };
}

export function createEnqueteBoard({
    container, documentRef: d = container.ownerDocument, enquete, records = [], pnjs = [], linksIndex,
    client, readFiles, resolvePortrait = () => null, portraitCache, initialsOf = () => '?',
    layout = 'desktop', d3Api, onOpenObject = () => {}, onStatus = () => {}, onError = () => {},
    dispositionOptions: initialDispositionOptions = null, disposition: initialDisposition = null,
    onSelectDisposition = null, onAddToBoard = null, onLinkCards = null,
}) {
    const id = 'enq-board-' + ++boardSequence;
    const win = d.defaultView;
    const api = d3Api ?? (win ? d3 : null);
    const dom = (tag, className = '', text = '') => Object.assign(d.createElement(tag), { className, textContent: text });
    const svgEl = (tag, attrs = {}) => attributes(d.createElementNS(SVG_NS, tag), attrs);
    const text = (value, attrs) => Object.assign(svgEl('text', attrs), { textContent: value });
    const wrapped = (value, x, y, columns, lines, attrs = {}) => {
        const label = svgEl('text', { x, y, ...attrs });
        for (const [i, line] of wrapSvgText(value, columns, lines).entries()) {
            const span = svgEl('tspan', { x, dy: i ? 15 : 0 });
            span.textContent = line;
            label.append(span);
        }
        return label;
    };
    const button = (label, action) => {
        const el = dom('button', 'enq-button enq-button--quiet', label);
        el.type = 'button';
        if (action) el.addEventListener('click', action);
        return el;
    };
    const board = dom('section', 'enq-board');
    const tools = dom('div', 'enq-board-tools');
    const filters = dom('div', 'enq-board-controls'), selector = dom('div', 'enq-board-controls'),
        views = dom('div', 'enq-board-controls'), actions = dom('div', 'enq-board-controls');
    filters.setAttribute('role', 'group');
    filters.setAttribute('aria-label', 'Calques du tableau');
    selector.setAttribute('role', 'group');
    selector.setAttribute('aria-label', 'Disposition du tableau');
    views.setAttribute('role', 'group');
    views.setAttribute('aria-label', 'Vue du tableau');
    actions.setAttribute('role', 'group');
    actions.setAttribute('aria-label', 'Actions rapides du tableau');
    tools.append(filters, selector, views, actions);
    const banner = dom('p', 'enq-board-banner', 'Vos notes personnelles restent visibles uniquement pour vous et ne sont pas enregistrées sur le tableau du groupe.');
    // R-6 : sur la vue commune, dire que tout le monde voit le même tableau ; sur mobile, l'aide du geste.
    const groupBanner = dom('p', 'enq-board-group-banner', 'Tableau du groupe : tout le monde voit le même');
    const help = dom('p', 'enq-board-help', 'Touche une carte pour l’ouvrir. Appui long pour la déplacer.');
    help.hidden = layout !== 'mobile';
    const statusRow = dom('div', 'enq-board-status');
    const dirtyIndicator = dom('p', 'enq-board-dirty', 'Modifications non enregistrées');
    dirtyIndicator.setAttribute('role', 'status');
    dirtyIndicator.hidden = true;
    const linkStatus = dom('p', 'enq-board-link-status');
    linkStatus.setAttribute('role', 'status');
    linkStatus.hidden = true;
    statusRow.append(dirtyIndicator, linkStatus);
    const svg = svgEl('svg', { class: 'enq-board-canvas', role: 'group', 'aria-label': 'Tableau des liens' });
    const defs = svgEl('defs');
    const pattern = svgEl('pattern', { id: id + '-grid', width: 24, height: 24, patternUnits: 'userSpaceOnUse' });
    pattern.append(svgEl('rect', { width: 24, height: 24, class: 'enq-board-background' }),
        svgEl('path', { d: 'M24 0H0V24', class: 'enq-board-grid' }));
    defs.append(pattern);
    for (const semantic of EDGE_STYLES) {
        const marker = svgEl('marker', {
            id: id + '-arrow-' + semantic, viewBox: '0 0 10 10', refX: 9, refY: 5,
            markerWidth: 6, markerHeight: 6, orient: 'auto', class: 'enq-board-edge--' + semantic,
        });
        marker.append(svgEl('path', { d: 'M0 0L10 5 0 10Z', class: 'enq-board-arrow' }));
        defs.append(marker);
    }
    const background = svgEl('rect', { width: '100%', height: '100%', fill: `url(#${id}-grid)` });
    const world = svgEl('g', { class: 'enq-board-world' });
    const frameLayer = svgEl('g', { class: 'enq-board-frames' });
    const edgeLayer = svgEl('g'), nodeLayer = svgEl('g');
    world.append(frameLayer, edgeLayer, nodeLayer);
    svg.append(defs, background, world);
    const preview = dom('div', 'enq-board-preview'), summary = dom('div', 'enq-board-summary');
    const previewTitle = dom('strong'), previewText = dom('span');
    summary.setAttribute('aria-live', 'polite');
    summary.append(previewTitle, previewText);
    const open = button('Ouvrir la fiche', () => { if (selectedNode) onOpenObject(selectedNode); });
    preview.append(summary, open);
    board.append(tools, groupBanner, banner, help, statusRow, svg, preview);
    container.replaceChildren(board);

    const nodeViews = new Map(), edgeViews = new Map(), incidentEdges = new Map(), frameViews = new Map();
    const visible = { documents: true, pnjs: true, notes: true, relations: true };
    const waitingImages = new Map(), drags = new Map(), frameDrags = new Map(), pendingPlacements = new Map();
    let sequence = 0, selectedNode = null, selectedEdge = null, disposed = false, saving = false;
    let mouseGesture = false;
    let model, modelNodes = new Map(), positions = {};
    let size = { width: 0, height: 0 }, view = { x: 0, y: 0, k: 1 };
    let dispositionOptionsList = initialDispositionOptions, activeKey = initialDisposition || null, adopted = null, requestedKey = null;
    let frames = [], framesDirty = false, dirty = false, linkMode = false, linkSource = null;
    // Cartes déplacées localement et cadres supprimés localement : seuls eux sont réappliqués
    // sur la version reçue en cas de conflit (« Garder mes déplacements »).
    const touchedIds = new Set(), deletedFrameIds = new Set(), touchedFrameIds = new Set();
    const session = () => client?.getState?.()?.session;
    const cloneFrames = list => (Array.isArray(list) ? list : []).map(frame => ({ ...frame }));
    const optionsNow = () => (dispositionOptionsList?.length ? dispositionOptionsList
        : resolveBoardDisposition({ enquete, session: session(), records }).options);
    const activeOption = () => {
        const options = optionsNow();
        const found = options.find(option => option.key === activeKey);
        if (found) return found;
        return resolveBoardDisposition({ enquete, session: session(), records, preferredKey: activeKey }).active || options[0] || null;
    };
    const activeZone = () => activeOption()?.zone || null;
    // La disposition effectivement lue : la révision reçue (adoptée) prime tant qu'elle n'est pas dépassée.
    function dispositionRecord() {
        const found = records.find(r => r?.type === 'dispositions' && r.enquete === enquete.id && r.zone === activeZone()) || null;
        if (adopted && (!found || (adopted.revision || 0) >= (found.revision || 0))) return adopted;
        return found;
    }
    const viewCenterWorld = () => ({ x: (size.width / 2 - view.x) / view.k, y: (size.height / 2 - view.y) / view.k });
    const updateDirty = () => { dirtyIndicator.hidden = !dirty; };
    const updateBanner = () => {
        groupBanner.hidden = activeZone() !== 'commun';
        banner.hidden = !(activeZone() === 'commun' && (model?.nodes || []).some(n => n.type === 'notes' && isNodeVisible(n)));
    };

    const observer = win?.IntersectionObserver && new win.IntersectionObserver(entries => {
        for (const entry of entries) if (entry.isIntersecting) waitingImages.get(entry.target)?.();
    });

    function resize() {
        const width = svg.clientWidth || (layout === 'mobile' ? 360 : 900);
        const height = svg.clientHeight || (layout === 'mobile' ? 480 : 560);
        if (width === size.width && height === size.height) return;
        size = { width, height };
        svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    }
    function translateWorld(transform) {
        view = transform;
        world.setAttribute('transform', `${translate(view)} scale(${view.k})`);
    }
    const svgSelection = api?.select(svg);
    const zoom = api?.zoom().scaleExtent(SCALE_EXTENT).extent(() => [[0, 0], [size.width, size.height]])
        .on('start.board', event => { if (event.sourceEvent?.type === 'mousedown') mouseGesture = true; })
        .on('zoom.board', event => translateWorld(event.transform))
        .on('end.board', event => { if (event.sourceEvent?.type === 'mouseup') mouseGesture = false; });
    if (zoom) {
        svgSelection.call(zoom).on('dblclick.zoom', null);
        // d3 pose ses marques tactiles par CSSOM. La feuille dédiée les porte pour ce tableau.
        svg.removeAttribute('style');
    }
    function setView(transform) {
        if (zoom) svgSelection.call(zoom.transform, api.zoomIdentity.translate(transform.x, transform.y).scale(transform.k));
        else translateWorld(transform);
    }
    function scaleBy(factor) {
        const k = clamp(view.k * factor, ...SCALE_EXTENT), ratio = k / view.k;
        const x = size.width / 2, y = size.height / 2;
        setView({ x: x + (view.x - x) * ratio, y: y + (view.y - y) * ratio, k });
    }
    const isNodeVisible = n => visible[n.type] !== false;
    const isEdgeVisible = e => (e.kind !== 'relation' || visible.relations)
        && isNodeVisible(modelNodes.get(e.source)) && isNodeVisible(modelNodes.get(e.target));
    const fit = () => setView(computeFitTransform(model.nodes.filter(isNodeVisible).map(n => ({ ...n, ...positions[n.id] })), frames, {
        ...size, padding: layout === 'mobile' ? 22 : 48,
    }));

    // ------------------------------------------------------- sélecteur de disposition (T-03)
    const selectorButtons = new Map();
    function buildSelector() {
        const options = optionsNow();
        for (const [key, chip] of selectorButtons) {
            if (!options.some(o => o.key === key)) {
                chip.remove();
                selectorButtons.delete(key);
            }
        }
        for (const option of options) {
            let chip = selectorButtons.get(option.key);
            if (!chip) {
                chip = button(option.label, () => selectDisposition(option.key));
                selectorButtons.set(option.key, chip);
            }
            chip.textContent = option.label;
            chip.setAttribute('aria-pressed', String(option.key === activeOption()?.key));
            selector.append(chip);
        }
    }
    function selectDisposition(key) {
        const option = optionsNow().find(o => o.key === key);
        if (option && option.key !== activeOption()?.key) {
            // Changer de vue repart de la disposition enregistrée : on prévient avant de perdre le travail.
            if (dirty && !globalThis.confirm?.('Tu as des modifications non enregistrées sur ce tableau. Changer de vue les abandonne. Continuer ?')) {
                buildSelector();
                return;
            }
            setDisposition(key);
        }
        if (option) onSelectDisposition?.(option.key);
        buildSelector();
        updateBanner();
    }
    function setDisposition(key) {
        activeKey = key;
        adopted = null;
        positions = {};
        pendingPlacements.clear();
        touchedIds.clear();
        deletedFrameIds.clear();
        touchedFrameIds.clear();
        const record = records.find(r => r?.type === 'dispositions' && r.enquete === enquete.id && r.zone === activeZone()) || null;
        frames = cloneFrames(record?.frames || []);
        framesDirty = false;
        dirty = false;
        applySeed();
        updateFrames();
        drawPositions();
        buildSelector();
        updateBanner();
        updateDirty();
    }

    function changeSelection(nodeId = null, edgeId = null) {
        nodeViews.get(selectedNode)?.group.setAttribute('aria-pressed', 'false');
        edgeViews.get(selectedEdge)?.group.setAttribute('aria-pressed', 'false');
        selectedNode = nodeId;
        selectedEdge = edgeId;
        const node = modelNodes.get(nodeId), edge = edgeViews.get(edgeId)?.edge;
        preview.hidden = !(node || edge);
        open.hidden = !node;
        previewTitle.textContent = node ? titleOf(node) : edge?.label || (edge ? 'Lien' : '');
        previewText.textContent = node ? node.excerpt || node.role || node.etat || node.categorie || ''
            : edge ? titleOf(modelNodes.get(edge.source)) + ' → ' + titleOf(modelNodes.get(edge.target)) : '';
        nodeViews.get(nodeId)?.group.setAttribute('aria-pressed', 'true');
        edgeViews.get(edgeId)?.group.setAttribute('aria-pressed', 'true');
    }
    function showLayers() {
        for (const [key, { group, node }] of nodeViews) {
            const shown = isNodeVisible(node);
            group.setAttribute('display', shown ? 'inline' : 'none');
            if (shown) scheduleThumbnail(nodeViews.get(key));
        }
        for (const { group, edge } of edgeViews.values()) group.setAttribute('display', isEdgeVisible(edge) ? 'inline' : 'none');
        if (!isNodeVisible(modelNodes.get(selectedNode) || {}) || (selectedEdge && !isEdgeVisible(edgeViews.get(selectedEdge).edge))) changeSelection();
    }
    for (const [type, label] of [['documents', 'Documents'], ['pnjs', 'Personnes'], ['notes', 'Mes notes'], ['relations', 'Relations']]) {
        const chip = button(label, () => {
            visible[type] = !visible[type];
            chip.setAttribute('aria-pressed', String(visible[type]));
            showLayers();
        });
        chip.setAttribute('aria-pressed', 'true');
        filters.append(chip);
    }
    const plus = button('＋', () => scaleBy(1.25)), minus = button('−', () => scaleBy(1 / 1.25));
    plus.setAttribute('aria-label', 'Agrandir le tableau');
    minus.setAttribute('aria-label', 'Réduire le tableau');
    const fullButton = button('⛶ Plein écran');
    const fullscreen = boardFullscreen(board, fullButton, d, resize, onError);
    const saveButton = button('Enregistrer la disposition', async () => {
        if (saving || disposed) return;
        saving = true;
        saveButton.disabled = true;
        try {
            await saveNow();
            if (!disposed) onStatus('Disposition enregistrée.');
        } catch (error) {
            if (disposed) return;
            if (isConflict(error)) showConflict(error);
            else onError(error);
        } finally {
            saving = false;
            saveButton.disabled = false;
        }
    });
    views.append(plus, minus, button('Recentrer', fit), button('Réorganiser auto', () => {
        positions = computeAutoLayout(model.nodes, model.edges, size).positions;
        for (const n of model.nodes) touchedIds.add(n.id);
        drawPositions();
        fit();
        dirty = true;
        updateDirty();
    }), fullButton, saveButton);

    // ------------------------------------------------------- actions rapides (T-03 §3/§4)
    const postItButton = button('＋ Ajouter au tableau', () => onAddToBoard?.({ position: viewCenterWorld() }));
    postItButton.className = 'enq-button enq-button--primary';
    const linkButton = button('Relier deux cartes', () => setLinkMode(!linkMode));
    linkButton.setAttribute('aria-pressed', 'false');
    actions.append(postItButton, linkButton);
    if (layout !== 'mobile') actions.append(button('＋ Cadre', () => openFrameDialog(null)));
    function setLinkMode(on) {
        linkMode = on;
        linkButton.setAttribute('aria-pressed', String(on));
        if (!on) {
            linkSource = null;
            linkStatus.hidden = true;
            linkStatus.textContent = '';
        }
    }
    function handleLinkClick(nodeId) {
        if (!linkSource) {
            linkSource = nodeId;
            const node = modelNodes.get(nodeId);
            linkStatus.textContent = 'Sélectionnez la seconde carte à relier à ' + (node ? titleOf(node) : nodeId) + ' (Échap pour annuler)';
            linkStatus.hidden = false;
            return;
        }
        if (nodeId === linkSource) return;
        const a = modelNodes.get(linkSource), b = modelNodes.get(nodeId);
        setLinkMode(false);
        if (a && b) onLinkCards?.(a, b);
    }

    // ------------------------------------------------------- sauvegarde et conflits (T-03 §1.3)
    // Fusionne les cadres reçus et les cadres locaux : un cadre supprimé localement ne revient pas.
    // Seuls les cadres créés, modifiés ou déplacés localement priment sur la version reçue.
    const mergeFrames = (base, local, deleted = new Set(), touched = new Set()) => {
        const byId = new Map((base || []).filter(f => !deleted.has(f.id)).map(f => [f.id, f]));
        for (const f of local || []) if (touched.has(f.id) || !byId.has(f.id)) byId.set(f.id, f);
        return [...byId.values()];
    };
    const isConflict = error => Boolean(error?.code?.includes('aborted') || error?.code?.includes('already-exists'));
    async function saveNow(mergeFrom = null) {
        const zone = activeZone();
        const record = mergeFrom || dispositionRecord();
        // En réapplication après conflit, seules les positions déplacées localement priment.
        let savedPositions = positions;
        if (mergeFrom) {
            savedPositions = { ...(mergeFrom.positions || {}) };
            for (const key of touchedIds) if (positions[key]) savedPositions[key] = positions[key];
        }
        const savedFrames = mergeFrom ? mergeFrames(mergeFrom.frames || [], frames, deletedFrameIds, touchedFrameIds) : frames;
        if (savedFrames.length > FRAME_MAX_COUNT) {
            // Borne serveur : la fusion n'est pas envoyée, les modifications locales restent à enregistrer.
            throw new Error('Avec les cadres de l’autre version, le tableau en compterait ' + savedFrames.length
                + ', au-delà du maximum de ' + FRAME_MAX_COUNT + ' : supprime des cadres, puis enregistre de nouveau.');
        }
        const body = {
            enquete: enquete.id,
            positions: sanitizeBoardPositions(savedPositions, [enquete, ...records], pnjs, {
                targetZone: zone === 'commun' || zone === 'mj' ? zone : null, frames: savedFrames,
            }),
        };
        if (savedFrames.length) body.frames = cloneFrames(savedFrames);
        await client.save({ type: 'dispositions', id: record?.id, zone, baseRevision: record?.revision || 0, body });
        adopted = null;
        dirty = false;
        framesDirty = false;
        touchedIds.clear();
        deletedFrameIds.clear();
        touchedFrameIds.clear();
        updateDirty();
    }
    function receivedRecord(error) {
        return error?.current
            || records.find(r => r?.type === 'dispositions' && r.enquete === enquete.id && r.zone === activeZone()) || null;
    }
    function adoptReceived(error) {
        const received = receivedRecord(error);
        if (!received) return;
        adopted = received;
        positions = {};
        touchedIds.clear();
        deletedFrameIds.clear();
        touchedFrameIds.clear();
        frames = cloneFrames(received.frames || []);
        framesDirty = false;
        dirty = false;
        applySeed();
        updateFrames();
        updateBanner();
        updateDirty();
        drawPositions();
    }
    function showConflict(error) {
        const dialog = dom('dialog', 'enq-board-conflict');
        dialog.setAttribute('aria-label', 'Conflit sur le tableau');
        const message = dom('p', '', "Quelqu'un a déplacé le tableau en même temps que toi.");
        const reload = button('Voir sa version', () => {
            dialog.close();
            dialog.remove();
            adoptReceived(error);
        });
        const reapply = button('Garder mes déplacements', () => {
            dialog.close();
            dialog.remove();
            saveNow(receivedRecord(error)).catch(inner => {
                if (disposed) return;
                // Un nouveau conflit pendant la réapplication rouvre le même choix sur la version reçue.
                if (isConflict(inner)) showConflict(inner);
                else onError(inner);
            });
        });
        dialog.append(message, reload, reapply);
        dialog.addEventListener('close', () => dialog.remove(), { once: true });
        board.append(dialog);
        dialog.showModal();
    }

    function drawEdge({ id: edgeId, path, mid }) {
        const edgeView = edgeViews.get(edgeId);
        edgeView.path.setAttribute('d', path);
        edgeView.hit.setAttribute('d', path);
        edgeView.label.setAttribute('transform', translate(mid));
    }
    function drawPositions() {
        for (const [key, entry] of nodeViews) entry.group.setAttribute('transform', translate(positions[key]));
        computeEdgeGeometry(model.nodes, model.edges, positions).forEach(drawEdge);
    }
    function moveNode(nodeId, point) {
        if (!nodeViews.has(nodeId) || disposed) return;
        positions[nodeId] = { x: clamp(point.x, -100000, 100000), y: clamp(point.y, -100000, 100000) };
        touchedIds.add(nodeId);
        nodeViews.get(nodeId).group.setAttribute('transform', translate(positions[nodeId]));
        const edges = incidentEdges.get(nodeId) || [];
        const neighbors = new Set(edges.flatMap(e => [e.source, e.target]));
        computeEdgeGeometry([...neighbors].map(key => modelNodes.get(key)), edges, positions).forEach(drawEdge);
        dirty = true;
        updateDirty();
    }
    const drag = api?.drag().container(() => world).clickDistance(CLICK_DISTANCE - 1e-6)
        .subject(function() { return positions[this.getAttribute('data-node-id')]; })
        .on('start.board', function(event) {
            event.sourceEvent?.stopPropagation();
            if (event.identifier === 'mouse') mouseGesture = true;
            drags.set(event.identifier, { x: event.x, y: event.y, moved: false });
        })
        .on('drag.board', function(event) {
            const start = drags.get(event.identifier);
            if (!start) return;
            start.moved ||= Math.hypot(event.x - start.x, event.y - start.y) * view.k >= CLICK_DISTANCE;
            if (start.moved) moveNode(this.getAttribute('data-node-id'), event);
        })
        .on('end.board', function(event) {
            const start = drags.get(event.identifier), nodeId = this.getAttribute('data-node-id');
            drags.delete(event.identifier);
            if (event.identifier === 'mouse') mouseGesture = false;
            if (disposed || !modelNodes.has(nodeId) || event.sourceEvent?.type === 'touchcancel' || start?.moved) return;
            if (start && Math.hypot(event.x - start.x, event.y - start.y) * view.k < CLICK_DISTANCE) {
                if (linkMode) handleLinkClick(nodeId);
                else changeSelection(nodeId);
            }
        });

    function newNode(node) {
        const group = svgEl('g', { 'data-node-id': node.id, role: 'button', tabindex: 0, 'aria-pressed': 'false' });
        const entry = { group, content: svgEl('g'), clipId: id + '-portrait-' + ++sequence };
        group.append(entry.content);
        group.addEventListener('click', () => {
            if (linkMode) handleLinkClick(node.id);
            else changeSelection(node.id);
        });
        group.addEventListener('dblclick', () => onOpenObject(node.id));
        group.addEventListener('keydown', event => {
            const direction = STEPS[event.key];
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                if (event.key === 'Enter') onOpenObject(node.id);
                else changeSelection(node.id);
            } else if (Array.isArray(direction)) {
                event.preventDefault();
                const step = event.shiftKey ? 48 : 16, { x, y } = positions[node.id];
                changeSelection(node.id);
                moveNode(node.id, { x: x + step * direction[0], y: y + step * direction[1] });
            }
        });
        if (drag) {
            api.select(group).call(drag);
            group.removeAttribute('style');
        }
        nodeLayer.append(group);
        return entry;
    }
    const rectangle = (x, y, width, height, className, rx = 4) => svgEl('rect', { x, y, width, height, rx, class: className });
    const circle = (r, className, cx = 0, cy = 0) => svgEl('circle', { r, cx, cy, class: className });
    function drawPnj(entry, node) {
        const radius = node.radius, inner = radius - 2;
        if (!entry.portrait) {
            const clip = svgEl('clipPath', { id: entry.clipId });
            clip.append(svgEl('circle', { r: inner }));
            entry.initials = text('', { class: 'enq-board-initials', 'text-anchor': 'middle', y: 5 });
            entry.portrait = svgEl('image', {
                x: -inner, y: -inner, width: inner * 2, height: inner * 2,
                'clip-path': `url(#${entry.clipId})`, preserveAspectRatio: 'xMidYMid slice',
            });
            entry.portrait.addEventListener('error', () => entry.portrait.removeAttribute('href'));
            entry.caption = svgEl('g');
            entry.content.append(clip, circle(radius, 'enq-board-medallion'), entry.initials,
                entry.portrait, circle(radius, 'enq-board-ring'), entry.caption);
        }
        entry.initials.textContent = initialsOf(titleOf(node));
        entry.caption.replaceChildren(wrapped(titleOf(node), 0, 46, 19, 1, { 'text-anchor': 'middle' }));
        if (node.role) {
            const role = shortText(node.role, 21), w = role.length * 7 + 16;
            const badge = svgEl('g', { class: node.role === 'Suspect' ? 'enq-board-role enq-board-role--suspect' : 'enq-board-role' });
            badge.append(rectangle(-w / 2, -52, w, 18, 'enq-board-pill', 9), text(role, { y: -39, 'text-anchor': 'middle' }));
            entry.caption.append(badge);
        }
    }
    function drawCard(entry, node) {
        const { type, width, height } = node, { content } = entry;
        const x = -width / 2, y = -height / 2;
        const face = svgEl('g', { class: 'enq-board-face' });
        face.append(rectangle(x, y, width, height, 'enq-board-card'));
        const start = x + 12;
        if (type === 'documents') {
            const number = node.numero == null ? 'DOCUMENT' : 'DOCUMENT N° ' + node.numero;
            const heading = node.categorie ? number + ' · ' + node.categorie : number;
            face.append(rectangle(x + 1, y + 1, width - 2, 23, 'enq-board-strip'),
                text(shortText(heading, 28), { x: start, y: y + 16, class: 'enq-board-small' }),
                wrapped(titleOf(node), start, y + 40, 23, 2, { class: 'enq-board-title' }));
            if (node.firstFileId) {
                const asset = entry.thumbnail;
                entry.thumbnailImage = svgEl('image', { x: x + 76, y: y + 62, width: 116, height: 56,
                    preserveAspectRatio: 'xMaxYMid meet', ...(asset?.handle ? { href: asset.handle.url } : {}) });
                face.append(entry.thumbnailImage);
            }
            const badge = audienceOf(node);
            if (badge) {
                face.append(rectangle(start - 3, y + height - 23, 66, 17, 'enq-board-badge'),
                    text(badge, { x: start, y: y + height - 11, class: 'enq-board-small' }));
            }
        } else if (type === 'notes') {
            face.append(wrapped(titleOf(node), start, y + 26, 19, 2, { class: 'enq-board-title' }),
                wrapped(node.excerpt, start, y + 64, 24, 2));
        } else {
            face.append(circle(20, 'enq-board-seal enq-board-seal--' + (STATE_STYLES[node.etat] || 'open'), x + 32),
                text(initialsOf(titleOf(node)), { x: x + 32, y: 5, class: 'enq-board-seal-letter', 'text-anchor': 'middle' }),
                wrapped(titleOf(node), x + 61, -8, 17, 2, { class: 'enq-board-title' }),
                text(node.etat, { x: x + 61, y: 28, class: 'enq-board-small' }));
        }
        content.replaceChildren(face);
    }
    function updatePortrait(entry) {
        entry.detachPortrait?.();
        const { node, portrait } = entry;
        const show = (url, fallback) => {
            const href = url || (layout !== 'mobile' && fallback ? resolvePortrait(node) : null) || DEFAULT_PORTRAIT;
            if (portrait.getAttribute('href') !== href) portrait.setAttribute('href', href);
        };
        if (node.imagePath && portraitCache) {
            entry.detachPortrait = portraitCache.attach(node.imagePath, portrait, show);
            portraitCache.load(node);
        } else show(null, true);
    }
    function dropThumbnail(entry) {
        observer?.unobserve(entry.group);
        waitingImages.delete(entry.group);
        entry.thumbnail?.handle?.release();
        entry.thumbnail = null;
    }
    function scheduleThumbnail(entry) {
        const asset = entry.thumbnail;
        if (!asset || asset.started || waitingImages.has(entry.group)) return;
        const load = async () => {
            observer?.unobserve(entry.group);
            waitingImages.delete(entry.group);
            if (entry.thumbnail !== asset || disposed || !isNodeVisible(entry.node)) return;
            asset.started = true;
            try {
                const response = await readFiles(asset.doc);
                if (entry.thumbnail !== asset) return;
                const file = response.items.find(f => f.id === asset.doc.files[0]);
                if (!file?.contentType?.startsWith('image/')) return;
                const handle = await client.objectUrl(file, { thumbnail: true });
                if (entry.thumbnail !== asset) handle.release();
                else {
                    asset.handle = handle;
                    entry.thumbnailImage.setAttribute('href', handle.url);
                }
            } catch (error) {
                if (entry.thumbnail === asset) {
                    asset.started = false;
                    onError(error);
                }
            }
        };
        if (observer) {
            waitingImages.set(entry.group, load);
            observer.observe(entry.group);
        } else void load();
    }
    function removeNode(entry) {
        api?.select(entry.group).on('.drag', null);
        entry.detachPortrait?.();
        dropThumbnail(entry);
        entry.group.remove();
    }

    function updateNodes() {
        const docs = new Map(records.filter(r => r.type === 'documents').map(r => [r.id, r]));
        for (const [key, entry] of nodeViews) {
            if (modelNodes.get(key)?.type === entry.node.type) continue;
            removeNode(entry);
            nodeViews.delete(key);
        }
        for (const node of model.nodes) {
            const entry = nodeViews.get(node.id) || newNode(node);
            nodeViews.set(node.id, entry);
            const doc = docs.get(node.id), fileKey = node.firstFileId ? JSON.stringify(doc.files) : null;
            const redraw = JSON.stringify(entry.node) !== JSON.stringify(node) || entry.thumbnail?.key !== (fileKey ?? undefined);
            if (entry.thumbnail?.key !== (fileKey ?? undefined)) {
                dropThumbnail(entry);
                if (fileKey) entry.thumbnail = { key: fileKey, doc };
            }
            entry.node = node;
            if (redraw) {
                const status = typeStatus(node);
                const label = [TYPE_LABELS[node.type], titleOf(node), node.numero ? 'n° ' + node.numero : '',
                    node.categorie, node.role, node.statut, node.etat, audienceOf(node)].filter(Boolean).join(' · ');
                attributes(entry.group, { class: 'enq-board-node enq-board-node--' + node.type + status, 'aria-label': label });
                if (node.type === 'pnjs') drawPnj(entry, node);
                else drawCard(entry, node);
            }
            if (node.type === 'pnjs') updatePortrait(entry);
        }
    }
    function typeStatus(node) {
        if (node.type !== 'pnjs') return node.isRoot ? ' enq-board-node--root' : '';
        const status = fold(node.statut);
        return ' enq-board-pnj--' + (['allie', 'ennemi', 'neutre'].includes(status) ? status : 'inconnu');
    }

    function updateEdges() {
        const ids = new Set(model.edges.map(e => e.id));
        for (const [key, entry] of edgeViews) {
            if (ids.has(key)) continue;
            entry.group.remove();
            edgeViews.delete(key);
        }
        incidentEdges.clear();
        for (const edge of model.edges) {
            let entry = edgeViews.get(edge.id);
            if (!entry) {
                const group = svgEl('g', { tabindex: 0, role: 'button', 'aria-pressed': 'false' });
                const path = svgEl('path', { class: 'enq-board-thread' }), hit = svgEl('path', { class: 'enq-board-thread-hit' });
                const label = svgEl('g', { class: 'enq-board-edge-label' });
                group.append(path, hit, label);
                group.addEventListener('click', () => changeSelection(null, edge.id));
                group.addEventListener('keydown', event => {
                    if (!['Enter', ' '].includes(event.key)) return;
                    event.preventDefault();
                    changeSelection(null, edge.id);
                });
                edgeLayer.append(group);
                entry = { group, path, hit, label };
                edgeViews.set(edge.id, entry);
            }
            entry.edge = edge;
            const semantic = edge.semantic || (edge.private ? 'private' : 'link');
            attributes(entry.group, {
                class: 'enq-board-edge enq-board-edge--' + semantic,
                'aria-label': edge.label || 'Lien',
                'aria-description': titleOf(modelNodes.get(edge.source)) + ' → ' + titleOf(modelNodes.get(edge.target)),
            });
            if (edge.directed) entry.path.setAttribute('marker-end', `url(#${id}-arrow-${semantic})`);
            else entry.path.removeAttribute('marker-end');
            if (edge.dashed) entry.path.setAttribute('stroke-dasharray', '6 4');
            else entry.path.removeAttribute('stroke-dasharray');
            const label = shortText(edge.label || '', 26), width = 16 + label.length * 7;
            entry.label.replaceChildren(...(label ? [
                rectangle(-width / 2, -10, width, 20, 'enq-board-cartouche'),
                text(label, { y: 4, 'text-anchor': 'middle' }),
            ] : []));
            for (const key of new Set([edge.source, edge.target])) {
                if (!incidentEdges.has(key)) incidentEdges.set(key, []);
                incidentEdges.get(key).push(edge);
            }
        }
    }
    // ------------------------------------------------------- cadres nommés (T-03 §2)
    function newFrameView(frame) {
        const group = svgEl('g', { 'data-frame-id': frame.id, role: 'button', tabindex: 0, 'aria-pressed': 'false' });
        const box = svgEl('rect', { class: 'enq-board-frame-box', x: 0, y: 0, rx: 10 });
        const band = svgEl('g', { class: 'enq-board-frame-band' });
        const bandRect = svgEl('rect', { class: 'enq-board-frame-band-rect', x: 0, y: 0, height: 26, rx: 6 });
        const label = svgEl('text', { class: 'enq-board-frame-title', x: 12, y: 18 });
        band.append(bandRect, label);
        const entry = { group, box, band, bandRect, label, handle: null };
        if (layout !== 'mobile') {
            entry.handle = svgEl('rect', { class: 'enq-board-frame-resize', width: 18, height: 18, rx: 4 });
            group.append(box, band, entry.handle);
        } else group.append(box, band);
        group.addEventListener('click', () => { /* le clic simple ne sélectionne pas : voir clavier et double-clic */ });
        group.addEventListener('dblclick', () => { if (layout !== 'mobile') openFrameDialog(frame.id); });
        group.addEventListener('keydown', event => {
            const direction = STEPS[event.key];
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                if (layout !== 'mobile') openFrameDialog(frame.id);
            } else if (Array.isArray(direction) && layout !== 'mobile') {
                // En mobile les cadres sont en lecture seule : les flèches ne les déplacent pas.
                event.preventDefault();
                const step = event.shiftKey ? 48 : 16;
                moveFrame(frame.id, step * direction[0], step * direction[1], !event.altKey);
            }
        });
        if (api && layout !== 'mobile') {
            api.select(band).call(frameDrag);
            api.select(entry.handle).call(resizeDrag);
            band.removeAttribute('style');
            entry.handle.removeAttribute('style');
        }
        frameLayer.append(group);
        return entry;
    }
    function updateFrames() {
        const ids = new Set(frames.map(f => f.id));
        for (const [key, entry] of frameViews) {
            if (ids.has(key)) continue;
            api?.select(entry.group).on('.drag', null);
            entry.group.remove();
            frameViews.delete(key);
        }
        for (const frame of frames) {
            let entry = frameViews.get(frame.id);
            if (!entry) {
                entry = newFrameView(frame);
                frameViews.set(frame.id, entry);
            }
            entry.frame = frame;
            attributes(entry.group, {
                class: 'enq-board-frame enq-board-frame--' + (BOARD_FRAME_COLORS.includes(frame.color) ? frame.color : 'gold'),
                transform: translate(frame),
                'aria-label': 'Cadre : ' + frame.title,
            });
            entry.box.setAttribute('width', frame.width);
            entry.box.setAttribute('height', frame.height);
            entry.bandRect.setAttribute('width', Math.max(80, frame.title.length * 8 + 24));
            entry.label.textContent = frame.title;
            if (entry.handle) {
                entry.handle.setAttribute('x', frame.width - 14);
                entry.handle.setAttribute('y', frame.height - 14);
            }
        }
    }
    function moveFrame(frameId, dx, dy, withCards = true) {
        const frame = frames.find(f => f.id === frameId);
        if (!frame || disposed) return;
        // Cartes visibles dont le centre tombe dans le rectangle AVANT le déplacement : elles suivent le cadre.
        const inside = withCards
            ? cardsInsideFrame(frame, model.nodes.filter(isNodeVisible).map(n => ({ id: n.id, x: positions[n.id]?.x, y: positions[n.id]?.y })))
            : [];
        const x = clamp(frame.x + dx, -100000, 100000), y = clamp(frame.y + dy, -100000, 100000);
        const rx = x - frame.x, ry = y - frame.y;
        frame.x = x;
        frame.y = y;
        touchedFrameIds.add(frame.id);
        framesDirty = true;
        dirty = true;
        updateFrames();
        for (const node of inside) {
            if (positions[node.id]) moveNode(node.id, { x: positions[node.id].x + rx, y: positions[node.id].y + ry });
        }
        updateDirty();
    }
    const frameDrag = api && layout !== 'mobile' ? api.drag().container(() => world).clickDistance(CLICK_DISTANCE - 1e-6)
        .subject(function() {
            const frame = frames.find(f => f.id === frameIdOf(this));
            return frame ? { x: frame.x, y: frame.y } : null;
        })
        .on('start.board', function(event) {
            event.sourceEvent?.stopPropagation();
            frameDrags.set(event.identifier, { x: event.x, y: event.y, lastX: event.x, lastY: event.y, frameId: frameIdOf(this), moved: false });
        })
        .on('drag.board', function(event) {
            const start = frameDrags.get(event.identifier);
            if (!start) return;
            start.moved ||= Math.hypot(event.x - start.x, event.y - start.y) * view.k >= CLICK_DISTANCE;
            if (!start.moved) return;
            const dx = event.x - start.lastX, dy = event.y - start.lastY;
            start.lastX = event.x;
            start.lastY = event.y;
            moveFrame(start.frameId, dx, dy, !event.sourceEvent?.altKey);
        })
        .on('end.board', function(event) { frameDrags.delete(event.identifier); }) : null;
    const resizeDrag = api && layout !== 'mobile' ? api.drag().container(() => world).clickDistance(CLICK_DISTANCE - 1e-6)
        .subject(function() {
            const frame = frames.find(f => f.id === frameIdOf(this));
            return frame ? { x: frame.x + frame.width, y: frame.y + frame.height } : null;
        })
        .on('drag.board', function(event) {
            const frame = frames.find(f => f.id === frameIdOf(this));
            if (!frame) return;
            Object.assign(frame, resizeBoardFrame(frame, event.x - frame.x, event.y - frame.y));
            touchedFrameIds.add(frame.id);
            framesDirty = true;
            dirty = true;
            updateFrames();
            updateDirty();
        }) : null;
    function openFrameDialog(frameId = null) {
        const existing = frameId ? frames.find(f => f.id === frameId) : null;
        const dialog = dom('dialog', 'enq-board-frame-dialog');
        dialog.setAttribute('aria-label', existing ? 'Modifier le cadre' : 'Nouveau cadre');
        const titleLabel = dom('label', '', 'Titre du cadre');
        const input = dom('input');
        input.type = 'text';
        input.value = existing?.title || '';
        titleLabel.append(input);
        const colorLabel = dom('label', '', 'Couleur');
        const select = dom('select');
        for (const color of BOARD_FRAME_COLORS) {
            const option = dom('option', '', FRAME_COLOR_LABELS[color] || color);
            option.value = color;
            select.append(option);
        }
        select.value = existing?.color || BOARD_FRAME_COLORS[0];
        colorLabel.append(select);
        const limit = dom('p', 'enq-board-frame-limit');
        limit.setAttribute('role', 'status');
        limit.hidden = true;
        const row = dom('div', 'enq-board-frame-actions');
        const save = button('Enregistrer', () => {
            const title = input.value.trim() || null;
            const color = BOARD_FRAME_COLORS.includes(select.value) ? select.value : null;
            if (existing) { Object.assign(existing, createBoardFrame({ ...existing, title, color })); touchedFrameIds.add(existing.id); }
            else if (frames.length >= FRAME_MAX_COUNT) {
                // Borne serveur (30 cadres) : refus avec un message en mots simples, rien n'est créé.
                limit.textContent = 'Ce tableau compte déjà ' + FRAME_MAX_COUNT + ' cadres, le maximum autorisé : supprime-en un avant d’en ajouter un autre.';
                limit.hidden = false;
                return;
            } else {
                const center = viewCenterWorld();
                frames.push(createBoardFrame({
                    id: client?.newId?.() || (id + '-frame-' + ++sequence),
                    x: center.x - FRAME_DEFAULT_SIZE.width / 2, y: center.y - FRAME_DEFAULT_SIZE.height / 2,
                    title, color,
                }));
            }
            framesDirty = true;
            dirty = true;
            updateFrames();
            updateDirty();
            dialog.close();
        });
        const cancel = button('Annuler', () => dialog.close());
        row.append(save, cancel);
        if (existing) row.append(button('Supprimer', () => {
            frames = frames.filter(f => f.id !== existing.id);
            deletedFrameIds.add(existing.id);
            framesDirty = true;
            dirty = true;
            updateFrames();
            updateDirty();
            dialog.close();
        }));
        dialog.append(titleLabel, colorLabel, limit, row);
        dialog.addEventListener('close', () => dialog.remove(), { once: true });
        board.append(dialog);
        dialog.showModal();
        input.focus();
    }

    // ------------------------------------------------------- graine de positions
    function applySeed() {
        const seeded = dispositionRecord()?.positions || {};
        const existingPositions = Object.fromEntries(model.nodes.flatMap(({ id: key }) => {
            const point = Object.hasOwn(positions, key) ? positions[key]
                : pendingPlacements.has(key) ? pendingPlacements.get(key)
                : Object.hasOwn(seeded, key) ? seeded[key] : null;
            return point ? [[key, point]] : [];
        }));
        positions = computeAutoLayout(model.nodes, model.edges, { ...size, existingPositions }).positions;
        for (const [key, point] of pendingPlacements) {
            if (!modelNodes.has(key)) continue;
            positions[key] = { x: point.x, y: point.y };
            // Placement local (post-it) : il compte parmi les déplacements à réappliquer après conflit.
            touchedIds.add(key);
            pendingPlacements.delete(key);
        }
    }
    function update(next) {
        if (disposed) return;
        ({ enquete, records, pnjs, linksIndex } = next);
        if (Array.isArray(next.dispositionOptions) && next.dispositionOptions.length) dispositionOptionsList = next.dispositionOptions;
        if (typeof next.disposition === 'string') requestedKey = next.disposition;
        model = buildBoardModel({ enquete, records, pnjs, linksIndex });
        modelNodes = new Map(model.nodes.map(node => [node.id, node]));
        if (requestedKey && requestedKey !== activeKey) {
            const key = requestedKey;
            requestedKey = null;
            setDisposition(key);
        } else {
            requestedKey = null;
            applySeed();
            // Sans modification locale des cadres, la couche reçue en temps réel fait foi.
            if (!framesDirty) frames = cloneFrames(dispositionRecord()?.frames || []);
        }
        updateNodes();
        updateEdges();
        changeSelection(modelNodes.has(selectedNode) ? selectedNode : null, edgeViews.has(selectedEdge) ? selectedEdge : null);
        showLayers();
        updateFrames();
        buildSelector();
        updateBanner();
        updateDirty();
        drawPositions();
    }

    const escape = event => {
        if (event.key !== 'Escape' || event.defaultPrevented || (!fullscreen.active() && !board.contains(event.target))) return;
        if (linkMode) {
            event.preventDefault();
            setLinkMode(false);
            return;
        }
        if (fullscreen.active() || selectedNode || selectedEdge) {
            event.preventDefault();
            if (fullscreen.active()) void fullscreen.exit();
            else {
                if (event.target === open) (nodeViews.get(selectedNode)?.group || svg).focus();
                changeSelection();
            }
        }
    };
    background.addEventListener('click', () => changeSelection());
    d.addEventListener('keydown', escape);
    const resizeObserver = win?.ResizeObserver && new win.ResizeObserver(resize);
    resizeObserver?.observe(svg);
    if (!resizeObserver) win?.addEventListener('resize', resize);
    resize();
    update({ enquete, records, pnjs, linksIndex });
    fit();
    return {
        // Des déplacements pas encore enregistrés, ou en cours d'envoi : un rechargement les perdrait.
        saisieEnCours: () => dirty || framesDirty || saving,
        update,
        setDisposition: key => selectDisposition(key),
        setCardPosition(nodeId, point) {
            if (!nodeId || !point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return;
            if (modelNodes.has(nodeId) && nodeViews.has(nodeId)) {
                positions[nodeId] = { x: clamp(point.x, -100000, 100000), y: clamp(point.y, -100000, 100000) };
                touchedIds.add(nodeId);
                drawPositions();
                dirty = true;
                updateDirty();
            } else {
                // La carte n'est pas encore arrivée : le placement reste en attente et doit
                // allumer « Modifications non enregistrées ».
                pendingPlacements.set(nodeId, { x: point.x, y: point.y });
                dirty = true;
                updateDirty();
            }
        },
        destroy() {
            if (disposed) return;
            disposed = true;
            if (mouseGesture && win?.MouseEvent) {
                // Termine le geste d3 pour retirer aussi ses écouteurs temporaires sur window.
                win.dispatchEvent(new win.MouseEvent('mouseup', { view: win, cancelable: true }));
            }
            svgSelection?.on('.zoom', null);
            drags.clear();
            frameDrags.clear();
            for (const entry of nodeViews.values()) removeNode(entry);
            for (const entry of frameViews.values()) {
                api?.select(entry.group).on('.drag', null);
                entry.group.remove();
            }
            frameViews.clear();
            observer?.disconnect();
            resizeObserver?.disconnect();
            if (!resizeObserver) win?.removeEventListener('resize', resize);
            d.removeEventListener('keydown', escape);
            void fullscreen.destroy();
            board.remove();
        },
    };
}
