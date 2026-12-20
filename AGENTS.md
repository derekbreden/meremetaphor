# Mere Metaphor

Website for the book *Mere Metaphor* at [meremetaphor.com](https://meremetaphor.com), served directly from `main` by `door` (`.nojekyll` and `CNAME` remain from GitHub Pages). The build converts the book's PDF into `index.html` with synchronized audio playback and word-by-word highlighting across all 12 recorded sections (35:34 duration, 4,019 transcribed words, ~94% sequential word match). The root also serves `talk.html` (*A Month with Claude Code*).

## Project structure

### Core files
- `meremetaphor.pdf` - Source PDF of the book (exported from Apple Pages)
- `index.html` - Generated website page with synchronized audio reading experience
- `talk.html` - Standalone slide deck (*A Month with Claude Code*)
- `scripts/build.js` - Node.js script that parses `meremetaphor.pdf`, applies word timestamps, and generates `index.html` (keep shared footer links — Derek's portfolio link and `/-/privacy` — in sync between `scripts/build.js` and `index.html`)
- `scripts/build-original.js` - Archived original non-audio build script
- `transcribe-audio.js` - OpenAI Whisper (`whisper-1`) word-level transcription script at repo root (reads `book_audio.mp3`, writes `book_audio_transcription.json`, expects `OPENAI_API_KEY` and `openai`/`dotenv` packages if re-run)
- `book_audio.mp3` - Combined audio file served by the website
- `book_audio_transcription.json` - Word-level timestamp transcription
- `images/` - Extracted chapter illustrations from the PDF
- `package.json`, `.nojekyll`, `CNAME` - Node.js build config and domain files

## Development commands

- `npm install` - Install build dependencies (`pdf-parse`, `pdf-img-convert`, `pdf.js-extract`)
- `npm run build` - Parse `meremetaphor.pdf` and generate audio-enhanced `index.html` with word-by-word highlighting
- `npm run dev` - Alias for `npm run build`

Run `npm run build` and verify `index.html` output before committing generator or PDF changes.

## Audio file management

Separate chapter recordings are noise-reduced and concatenated into one MP3 for web delivery and transcription.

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
- `book_audio.mp3` - Combined 96 kbps MP3 used by the website and transcription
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

## Architecture & design principles

1. `pdf-parse` extracts text directly from `meremetaphor.pdf` (no static site generator or heavy build chain).
2. `scripts/build.js` generates audio-ready HTML from the start using **sequential word placement** rather than retrofitting existing HTML:
   - Maps transcription words in sequence during HTML generation with anchor-word gap filling and timestamp expansion.
   - Handles special word mappings (e.g., `"3rd"` -> `"third"`, `"steiner"` -> `"bredensteiner"`).
   - Excludes the table of contents from audio processing and formats glossary terms in bold.
3. The generated `index.html` includes an audio player with seeking, four playback speeds (`1×`, `1.25×`, `1.5×`, `1.75×`), and iOS zoom-prevention / touch handling.
4. Keep dependencies minimal and output clean, readable HTML focused on synchronized reading.
