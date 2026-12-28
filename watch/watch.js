const videos = document.querySelectorAll('video');
const book = document.getElementById('book');

function start(video) {
    video.parentElement.querySelector('.play-cover')?.remove();
    video.controls = true;
    video.focus({ preventScroll: true });
    video.play().catch(() => {
        // The browser may require another tap directly on its own play button.
        video.focus({ preventScroll: true });
    });
}

for (const video of videos) {
    // Keep the native control bar off the lettering until someone presses play.
    const cover = document.createElement('button');
    cover.className = 'play-cover';
    cover.setAttribute('aria-label', 'Play ' + video.getAttribute('aria-label'));
    cover.addEventListener('click', () => start(video));
    video.after(cover);
    video.controls = false;

    video.addEventListener('play', () => {
        for (const other of videos) {
            if (other !== video) other.pause();
        }
    });
}

// Leave the media links usable without JavaScript and when opened in another tab.
for (const link of document.querySelectorAll('.passages a')) {
    link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button !== 0) return;
        event.preventDefault();
        book.currentTime = Number(link.hash.slice(3));
        book.scrollIntoView({ block: 'center' });
        start(book);
    });
}
