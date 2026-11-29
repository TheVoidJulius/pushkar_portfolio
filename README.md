<div align="center">

# Pushkar Panwar · Portfolio

**Sketching my way with code: I build things that listen, read and talk back.**

AI student · pre-founder · hackathon regular · New Delhi 🇮🇳

### [🌐 Visit the live site](https://pushkar-portfolio-topaz.vercel.app)

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-r181-000000?logo=threedotjs&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-optional-3FCF8E?logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Deployed_on-Vercel-000000?logo=vercel&logoColor=white)

[GitHub](https://github.com/TheVoidJulius) · [LinkedIn](https://www.linkedin.com/in/pushkar-panwar-1b7690381) · [LeetCode](https://leetcode.com/u/pushkar02panwar/) · [X](https://x.com/Pushkar3lg) · [Instagram](https://www.instagram.com/fwpushkar)

</div>

---

<details>
<summary><b>Contents</b></summary>

- [Hi, I'm Pushkar](#hi-im-pushkar-)
- [Meet Mikuro](#meet-mikuro-)
- [What you'll find on the site](#what-youll-find-on-the-site)
- [Things I've built](#things-ive-built)
- [Along the way](#along-the-way)
- [Tech stack](#tech-stack)
- [Run it locally](#run-it-locally)
- [Project structure](#project-structure)

</details>

## Hi, I'm Pushkar 👋

I build web products with an AI core: RAG and LLM apps, streaming chat and voice interfaces, and small, practical tools that solve one clear problem. Right now that mostly means **Octova**, a Hinglish-first AI captioning tool for Indian creators, alongside a steady run of hackathon builds and Next.js experiments.

This repo is my corner of the internet. It isn't a template with my name swapped in: it's a small world you scroll through, and it has a resident.

## Meet Mikuro 🐱

Mikuro is a liquid-chrome cat who lives on the site. She has opinions about everything on it.

- **She's asleep when you arrive.** A little terminal boots up; press Enter and a swarm of chrome droplets pools together into her. She yawns, grumbles "five more minutes", and then pops awake.
- **She gives you the tour.** As you scroll, she floats beside each section and talks you through it, in her own (pre-recorded) voice.
- **She has a life.** She drinks coffee, gets distracted, flinches when you flip the lights, and goes quiet when you put music on.
- **She has a house.** Scroll all the way down and she walks through the snow to her neon cyber-house and goes to bed. There's a sign on the door. You can choose to respect it.

## What you'll find on the site

| Section | What it shows |
|---|---|
| **Projects** | My builds in a warp-speed carousel you drive by scrolling |
| **Skills** | What I work with, viewed through a liquid-glass lens |
| **Experience** | A dial that turns as you scroll, with a chrome warp on every move |
| **GitHub** | My real commit history, grown into a bonsai tree |
| **About** | The longer story |
| **Contact** | How to reach me, plus the snowy footer |

There's also a music player with six of my favourite songs (it docks to the side so you can keep browsing), and a light/dark theme that pours across the page like liquid.

## Things I've built

| Project | What it is |
|---|---|
| **Octova** | Hinglish-first AI video creation: clips and ideas in, captioned, creator-ready videos out |
| **KhetKaaj** | A farmer's agent built at HackIIITD: the best mandi to sell at, eligible schemes, and more |
| **BreakDSA** | A colourful little arcade for learning data structures and algorithms |
| **Versus** | A neon pixel-arcade that puts two AI models head-to-head on the same prompt |
| **IGRIS Voice** | A streaming AI chat and voice workspace |
| **Veloura** | A premium multi-vendor marketplace |
| **Nivaran** | Need-first problem routing to uplift rural livelihoods |
| **Attendance Shortage Predictor** | Tells students how far behind they are and how to recover |

More on [my GitHub](https://github.com/TheVoidJulius).

## Along the way

- 🌟 Gemini Ambassador (Google) and Microsoft Student Ambassador
- 🧑‍💻 GSSoC '26 contributor
- 🏆 Hackathons: SIH, HackIIITD and ForkIT
- 🧩 150+ problems solved on LeetCode

## Tech stack

| Layer | Tools |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| 3D and motion | Three.js with hand-written shaders, Motion, Lenis smooth scroll |
| Styling | Tailwind CSS 4 |
| Content and admin | Bundled JSON by default, or Supabase (Postgres + Auth + Row Level Security) for the `/admin` dashboard |
| Assistant | Claude API for Mikuro's conversations, with a built-in rule-based fallback when no key is set |
| Voice | ElevenLabs, recorded once ahead of time and served as static audio |
| Hosting | Vercel |

Mikuro is built entirely from code, with no 3D model files.

## Run it locally

**Requirements:** Node.js 20.9 or newer.

```bash
git clone https://github.com/TheVoidJulius/pushkar_portfolio.git
cd pushkar_portfolio
npm install
npm run dev        # http://localhost:3000
```

It works out of the box with the bundled content in `supabase/seed-content.json`. No keys are needed to see the full site.

### Optional extras

Copy `.env.example` to `.env.local` and fill in only what you need:

| Variable | What it enables |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Edit everything from the `/admin` dashboard instead of the JSON file |
| `NEXT_PUBLIC_SITE_URL` | Correct metadata and password-reset links |
| `ANTHROPIC_API_KEY` | Natural conversations with Mikuro (server-only) |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` | Re-recording Mikuro's lines (server-only) |

The owner's guide to the dashboard is in [docs/CLIENT-GUIDE.md](docs/CLIENT-GUIDE.md).

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` / `npm run typecheck` | ESLint and TypeScript checks |
| `npm run voice:bake -- --yes` | Re-record Mikuro's voice lines with ElevenLabs |
| `npm run db:seed:generate` | Regenerate the seed content |
| `npm run check:security` | Check the Supabase Row Level Security policies |

## Project structure

```text
src/
├── app/            # Pages, the /admin dashboard and API routes (GitHub, TTS, contact, …)
├── components/     # UI sections, Mikuro (momo/), the music player and admin editors
└── lib/            # Assistant brain and tour, Supabase clients, content queries, validation
supabase/           # Database migrations and the bundled seed-content.json
scripts/            # Voice baking, seed generation and the RLS check
public/             # Images, music artwork and Mikuro's pre-recorded voice
docs/               # Dashboard guide
```

---

<div align="center">

Built in New Delhi by Pushkar, with one very opinionated chrome cat.

**Whatever you do, don't knock on her door.**

</div>
