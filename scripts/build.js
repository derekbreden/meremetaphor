const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { readPrint, extractDrawings } = require('./print');
const narration = require('./narration.json');

const root = path.resolve(__dirname, '..');
const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function align(section) {
    // Each paragraph stores a millisecond offset and a check word per spoken beat.
    // A missing word should stop the build, never borrow a later word's time.
    const rows = narration[section.id];
    assert.equal(rows?.length, section.blocks.length, section.id);
    for (const [i, block] of section.blocks.entries()) {
        const cues = rows[i].split(' ');
        let j = 0;
        for (const word of block.words) {
            if (!word.key) continue; // punctuation standing on its own
            word.ms = Number(cues[j++]);
            assert.equal(cues[j++], word.key, section.title + ', paragraph ' + i + ' near “' + word.text + '”');
            assert(Number.isInteger(word.ms) && word.ms >= 0 && word.ms < 2134550);
        }
        assert.equal(j, cues.length, section.id);
    }
    const ms = section.blocks[0].words[0].ms;
    section.seek = section.id === 'cover' ? 0 : (ms - 210) / 1000;
}

function words(tokens) {
    return tokens.map(({ text, ms, em }) => {
        const tag = em ? 'em' : 'span';
        return ms === undefined ? escape(text) : `<${tag} data-ms="${ms}">${escape(text)}</${tag}>`;
    }).join(' ');
}

function prose(blocks) {
    return blocks.map(block => {
        const text = words(block.words);
        switch (block.kind) {
            case 'title': return `<h3>${text}</h3>`;
            case 'inset': return `<blockquote><p>${text}</p></blockquote>`;
            case 'credit': return `<p class="credit">${text}</p>`;
            case 'definition': return `<dt>${words(block.words.slice(0, 1))}</dt><dd>${words(block.words.slice(1))}</dd>`;
            default: return `<p class="${block.kind}">${text}</p>`;
        }
    }).join('\n');
}

function chapter({ id, title, image, alt, blocks, seek }) {
    // Reserve space before lazy loading so a link to a late chapter lands in place.
    const png = fs.readFileSync(path.join(root, 'images', image));
    const illustration = `<img loading="lazy" decoding="async" width="${png.readUInt32BE(16)}" height="${png.readUInt32BE(20)}" src="images/${image}" alt="${escape(alt)}">`;
    const body = id === 'glossary'
        ? prose(blocks.slice(0, 1)) + '\n<dl>' + prose(blocks.slice(1)) + '</dl>'
        : prose(blocks);
    return `<section class="chapter" id="${id}" data-start="${seek}" aria-label="${escape(title)}">
    <div class="drawing">${illustration}</div>
    <div class="prose">${body}</div>
</section>`;
}

function contents(sections, film) {
    return sections.map(({ id, title, seek }) => {
        const start = Math.round(seek);
        const min = Math.floor(start / 60);
        const sec = start % 60;
        const time = `<time datetime="PT${min}M${sec}S">${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}</time>`;
        const link = film ? 'watch/mere-metaphor.mp4#t=' + seek : '#' + id;
        const label = film ? title.replace(': ', ' · ') : title;
        return `<a href="${link}">${time} ${escape(label)}</a>`;
    }).join('\n');
}

async function build() {
    const sections = await readPrint();
    sections.forEach(align);
    extractDrawings();
    const html = fs.readFileSync(path.join(__dirname, 'page.html'), 'utf8')
        .replace('{{filmChapters}}', contents(sections, true))
        .replace('{{contents}}', contents(sections, false))
        .replace('{{reader}}', sections.map(chapter).join('\n'));
    assert(!html.includes('{{'));
    fs.writeFileSync(path.join(root, 'index.html'), html);
    console.log('Built three films and the illustrated reader with ' + sections.length +
        ' drawings and ' + (html.match(/data-ms=/g) || []).length + ' timed words.');
}

build().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
