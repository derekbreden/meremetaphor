// The printed edition supplies the words, paragraph breaks, emphasis and pictures.
// The narration supplies the times. Never replace the author's text with an ASR guess.
const { PDFExtract } = require('pdf.js-extract');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const root = path.resolve(__dirname, '..');
const pdf = path.join(root, 'meremetaphor.pdf');
const drawings = [
    ['cover', 'A tree inside a profile above an open hand. Among the branches, “God is love.”'],
    ['preface', 'A speaker shows the drawing from the cover to a scattered audience.'],
    ['about-author', 'The view from a high branch among the pine trees.'],
    ['metaphor', 'A traveller compares a map to a path winding toward a mountain.'],
    ['god', 'People hold hands around the world.'],
    ['freewill', 'A figure points to a drawing of itself pointing to a drawing.'],
    ['good', 'A path through the woods forks in two.'],
    ['sin', 'A gavel broken at the handle.'],
    ['redemption', 'A pair of glasses brings two landscapes into view.'],
    ['heaven', 'A figure imagining sunshine holds out a heart.'],
    ['prayer', 'Two halves of a brain face one another.'],
    ['voices', 'A tree on fire.'],
    ['afterword', 'Two circles, one with an atom and one with an ark, meet at a heart.'],
    ['glossary', 'An open dictionary.']
];

function extractDrawings() {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'metaphor-'));
    try {
        execFileSync('pdfimages', ['-png', pdf, path.join(temp, 'img')]);
        const image = i => path.join(temp, 'img-' + String(i).padStart(3, '0') + '.png');
        fs.mkdirSync(path.join(root, 'images'), { recursive: true });
        drawings.forEach(([key], i) => {
            const file = imageName(key);
            const next = path.join(temp, file);
            const dest = path.join(root, 'images', file);
            execFileSync('magick', [image(2 * i), image(2 * i + 1), '-alpha', 'off',
                '-compose', 'copy_opacity', '-composite', '-strip', next]);
            // Ignore PNG dates, which otherwise change all 14 files on every build.
            const pixels = p => execFileSync('magick', ['identify', '-format', '%#', p], { encoding: 'utf8' });
            if (!fs.existsSync(dest) || pixels(next) !== pixels(dest)) fs.copyFileSync(next, dest);
        });
    } finally {
        fs.rmSync(temp, { recursive: true, force: true });
    }
}

const imageName = key => key === 'cover' ? 'cover.png' : key + '-illustration.png';
const slug = title => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const parts = str => str.trim().split(/\s+/);
const normalize = word => word.toLowerCase().replace(/[^a-z0-9]/g, '');
function chapter(title, number) {
    const [key, alt] = drawings[number];
    return { id: number ? slug(title) : 'cover', title, image: imageName(key), alt, blocks: [] };
}

// Running heads are above the type area. On opening pages the repeated heading may
// be split into several PDF fragments at the same height (notably “Self-Reflection”).
async function readPrint() {
    const { pages } = await new PDFExtract().extract(pdf, {});
    const items = p => p.content.filter(t => t.str.trim());
    const cover = items(pages[0]).map(t => t.str.trim());
    let current = chapter(cover[0], 0);
    const book = [current];
    current.blocks.push({ kind: 'title', text: cover[0] },
        { kind: 'subtitle', text: cover.slice(1, -1).join(' ') },
        { kind: 'byline', text: cover.at(-1) });
    const emphasis = [];
    for (const page of pages.slice(4)) {
        const lines = items(page);
        const body = lines.filter(t => t.y > 75 && t.y < 520);
        if (!body.length) continue;
        const head = lines[0].str.trim();
        if (head !== current.title.toUpperCase()) {
            const title = body.filter(t => t.y === body[0].y).map(t => t.str).join('').trim();
            if (title.toUpperCase() !== head) throw Error('Missing title for ' + head);
            current = chapter(title, book.length);
            book.push(current);
            current.blocks.push({ kind: 'title', text: title });
            const y = body[0].y;
            while (body[0]?.y === y) body.shift();
        }
        let previous, block;
        for (const item of body) {
            const text = item.str.trim();
            const x = Math.round(item.x * 10) / 10;
            const inset = x === 63 || x === 84.6;
            const credit = x > 180 && text.startsWith('—');
            if (!previous || item.y - previous.y > 25 || inset !== block.inset || credit) {
                block = { kind: credit ? 'credit' : inset ? 'inset' : 'p', text: '', inset };
                current.blocks.push(block);
            }
            if (item.fontName.endsWith('_f3')) emphasis.push({ block, index: parts(block.text).length });
            const join = /\w[-/]$/.test(block.text);
            block.text += (block.text && !join ? ' ' : '') + text;
            previous = item;
        }
    }
    if (book.length !== drawings.length) throw Error('Check chapter drawings against this edition');
    for (const block of book.at(-1).blocks.slice(1)) block.kind = 'definition';
    for (const section of book) {
        for (const b of section.blocks) {
            b.words = parts(b.text).map(text => ({ text, key: normalize(text) }));
        }
    }
    for (const { block, index } of emphasis) block.words[index].em = true;
    return book;
}
module.exports = { readPrint, extractDrawings };
