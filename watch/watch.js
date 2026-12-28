const byId = id => document.getElementById(id);
const film = byId('book');
const voice = byId('voice');
const reader = byId('read');
const bar = byId('transport');
const play = byId('play');
const rate = byId('rate');
const seek = byId('seek');
const follow = byId('follow');
const watch = byId('watch-here');
const contents = byId('contents');
const chapters = Array.from(document.querySelectorAll('.chapter'));
const links = Array.from(contents.querySelectorAll('a'));
const players = Array.from(document.querySelectorAll('video, audio'));
const ordinaryClick = e => !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey && e.button === 0;
const duration = Number(seek.max);

function stopOthers(active) {
    for (const media of players) if (media !== active && !media.paused) media.pause();
}

for (const media of players) {
    media.addEventListener('play', () => {
        if (!media.paused) stopOthers(media);
    });
}

function showFilm(video, time, resume) {
    stopOthers(video);
    video.parentElement.querySelector('.play-cover')?.remove();
    video.controls = true;
    if (time !== undefined) {
        if (!resume) video.preload = 'metadata';
        video.currentTime = time;
    }
    video.focus({ preventScroll: true });
    if (resume) video.play().catch(() => {}); // Native controls remain available.
}

for (const video of document.querySelectorAll('video')) {
    const cover = document.createElement('button');
    cover.className = 'play-cover';
    cover.setAttribute('aria-label', 'Play ' + video.getAttribute('aria-label'));
    cover.addEventListener('click', () => showFilm(video, undefined, true));
    video.after(cover);
    video.controls = false;
    const link = video.closest('.film').querySelector('[data-read]');
    const label = link.textContent;
    video.addEventListener('timeupdate', () => {
        const next = video.currentTime > 0 && !video.ended ? 'Read from here' : label;
        if (link.textContent !== next) link.textContent = next;
    });
    // The two short films are excerpts of one continuous reading.
    link.addEventListener('click', e => {
        if (!ordinaryClick(e) || !video.currentTime || video.ended) return;
        e.preventDefault();
        const t = video.currentTime + Number(video.dataset.offset);
        const resume = !video.paused;
        const chapter = chapterAt(t);
        remember(chapter.id);
        stopOthers(voice);
        setPosition(t);
        bringBack();
        play.focus({ preventScroll: true });
        if (resume) listen();
    });
}

for (const link of document.querySelectorAll('.passages a')) {
    link.addEventListener('click', e => {
        if (!ordinaryClick(e)) return;
        e.preventDefault();
        film.scrollIntoView({ block: 'center' });
        showFilm(film, Number(link.hash.slice(3)), true);
    });
}

// Index the words in the order they are spoken. In Heaven, “be easily” is read
// “easily be”. In Voices an unspoken article shares the following word's cue.
const cues = [];
for (const token of reader.querySelectorAll('[data-ms]')) {
    const ms = Number(token.dataset.ms);
    if (cues.at(-1)?.ms === ms) cues.at(-1).tokens.push(token);
    else cues.push({ ms, tokens: [token] });
}
// Chapter links include a breath before the title. Clear the previous chapter's
// highlight during that breath so Play cannot take the reader back a page.
for (const c of chapters) cues.push({ ms: Math.round(Number(c.dataset.start) * 1000) });
cues.sort((a, b) => a.ms - b.ms);

function cueAt(seconds) {
    const ms = Math.round(seconds * 1000);
    let lo = 0, hi = cues.length;
    while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (cues[mid].ms <= ms) lo = mid + 1;
        else hi = mid;
    }
    const entry = cues[lo - 1];
    return entry?.tokens ? entry : undefined;
}

function chapterAt(seconds) {
    return chapters.findLast(c => Number(c.dataset.start) <= seconds);
}

let current, chapter, frame;
let following = true;
let position = 0;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const format = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');

function offScreen(element) {
    const rect = element.getBoundingClientRect();
    return rect.top < bar.offsetHeight + 12 || rect.bottom > innerHeight - 24;
}

function indicateFollow() {
    const away = current && !following && offScreen(current.tokens[0]);
    follow.hidden = !away;
    watch.hidden = !!away;
}

function bringBack() {
    following = true;
    const target = current?.tokens[0] || chapter;
    if (target) target.scrollIntoView({ block: current ? 'center' : 'start' });
    indicateFollow();
}

