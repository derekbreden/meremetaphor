// Check what is delivered, including the links people bookmarked before the move.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const file = name => path.join(root, name);
const read = name => fs.readFileSync(file(name), 'utf8');
const html = read('index.html');
const matches = (pattern, text = html) => Array.from(text.matchAll(pattern), m => m[1]);
const plain = s => s.replace(/\s+/g, ' ').trim();
const seconds = t => t.split(':').reduce((n, part) => n * 60 + Number(part), 0);

const ids = matches(/\bid="([^"]+)"/g);
assert.equal(new Set(ids).size, ids.length, 'duplicate id');
const films = matches(/<section class="film[^"]*" id="([^"]+)"/g);
assert.deepEqual(films, ['common-ground', 'reading', 'author']);
assert.match(html, /<\/section>\s*<article id="read"/);
assert(html.indexOf('<article id="read"') > html.lastIndexOf('<video'));
assert(!/href="\/?watch\/?"/.test(html));
assert.equal(plain(html.match(/<h1>([\s\S]*?)<\/h1>/)[1].replace(/<[^>]+>/g, '')), 'abrleth., Every word is a metaphor.');
assert.match(html, /property="og:image:alt" content="abrleth\., Every word is a metaphor\."/);
assert.match(html, /Written and read by Derek Bredensteiner/);
assert.match(read('watch/index.html'), /location\.replace\('\.\.\/' \+ location\.search \+ location\.hash\)/);
assert(!/localhost|\/Users\/|\{\{|autoplay/.test(html));
for (const ref of matches(/\b(?:href|src|srcset|poster)="([^"]+)"/g)) {
    if (ref.startsWith('#')) assert(ids.includes(ref.slice(1)), ref);
    else if (!ref.startsWith('https://') && ref !== '/-/privacy') assert(fs.statSync(file(ref.split('#')[0])).isFile(), ref);
}
for (const css of ['formats.css', 'watch/watch.css']) {
    for (const url of matches(/url\(([^)]+)\)/g, read(css))) assert(fs.existsSync(file(path.join(path.dirname(css), url))), url);
}
const chapters = [...html.matchAll(/<section class="chapter" id="([^"]+)" data-start="([\d.]+)"[\s\S]*?<\/section>/g)];
assert.equal(chapters.length, 14);
const starts = matches(/href="watch\/mere-metaphor.mp4#t=([\d.]+)"/g).map(Number);
assert.equal(starts.length, 5 + chapters.length);
const illustrated = new Set();
for (const [i, [section, id, time]] of chapters.entries()) {
    const start = Number(time);
    assert(html.includes('href="#' + id + '"><time'), id);
    assert.equal(starts[5 + i], start, id);
    const firstWord = Number(section.match(/data-ms="(\d+)"/)[1]) / 1000;
    if (i === 0) assert.equal(start, 0);
    else assert(Math.abs(firstWord - start - .21) < .001, id);
    illustrated.add(section.match(/src="(images\/[^"]+)" alt="[^"]+"/)[1]);
}
assert.equal(illustrated.size, chapters.length);
assert.equal(matches(/(<dt>)/g).length, 9);
const words = [...html.matchAll(/data-ms="(\d+)">([^<]+)/g)].map(([,ms,s]) => ({ ms: Number(ms), s }));
assert.equal(words.length, 4015);
words.sort((a, b) => a.ms - b.ms);
for (const [i, word] of words.entries()) {
    if (i) assert(word.ms - words[i-1].ms < 4000, 'Check the gap before ' + word.s);
}
for (const [ms, expected] of [[546250, 'Every'], [1421560, 'Redemption:'], [1682620, 'external'],
    [1998355, 'universe'], [2109555, '24'], [2132855, 'physics.']]) {
    assert.equal(words.find(w => w.ms === ms)?.s, expected);
}
console.log('Films first, then the complete reading. Checked all links, 14 drawings, chapter jumps, 4,015 words and 9 glossary entries.');

const spoken = plain(read('watch/reading.txt'));
assert(spoken.includes('shape our external behaviors.'));
assert(spoken.includes('not just as specific collection'));
const media = matches(/<(?:video|audio)\b([^>]+)>/g);
assert.equal(media.length, 4);
assert.equal(matches(/(<track kind="captions")/g).length, 3);
for (const attrs of media) {
    const asset = attrs.match(/\bsrc="([^"]+)"/)[1];
    assert(attrs.includes('controls') && attrs.includes('preload="none"'), asset);
    const fd = fs.openSync(file(asset), 'r');
    const prefix = Buffer.alloc(4000000);
    fs.readSync(fd, prefix);
    fs.closeSync(fd);
    assert(prefix.indexOf('moov') > 0 && prefix.indexOf('moov') < prefix.indexOf('mdat'), asset);
    assert(fs.statSync(file(asset)).size < 100 * 1024 * 1024, asset);
    const {streams, format} = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-of', 'json', '-show_entries',
        'stream=width,height,duration,codec_name:format=duration', file(asset)]));
    assert.equal(streams.at(-1).codec_name, 'aac');
    if (!asset.endsWith('.mp4')) {
        assert(Math.abs(Number(format.duration) - 2134.549) < .01);
        continue;
    }
    const [v, a] = streams;
    assert.equal(v.codec_name, 'h264');
    assert(attrs.includes('playsinline') && attrs.includes('width="' + v.width + '" height="' + v.height + '"'));
    assert(Math.abs(v.duration - a.duration) < .1, asset);
    const track = asset.replace('.mp4', '.en.vtt');
    assert(html.includes('src="' + track + '"'));
    const blocks = read(track).trim().split(/\n\n/);
    assert.equal(blocks.shift(), 'WEBVTT');
    let end = 0;
    const lines = [];
    for (const block of blocks) {
        const [range, ...body] = block.split('\n');
        const [from, to] = range.split(' --> ').map(seconds);
        assert(from >= end && from < to && to <= Number(format.duration) + .001, range);
        assert(body.length && body.length <= 2 && body.every(l => l.length <= 44), block);
        end = to;
        lines.push(...body);
    }
    const captions = plain(lines.join(' '));
    if (asset === 'watch/mere-metaphor.mp4') assert.equal(captions, spoken);
    else assert(spoken.includes(captions), asset);
    console.log(path.basename(asset), Number(format.duration).toFixed(2) + 's,', blocks.length, 'captions checked.');
}
const voice = src => execFileSync('ffmpeg', ['-v', 'error', '-i', file(src), '-map', '0:a', '-c', 'copy', '-f', 'hash', '-'], {encoding:'utf8'});
assert.equal(voice('watch/reading.m4a'), voice('watch/mere-metaphor.mp4'));
console.log('The film and the book use the same audio.');
