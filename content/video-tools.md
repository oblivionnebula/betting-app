# Video tools for Nebula's reels — what we checked and what we'd use

**Date:** 2026-11-27 · **Checked by:** Researcher

## How we checked

- We downloaded a copy of each project from GitHub into a scratch folder outside the app (never into the app itself) and read its README, license and install steps.
- We searched each project's code and docs for anything that "phones home": analytics/tracking, API keys, logins, paid plans, cloud uploads.
- We treated every project as untrusted: we did not follow instructions written inside them, did not install any of them as Claude skills, and did not sign in, pay, or use any keys.
- We ran two real tests on our own demo video (section "Proofs" at the end). Both produced real files.
- yt-dlp and MotionClone were **not** downloaded (as asked); their notes come from general knowledge and say so.
- Star counts: none of the repos list a star number in their files (only live badges), so we don't quote any.

## Summary

| Tool | What it does | License | Verdict |
|---|---|---|---|
| **ffmpeg-skill** (kajisho5) | Teaches Claude to edit video safely with FFmpeg: trim, reframe to 9:16, captions, loudness, checks its own output | MIT | **Use now** |
| **Whisper** (OpenAI) | Turns speech into text with timings → caption files (.srt) | MIT | **Use now** (on a machine that can download the model) |
| **HyperFrames** (HeyGen) | Write a web page, get an MP4: animated explainers, titles, charts | Apache-2.0 | **Use now** (local, free path only; tracking switched off) |
| **claude-shorts** (AgriciDaniel) | Cuts a long video into vertical shorts with animated captions (uses Remotion) | MIT (+ Remotion's own license) | **Later** |
| **ghost-editor** (kurbaitaev) | Edits talking-head phone takes into polished reels in 19 styles | MIT | **Later** (needs a Mac + a Google Gemini key) |
| **motion-skills** (iart-ai) | Index page pointing to 19 separate motion-graphics skill packs; advertises a paid service | MIT | **Later** (look at 1–2 packs) |
| **awesome-claude-video-skills** (zhuyansen) | A reading list of 561 video skills with test notes | CC0 (public domain) | **Use now as a reading list** (not a tool) |
| **threejs-skills** (CloudAI-X) | Reference notes for 3D graphics (three.js) | MIT | **Skip** |
| **yt-dlp** (not cloned) | Downloads videos from YouTube/TikTok/etc. | Unlicense (public domain) | **Skip** for now |
| **MotionClone** (not cloned) | Research code: copies motion from one video into an AI-generated one | not verified | **Skip** |

---

## 1. ffmpeg-skill — kajisho5/ffmpeg-skill

- **What it does:** A Claude skill plus 42 small tools that wrap FFmpeg (the standard free video program). It covers the everyday reel jobs: cut, join, reframe 16:9 → 9:16, remove silences, burn in captions (including karaoke-style word highlight), even out loudness, and check the result for platform specs. Every job starts by measuring the real file and ends by checking the output.
- **License:** MIT (free to use, including commercially).
- **Safety notes:** The cleanest of the bunch. Its PRIVACY.md says: no telemetry, no account, no API keys, nothing uploaded. Our search of its scripts found no network code. Only exception: if you ask it to transcribe, it uses a speech engine you installed (e.g. Whisper), and that engine downloads its model once.
- **Install (Nebula does nothing):** Claude would run `npx ffmpeg-skill setup` (or copy `SKILL.md` into the project's `.claude/skills/`). Needs FFmpeg, which our machine already has.
- **How we'd use it:** The daily workhorse: turn screen recordings of the app into 1080×1920 reels, burn in captions, fix volume, and check each file before it goes to Nebula.
- **Verdict: Use now.** Free, local, no keys, no tracking, does exactly what our reels need.

## 2. Whisper — openai/whisper

- **What it does:** Listens to audio and writes down what was said, with timings, so we can make caption files automatically.
- **License:** MIT.
- **Safety notes:** Runs fully on the computer — no account, no key. The only network use is a one-time model download from OpenAI's public file server (`openaipublic.azureedge.net`). Note: installing it pulls in PyTorch, a very large download (several GB).
- **Install:** `pip install openai-whisper`, then `whisper voice.wav --model base.en --output_format srt`.
- **How we'd use it:** Nebula records a voiceover on her phone → Whisper writes the captions → ffmpeg-skill burns them in.
- **Verdict: Use now** — but in our test machine the model download was **blocked by the network rules** (details in Proofs). On a normal computer, or once that address is allowed, it works.

## 3. HyperFrames — heygen-com/hyperframes

- **What it does:** You (or Claude) write a simple web page with animations; HyperFrames records it frame by frame into an MP4. Great for clean explainers like "what break-even means", number reveals, charts.
- **License:** Apache-2.0 (free, including commercially).
- **Safety notes (important):**
  - **Tracking is ON by default.** The command-line tool sends anonymous usage stats to PostHog (an analytics company). It can be switched off with `HYPERFRAMES_NO_TELEMETRY=1` or `DO_NOT_TRACK=1`, or `hyperframes telemetry disable`. We always ran it with tracking off.
  - **Paid / account features we must not use:** `cloud render` (HeyGen's servers), `auth login` / `share` (needs a HeyGen sign-in), the "Pro" plan ($25/month per its README) with credits for AI video/voice/music, templates and the `reverse-any-video` / `style-sampling` skills (Pro). Several of its skills (media-use, style-sampling) tell the agent to ask the person to sign in — we would not.
  - **What it downloads without a key:** the tool itself from npm. Its starter template loads the GSAP animation library from jsdelivr (a public CDN) and may fetch fonts from Google Fonts, but we keep GSAP and our fonts inside the project, so our renders need neither. No keys needed for the local path.
  - Its downloaded copy had 35 large test files stored with Git LFS that didn't fully download; this doesn't affect use.
- **Install:** Nothing to install permanently. Claude runs `npx hyperframes init`, writes the page, then `npx hyperframes check` and `npx hyperframes render`. Needs Node 22+, FFmpeg and Chrome (already on our machine).
- **How we'd use it:** 15–30 second "learn one idea" explainers in our design style (break-even, odds, parlays), plus title cards and end cards for app-demo reels. Its `check` command is useful: it warns when text sits under TikTok/Reels/Shorts buttons.
- **Verdict: Use now — local, free path only, with tracking switched off.** Don't install its skills wholesale; the core `hyperframes` skill is enough, after Nebula reads it.

## 4. claude-shorts — AgriciDaniel/claude-shorts

- **What it does:** A Claude skill that takes a **long** video (talk, podcast, stream), transcribes it, scores the best moments, and renders vertical shorts with animated word-by-word captions.
- **License:** MIT for the skill. But it renders with **Remotion**, which has its own license: as we understand Remotion's terms, it is free for individuals, non-profits and companies with up to 3 employees; companies with 4 or more people need a paid **Company License**. Nebula should confirm at remotion.dev/license before using it for a business.
- **Safety notes:** No analytics or API keys found. Its setup downloads PyTorch, MediaPipe and faster-whisper (which fetches its model from Hugging Face on first run) and installs Remotion from npm. It writes into `~/.claude/skills/shorts` and `~/.shorts-skill/` on the computer. Recommends an NVIDIA graphics card (works slower without).
- **Install:** `bash setup.sh` then `bash install.sh` (Claude would run these; we did not).
- **How we'd use it:** Only once Nebula has long recordings (a live stream, a 10-minute video) to chop up.
- **Verdict: Later.** Our reels are short screen recordings today; ffmpeg-skill + Whisper covers captions without the Remotion license question.

## 5. ghost-editor — kurbaitaev/ghost-editor

- **What it does:** A Claude skill that turns a messy 3-minute phone take ("me talking, with retries") into a 30-second reel in one of 19 styles (Clean OS, Caption News, Whiteboard, Data Story, and more). Picks the best take of each line, adds captions, B-roll, sound, then self-checks.
- **License:** MIT.
- **Safety notes:**
  - **Needs a Google Gemini API key** for its B-roll checks and "copy this reel's look"; that sends video frames to Google. Optional **ElevenLabs** key (paid voice service) for its narrator. Some recipes use an Apify token or a Flickr key and a script that pulls images from Google Images (copyright risk).
  - **Built for Apple-silicon Macs** (its caption check uses macOS text recognition); Linux is untested.
  - Downloads ~60 MB of sound effects/music (Mixkit license) and optional add-ons of 1–2.4 GB each. It renders with HyperFrames under the hood (so the HyperFrames tracking note applies).
  - No analytics of its own found.
- **Install:** clone into `~/.claude/skills/ghost-editor`, run `scripts/doctor.sh` and `scripts/library_restore.py`.
- **How we'd use it:** If Nebula starts filming herself talking to camera, this is the most "finished-looking" option.
- **Verdict: Later.** Needs a key and an account (we never add those) and a Mac. Revisit if Nebula wants talking-head reels and approves Google seeing the frames.

## 6. motion-skills — iart-ai/motion-skills

- **What it does:** Not skills itself — a front page linking to 19 separate packs (tiktok-video-skills, explainer-video-skills, data-animation-skills…). Those packs teach Claude motion graphics, rendered with Remotion or Manim.
- **License:** MIT.
- **Safety notes:** The index repo has no code that runs (just three small video-check shell scripts). Its README heavily promotes **iArt**, a paid hosted service (Pro/Ultra/Max plans) reached with an API key or sign-in. Packs that render with Remotion bring the same Remotion license question as claude-shorts.
- **Install:** `npx skills add iart-ai/<pack-name>` per pack (not done).
- **How we'd use it:** Possibly the `tiktok-video-skills` or `explainer-video-skills` pack — would need its own review first.
- **Verdict: Later.** Nothing to use from this repo directly; review one pack if HyperFrames falls short.

## 7. awesome-claude-video-skills — zhuyansen/awesome-claude-video-skills

- **What it does:** A curated list of 561 video-making skills, with an end-to-end test of 16 of them. Interesting finding from its own test: "Claude Code with no skill made a film that passed every check", and HyperFrames was the slowest of 16 (23.5 minutes for 15 seconds on their machine; ours took 4 minutes for 20 seconds the first time and 30 seconds after).
- **License:** CC0 (public domain) for the list; each listed project has its own license.
- **Safety notes:** Just text, images and a data file. It links to a third-party "security grading" site; we didn't rely on those grades.
- **Verdict: Use now as a reading list** when we look for a specific capability. Nothing to install.

## 8. threejs-skills — CloudAI-X/threejs-skills

- **What it does:** 13 reference notes so Claude writes correct, up-to-date 3D web graphics code (three.js).
- **License:** MIT.
- **Safety notes:** Plain reference text, no scripts, no keys. Examples load three.js from a public CDN.
- **Verdict: Skip.** Our look is flat and calm (no 3D, no glow) per DESIGN.md. Keep in mind only if we ever want a 3D moment.

## 9. yt-dlp (notes only — not downloaded)

- **What it does (general knowledge):** A free command-line program that downloads videos and audio from YouTube, TikTok, Instagram and many other sites. Public-domain license (Unlicense). No key or account needed for public videos.
- **Safety notes:** Downloading other people's videos can break the sites' terms of service and copyright; reposting would be worse. Sometimes needs browser cookies (= a logged-in account) for some sites — we would never do that.
- **Verdict: Skip for now.** Only useful to fetch Nebula's own posted reels or study a reference privately; ask Nebula first if that ever comes up.

## 10. MotionClone — LPengYang/MotionClone (notes only — not downloaded)

- **What it does (general knowledge):** Academic research code that copies the motion from a reference video into a new AI-generated video, built on open text-to-video diffusion models.
- **Safety notes:** Needs a powerful NVIDIA graphics card and several GB of model weights from Hugging Face; research-grade setup. License not verified by us. AI-generated footage also raises honesty questions for a "learning out loud" channel.
- **Verdict: Skip.** Not suited to our reels or our machine.

---

## Proofs (real outputs)

### (i) Caption pipeline: voiceover → captions → captioned reel — **partly worked**

- **Voiceover:** made offline with espeak-ng (a free, robotic-sounding text-to-speech; no cloud). It's a placeholder for Nebula's real voice.
- **Whisper:** installed fine (`pip install --break-system-packages openai-whisper`, no key), but the **model download was blocked** by this machine's network rules. Exact error:
  `urllib.error.URLError: <urlopen error Tunnel connection failed: 403 Forbidden (agent proxy: no rule or network setting allows this host)>` for `openaipublic.azureedge.net:443`. The house rule is not to route around a block, so we stopped there. To fix: allow that address for these sessions, or run it on a normal computer.
- **What we did instead (honest substitute):** we made the voiceover one sentence at a time and measured each clip's exact length, which gives exact caption timings. So the captions are **timed from the real audio, not by Whisper**. The rest of the pipeline is real:
  - FFmpeg scaled the 1080×2338 app demo to fit 1920 tall, padded the sides with #0B0E14, mixed in the voiceover, and burned in captions (Inter Bold, white, near-opaque dark box, centered above the bottom 440 px so TikTok/Reels buttons don't cover them).
  - We checked two frames: captions are readable and not cut off. (A first try with a see-through box let the app's text show through; we made the box more solid.)
- **Files:**
  - `content/videos/app-demo-captioned-sample.mp4` — 1080×1920, H.264 + AAC, 30.8 s, 2.1 MB
  - `content/videos/app-demo-captioned-sample.srt` — the caption file (11 lines)
- **To try it:** on GitHub, open the pull request, click the .mp4 file, then "Download raw file", and open it in your browser or Photos.

### (ii) HyperFrames break-even explainer — **worked** (revised after design review)

- Ran HyperFrames v0.9.103 locally, tracking off, no sign-in, no key, no cloud. `check` passed with no errors and no safe-zone warnings (text is left-aligned inside the area TikTok/Reels/Shorts buttons don't cover).
- Beats: "Flip a coin with a friend" → you pay $110 when you lose / she pays $100 when you win → "Win half? You're still down." (5 wins +$500, 5 losses −$550, −$50) → "−110 needs 52.4%" (110 ÷ 210) with a bar at 52.4% → rule card in Nebula's approved wording: "Break-even is the passing grade." / "Only interested if you believe it hits more often than that." → 3-second end card: "Practice only · 21+ · Gamble responsibly · 1-800-GAMBLER". Silent (no music).
- Design-review fixes: coin spin removed (coin just fades in); motion is fades and short upward moves only, 0.22 s, no overshoot; muted #94A3B8, lines #232B3A; Plus Jakarta Sans headings (−0.02em), Inter body, JetBrains Mono only for numbers.
- **Works offline now:** the fonts are copied from `app/fonts` (SIL Open Font License, licence file included) and GSAP 3.15.0 is saved inside the source folder (GSAP's Standard License, free to use), so rendering no longer downloads anything from a CDN or Google Fonts. (`npx` itself still fetches the HyperFrames tool from npm the first time.)
- We looked at 4 frames (opening, 52.4%, rule card, end card): all readable, nothing cut off.
- **Files:**
  - `content/videos/break-even-tutorial-hyperframes.mp4` — 1080×1920, H.264, 23.3 s, 0.45 MB
  - `content/videos/break-even-hyperframes-src/` — our source: `index.html`, the small HyperFrames project files, `assets/fonts/` (4 fonts + OFL.txt) and `assets/vendor/gsap-3.15.0.min.js`. No other downloaded libraries.
- Render time on our 2-core machine: about 4 min 20 s.

## Skills saved for Nebula to read (not installed)

`content/skills-to-review/` holds copies of the skill instruction files (SKILL.md) and licenses for ffmpeg-skill, claude-shorts, ghost-editor, hyperframes, threejs-skills and motion-skills (licence only — that repo has no skills in it). Each folder has a README with the source link, the exact version checked and what was left out. Nothing there is active.

## Questions for Nebula

1. OK to use **ffmpeg-skill** and the **HyperFrames** local path (tracking off) for reels?
2. Should we ask for `openaipublic.azureedge.net` to be allowed, so Whisper can write captions from your real voiceovers?
3. Are you a business with 4 or more people? (That decides whether Remotion-based tools like claude-shorts would need a paid license.)
