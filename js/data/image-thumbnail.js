// Vignette d'un portrait : 56 px affichés, 168 px sur un écran à trois points par pixel. Décoder
// l'image entière (1024 px) pour chaque ligne coûtait près d'une seconde sur la liste des PNJ.
const THUMBNAIL_SIDE = 168;
// Une réduction à la fois : au premier passage, des dizaines de portraits arrivent ensemble.
let queue = Promise.resolve();

function createCanvas(width, height) {
    if (typeof globalThis.OffscreenCanvas === 'function') return new globalThis.OffscreenCanvas(width, height);
    const canvas = globalThis.document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
}

async function reduce(blob) {
    const image = await globalThis.createImageBitmap(blob);
    try {
        const ratio = THUMBNAIL_SIDE / Math.min(image.width, image.height);
        if (ratio >= 1) return blob;
        const canvas = createCanvas(Math.round(image.width * ratio), Math.round(image.height * ratio));
        const context = canvas.getContext('2d');
        context.imageSmoothingQuality = 'high';
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const options = { type: 'image/webp', quality: 0.85 };
        const small = typeof canvas.convertToBlob === 'function' ? await canvas.convertToBlob(options)
            : await new Promise(resolve => { canvas.toBlob(resolve, options.type, options.quality); });
        return small?.size ? small : blob;
    } finally { image.close(); }
}

// En cas d'échec, l'image entière reste affichable : elle est rendue telle quelle.
export function createThumbnail(blob) {
    const work = queue.then(() => reduce(blob)).catch(() => blob);
    queue = work;
    return work;
}
