# Mere Metaphor

[meremetaphor.com](https://meremetaphor.com/) is served directly from `main` by `door`. The root also serves `talk.html` (*A Month with Claude Code*).

Open the bare address. Watch comes first. Scroll past About the Author into the whole illustrated book, from the cover to the glossary, without choosing a format or loading another page. Derek asked for “the continuing scroll past the bottom”. A link to the films from the old book passed an earlier check that insisted the old reader stay unchanged. Test the order and the transition on the page itself. Keep old film links such as [/watch/#reading](https://meremetaphor.com/watch/#reading) and chapter links such as [Prayer](https://meremetaphor.com/#prayer-effects-of-self-reflection) working.

## Building and checking the page

- Edit `scripts/page.html` for the banner, films, controls and footer. Keep the portfolio and privacy links. The selectable name in the banner is `abrleth.,` including the period and comma. The book carries the author's name.
- `scripts/print.js` reads the print edition, including emphasis, insets and the masks for all 14 drawings. `scripts/build.js` generates `index.html`. In `scripts/narration.json`, each paragraph pairs milliseconds with the normalized print words. A mismatch should stop the build. Keep the printed wording in the book and the spoken wording in the films and transcript.
- `watch/watch.css` and `formats.css` style the films and the reader. `watch/watch.js` connects them. With JavaScript off, the complete book and native film and audio controls remain available.
- Use Node 22, Poppler (`pdfimages`), ImageMagick (`magick`) and FFmpeg (`ffmpeg`, `ffprobe`). After installing dependencies with `npm ci`, run `npm run build` and `npm test`. Include the generated page in changes to its source.
- In Chrome, check the wide and narrow layouts. Tap “external” in Prayer. Try Watch here and Read from here, both playing and paused. Listen while scrolling away, then use Follow voice. Check “universe” at 33:18 and “24” in the definition of Recursion near 35:10. Play an excerpt and continue in the corresponding passage. Only one player should sound at a time.

## Audio file management

`watch/reading.m4a` is the full film's AAC track. It keeps the same volume and timing through a switch. To extract a replacement from a new full film, use `ffmpeg -i watch/mere-metaphor.mp4 -map 0:a:0 -c copy -movflags +faststart watch/reading.m4a`. Check the alignment against the new recording before releasing it.

The earlier MP3 and transcription remain available. The following is the original recording process.

### Source files (originals, `.m4a`)
- `cover_and_preface.m4a` - Cover and preface
- `about_the_author.m4a` - About the author
- `introduction_metaphor.m4a` - Introduction: Metaphor
- `god_love_within_and_between_us.m4a` - God: Love Within and Between Us
- `free_will_recursing_a_lifetime.m4a` - Free Will: Recursing a Lifetime
- `good_a_direction_we_choose.m4a` - Good: A Direction We Choose
- `sin_alignment_with_that_choice.m4a` - Sin: Alignment with That Choice
- `redemption_making_new_choices.m4a` - Redemption: Making New Choices
- `heaven_a_state_of_mind_and_being.m4a` - Heaven: A State of Mind and Being
- `prayer_effects_of_self_reflection.m4a` - Prayer: Effects of Self-Reflection
- `voices_what_inspires_shamans.m4a` - Voices: What Inspires Shamans
- `afterword_and_glossary.m4a` - Afterword and Glossary combined

### Processed & web delivery files
- `*_gentle_gate.mp3` - Gentle-gate noise-reduced MP3 for each `.m4a` source above
- `book_audio.mp3` - Combined 96 kbps MP3 for the original transcription and fallback audio
- `book_audio_transcription.json` - Word-level timestamps from Whisper

### Audio processing commands
```bash
# Convert .m4a directly to gentle-gate filtered .mp3 (standard)
ffmpeg -i input.m4a -af "agate=threshold=0.05:ratio=1.5:attack=5:release=200" -codec:a libmp3lame -b:a 128k output_gentle_gate.mp3

# Alternative: ultra-gentle gate (preserves more breathing)
# ffmpeg -i input.m4a -af "agate=threshold=0.03:ratio=1.2:attack=8:release=300" -codec:a libmp3lame -b:a 128k output_ultra_clean.mp3

# Combine all 12 processed chapter files (96k keeps total size under OpenAI's 26 MB upload limit)
ffmpeg -y \
  -i cover_and_preface_gentle_gate.mp3 \
  -i about_the_author_gentle_gate.mp3 \
  -i introduction_metaphor_gentle_gate.mp3 \
  -i god_love_within_and_between_us_gentle_gate.mp3 \
  -i free_will_recursing_a_lifetime_gentle_gate.mp3 \
  -i good_a_direction_we_choose_gentle_gate.mp3 \
  -i sin_alignment_with_that_choice_gentle_gate.mp3 \
  -i redemption_making_new_choices_gentle_gate.mp3 \
  -i heaven_a_state_of_mind_and_being_gentle_gate.mp3 \
  -i prayer_effects_of_self_reflection_gentle_gate.mp3 \
  -i voices_what_inspires_shamans_gentle_gate.mp3 \
  -i afterword_and_glossary_gentle_gate.mp3 \
  -filter_complex "[0:0][1:0][2:0][3:0][4:0][5:0][6:0][7:0][8:0][9:0][10:0][11:0]concat=n=12:v=0:a=1" \
  -c:a libmp3lame -b:a 96k book_audio.mp3

# Transcribe combined audio to book_audio_transcription.json
node transcribe-audio.js
```