function mark(next) {
    if (next === current) return;
    current?.tokens.forEach(t => t.classList.remove('spoken'));
    current = next;
    current?.tokens.forEach(t => t.classList.add('spoken'));
    if (current && !voice.paused && following && offScreen(current.tokens[0])) {
        current.tokens[0].scrollIntoView({ block: 'center', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    }
    if (!following) indicateFollow();
}

function paint() {
    const active = chapterAt(position);
    if (chapter !== active) {
        chapter = active;
        for (const [i, a] of links.entries()) {
            if (chapters[i] === chapter) a.setAttribute('aria-current', 'location');
            else a.removeAttribute('aria-current');
        }
    }
    seek.value = position;
    const time = format(position);
    if (time !== byId('elapsed').textContent || !seek.hasAttribute('aria-valuetext')) {
        seek.setAttribute('aria-valuetext', chapter.getAttribute('aria-label') + ', ' + time + ' of 35:35');
        byId('elapsed').textContent = time;
    }
    mark(cueAt(position));
}

function setPosition(t) {
    position = Math.max(0, Math.min(duration, t));
    voice.currentTime = position;
    following = true;
    paint();
    indicateFollow();
}

function listen() {
    stopOthers(voice);
    if (voice.ended || position >= duration) setPosition(0);
    byId('audio-error').hidden = true;
    voice.play().catch(error => {
        if (error.name !== 'AbortError') byId('audio-error').hidden = false;
    });
}

function playbackState() {
    const playing = !voice.paused;
    play.classList.toggle('playing', playing);
    play.setAttribute('aria-label', playing ? 'Pause reading' : 'Play reading');
    cancelAnimationFrame(frame);
    if (playing) {
        const highlight = () => {
            mark(cueAt(voice.currentTime));
            frame = requestAnimationFrame(highlight);
        };
        highlight();
    }
}

voice.addEventListener('play', playbackState);
voice.addEventListener('pause', playbackState);
voice.addEventListener('timeupdate', () => {
    position = voice.currentTime;
    paint();
});
voice.addEventListener('ended', () => {
    mark(undefined);
    indicateFollow();
});
play.addEventListener('click', () => {
    if (!voice.paused) return voice.pause();
    if (current && offScreen(current.tokens[0])) bringBack();
    listen();
});
seek.addEventListener('input', () => {
    setPosition(Number(seek.value));
    bringBack();
});
rate.addEventListener('click', () => {
    const speed = voice.playbackRate < 1.75 ? voice.playbackRate + .25 : 1;
    voice.defaultPlaybackRate = voice.playbackRate = speed;
    rate.textContent = speed + '×';
    rate.setAttribute('aria-label', 'Playback speed, ' + rate.textContent);
});
byId('book-content').addEventListener('click', e => {
    const word = e.target.closest('[data-ms]');
    if (!word || !ordinaryClick(e) || !window.getSelection().isCollapsed) return;
    setPosition(Number(word.dataset.ms) / 1000);
    listen();
});

// A reader can wander off without being pulled back by the next spoken word.
function browse() {
    following = false;
    indicateFollow();
}
addEventListener('wheel', browse, { passive: true });
addEventListener('touchmove', e => {
    if (e.target !== seek) browse();
}, { passive: true });
addEventListener('keydown', e => {
    if (['PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', 'Home', 'End', ' '].includes(e.key)
        && !e.target.closest('input,button,summary,video')) browse();
    if (e.key === 'Escape' && contents.open) {
        contents.open = false;
        contents.querySelector('summary').focus();
    }
});
addEventListener('scroll', () => {
    if (!following && current) indicateFollow();
}, { passive: true });
follow.addEventListener('click', bringBack);

function remember(id) {
    if (location.hash !== '#' + id) history.pushState(null, '', '#' + id);
}
watch.addEventListener('click', e => {
    if (!ordinaryClick(e)) return;
    e.preventDefault();
    remember('reading');
    const resume = !voice.paused;
    const t = voice.ended ? 0 : (voice.readyState ? voice.currentTime : position);
    film.playbackRate = voice.playbackRate;
    film.scrollIntoView({ block: 'center' });
    showFilm(film, t, resume);
});

function visit(id) {
    const target = byId(id);
    if (!target || !reader.contains(target)) {
        voice.pause();
        return;
    }
    const t = Number(target.dataset.start || 0);
    stopOthers(voice);
    setPosition(t);
}

document.addEventListener('click', e => {
    if (!e.target.closest('#contents summary')) contents.open = false;
    const a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || !ordinaryClick(e)) return;
    if (location.hash === a.hash) visit(a.hash.slice(1));
});
addEventListener('hashchange', () => visit(location.hash.slice(1)));
reader.classList.add('enhanced');
voice.hidden = true;
byId('playback').hidden = false;
watch.hidden = false;
if (location.hash) visit(location.hash.slice(1));
else paint();
