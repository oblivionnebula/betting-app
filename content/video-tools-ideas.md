# Video tools Nebula found (2026-11-27, from @chatgptricks carousel)

| Tool | What it does | Our verdict |
|---|---|---|
| **HyperFrames** — github.com/heygen-com/hyperframes (open source) | Claude writes a video as HTML, renders a finished MP4; can also edit your own footage | **Use first.** Perfect for no-face animated tutorials (text, numbers, simple motion). Try a 20s "break-even" sample. |
| **yt-dlp** — github.com/yt-dlp/yt-dlp (open source) | Downloads video/audio from YouTube and many sites | **Only for Nebula's OWN videos** (e.g. pull her own livestream to cut into clips). Never download other people's videos to reuse — copyright and platform rules. |
| **MotionClone** — github.com/LPengYang/MotionClone (research code, ICLR 2025) | Copies motion from a reference clip into a new AI-generated video | **Later / not now.** Needs a powerful GPU and setup; research-grade, not a daily tool. Also only use reference clips we have rights to. |
| **Three.js Skills** — github.com/CloudAI-X/threejs-skills (skill files for Claude Code) | Helps Claude build and animate 3D scenes for the web | **Nice-to-have, later.** Could make a 3D intro/logo sting (spinning chips, dice) for videos or the app splash. Not needed for v1 tutorials. |
| **Awesome Claude Video Skills** — github.com/zhuyansen/awesome-claude-video-skills (curated list) | A security-rated list of video skills/toolkits for Claude Code (HyperFrames, Remotion, motion…) | **Use as our menu.** Check the security rating before installing anything from it; prefer well-known, widely used tools (HyperFrames, Remotion). |
| **Motion Skills** — github.com/iart-ai/motion-skills (56 open-source skills) | Teaches Claude motion graphics: kinetic typography, animated text and graphics | **Strong fit for tutorials.** Kinetic text is exactly the no-face explainer style (big words, numbers popping in). Pair with HyperFrames for rendering. |
| **Ghost Editor** — github.com/kurbaitaev/ghost-editor (small project, 75 stars) | Turns a talking-head take into a reel: face-safe captions, motion scenes, copies a reference edit style | **Very relevant for Pre-Club Stories** (her talking-head reels). Small/new project: review the code carefully before use; test on one clip first. |
| **Claude Shorts** — github.com/AgriciDaniel/claude-shorts (Claude Code skill, uses Remotion) | Turns long videos into vertical clips with animated captions | **Good for the 8-hour poker stream** → highlight clips. Remotion has its own license terms for companies; fine to evaluate. |

Content team: read this before writing content/video-tools.md.
| **Whisper** — github.com/openai/whisper (open source, 112k stars) | Turns speech into timed text (transcripts/subtitles) | **Core tool.** Transcribe her takes so Claude can find stumbles/pauses to cut and make captions. Runs locally, no key. |
| **FFmpeg Skill** — github.com/kajisho5/ffmpeg-skill (5.2k stars, MCP server) | 42 FFmpeg tools for Claude: cut, caption, crop, export | **Core tool.** The everyday editor for her reels (cut, 9:16 crop, burned-in captions, export). Review before installing. |

## Suggested stack (team's first pass)
1. **Her talking-head reels (Pre-Club Stories):** Whisper (transcript) → FFmpeg Skill (cut stumbles/pauses, 9:16 crop, burned-in captions); Ghost Editor as an alternative → final polish in CapCut if needed.
2. **Long streams → clips:** Claude Shorts. Use yt-dlp only to pull HER OWN stream.
3. **No-face tutorials for the app:** HyperFrames + Motion Skills (kinetic text).
4. **Later:** Three.js intro sting; MotionClone when we have GPU budget.
Always: review any new tool's code before running it, prefer well-known projects, no tools that need logins/keys/paid plans without Nebula's OK.
