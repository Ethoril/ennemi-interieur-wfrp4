// Empreinte de chaque fichier gardé par sw.js : à l'installation, le téléphone reprend les fichiers inchangés
// de la version précédente au lieu de tout retélécharger.
// Usage : node tools/empreintes.mjs (après tout changement, version comprise) ; --check pour vérifier.
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { URL, pathToFileURL } from 'node:url';

const racine = new URL('../', import.meta.url);
const cible = new URL('empreintes.json', racine);
const BINAIRES = /\.(?:webp|png|jpe?g|woff2|pdf)$/u;

export async function calculerEmpreintes() {
    const sw = await readFile(new URL('sw.js', racine), 'utf8');
    const bloc = sw.match(/const ASSETS_LOCAUX\s*=\s*\[([\s\S]*?)\n\];/u)[1];
    const fichiers = {};
    for (const [, chemin] of bloc.matchAll(/^\s*'(\.\/[^']*)'/gmu)) {
        const nom = chemin === './' ? './index.html' : chemin;
        let contenu = await readFile(new URL(nom, racine));
        // Un poste Windows peut avoir des fins de ligne CRLF ; le site en ligne sert toujours LF.
        if (!BINAIRES.test(nom)) contenu = Buffer.from(contenu.toString('utf8').replaceAll('\r\n', '\n'));
        fichiers[chemin] = createHash('sha256').update(contenu).digest('hex').slice(0, 16);
    }
    return JSON.stringify({ version: sw.match(/APP_VERSION = '([^']+)'/u)[1], fichiers }, null, 1) + '\n';
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
    const attendu = await calculerEmpreintes();
    if (!process.argv.includes('--check')) await writeFile(cible, attendu);
    else if ((await readFile(cible, 'utf8').catch(() => '')).replaceAll('\r\n', '\n') !== attendu) {
        console.error('empreintes.json n’est pas à jour : lancer « node tools/empreintes.mjs ».');
        process.exit(1);
    }
}
