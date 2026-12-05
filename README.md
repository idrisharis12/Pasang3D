<div align="center">

<img src="web/public/assets/logo-512.png" alt="Pasang3D logo" width="120" />

# Pasang3D — RepairManual 3D

**Snap a broken appliance part or paper manual → interactive trilingual 3D exploded guide + 1-click printable .STL.**

Understand the repair. See every part. Follow every step.

**EN · BM · 中文** — zero language barrier for Malaysian households.

**LIVE DEMO: https://web-nine-hazel-10.vercel.app**

Built for the **ATOX x TAMAPUSC Malaysia AI Hackathon 2026** (Hi3D Special Track × Inclusive Services × Climate Resilience) · Apexelerate-validated **85/100** originality

</div>

---

## The Problem

Across Malaysia and ASEAN, households discard or shelve RM 89–145 appliances and flat-pack furniture for 7–14 days because a **RM 1.60–2.40 plastic clip snaps** — and OEM service centers only sell full assemblies. Flat 2D paper manuals can't convey 3D joint orientation (45° dovetail ribs, cam-lock arrows), and Malaysia's multilingual households (BM/EN/中文) face a language barrier on top.

## Two Flows, One Engine

### 🎥 Flow 1 — "How do I BUILD it?" (Manual → 3D video)
- **Scan/photograph the paper manual** (up to 12 pages) → the vision LLM reads parts, hardware and steps → a validated 3D assembly is generated and **plays as an auto-animated step-by-step video**
- **Or upload the official IKEA PDF** (`/api/manual/extract`) → poppler text-layer extraction of real part numbers & quantities (no OCR) → 3D manual
- **Record the 3D build to .webm** with one tap (canvas capture + MediaRecorder)

### 🔧 Flow 2 — "Something is BROKEN" (Scan → printed fix)
- Photo / error code / model query (`E-CLIP`, `SF-TILT`, `LACK-CAM`) → **multimodal vision classification** (ILMU, OpenAI-compatible) with a deterministic `<5ms` offline fallback
- Interactive **3D exploded view** with real joint vectors (dovetail/pin/screw), ghosting, live part labels, tap-to-select
- **1-click watertight binary .STL export** of the broken part — slicer-ready for OrcaSlicer/Bambu Studio
- **RM savings breakdown**: DIY filament RM 1.60–2.40 vs local print farm ~RM 8–9 vs OEM RM 89–145 (**98–99% saved**)

## Demo-Proof by Design

- **Offline-first**: Instant Verified Cache (`<5ms`) runs the full demo with zero keys, zero internet — venue Wi-Fi can't kill the pitch
- **`HI3D_MOCK=1`**: full Hi3D generate/split simulator with no credits
- Live vision + Hi3D activate automatically when keys exist in `.env`

## Verified Malaysian Demo Cases

| Case | Error Code | Fix Cost | OEM Cost | Saved |
|---|---|---|---|---|
| Panasonic NR-BL307 fridge door shelf clip | `E-CLIP` | RM 1.60 (6.4g) | RM 145 | **99%** |
| Khind SF1682 stand fan tilt knuckle | `SF-TILT` | RM 2.40 (11.2g) | RM 129 | **98%** |
| IKEA LACK shelf corner brace | `LACK-CAM` | RM 1.90 (8.5g) | RM 89 | **98%** |
| **IKEA BILLY bookcase — 14-step full manual** | `BILLY-14` | RM 0.90 (shelf pins) | RM 45 | **98%** |

## Tech Stack

**Frontend:** React 18 · TypeScript · Vite · Tailwind (warm minimalist moodboard palette) · Three.js (OrbitControls, GLTFLoader) · jsQR (camera QR deep links) · custom binary STL serializer · canvas→.webm recorder

**Backend:** Zero-dependency Python 3.10+ stdlib HTTP server · Hi3D Open API client (image-to-3D, mesh splitting w/ mechanical joints, 1h-expiring-URL local cache, background jobs) · multimodal repair analyzer · poppler PDF manual extractor · bygga-style AI manual scanner (page-read → plan-merge → geometric validation → one repair round)

**Data:** IKEA manual collector (`scripts/extract_ikea_manual.py`) + ALEX drawer unit hardware reference (9 parts, 123 pieces, exact article codes) · trilingual session manifest

**AI:** ILMU vision (OpenAI-compatible, default) for classification & manual reading · Hi3D for 3D generation & splitting — both optional, both with offline fallbacks

## Quick Start

```bash
# 1. Optional: configure keys (works fully offline without any)
cp .env.example .env

# 2. Start the zero-dependency Python backend (port 8765)
python3 backend/server.py

# 3. In a second terminal, start the React + Three.js app (port 5173)
cd web
npm install
npm run dev
```

- **All backend & CLI tests:** `python3 -m unittest discover -s tests -v` (37 tests)
- **Browser e2e suite:** `cd web && node scripts/e2e_smoke.mjs` (3 STL downloads byte-verified, trilingual switch, step nav, auto-play, 0 console errors)
- **Production build:** `cd web && npm run build`

### API Endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/health` | service + mode status |
| `GET` | `/api/repairs` | cached trilingual repair sessions |
| `POST` | `/api/analyze-repair` | photo/error-code/text → repair session (vision + offline fallback) |
| `POST` | `/api/manual/extract` | assembly PDF → real part numbers & quantities |
| `POST` | `/api/manual/scan` | manual page photos → AI-generated 3D guide session |
| `POST` | `/api/hi3d/generate` · `/api/hi3d/split` | background Hi3D jobs (cached fallback) |
| `GET` | `/api/jobs/<id>` · `/api/repairs/<id>/assets` | job status & cached 3D assets |

Full reference: [docs/BACKEND_API.md](docs/BACKEND_API.md)

## Team

| Member | Role |
|---|---|
| **Idris Haris** ([@idrisharis12](https://github.com/idrisharis12)) | Overall Lead · Full-Stack & 3D Exploded-View Engine |
| **Nur Nabihah Mirza** ([@NurNabihahMirza](https://github.com/NurNabihahMirza)) | Backend · Vision Analyzer & Hi3D Splitting Pipeline |
| **Nurul Haidah** ([@Nexoxeus](https://github.com/Nexoxeus)) | Frontend UI/UX · Business Model & Pitch |
| **Effa Hanif** ([@effahanifkrz](https://github.com/effahanifkrz)) | Product Design · User Research |

---

## Hackathon Admin (ATOX × TAMAPUSC 2026)

<details>
<summary>Event schedule, submission portals, rubric & task workflow</summary>

### Event Schedule & Venue

| Milestone / Session | Date & Time (MYT, UTC+8) | Format / Location |
| :--- | :--- | :--- |
| **Registration Deadline** | **Thu, 3 Dec 2026 · 12:00 noon** | Online ([luma.com/jaj86dvg](https://luma.com/jaj86dvg)) |
| Online Introduction | Fri, 4 Dec 2026 · 13:00–14:00 | Online |
| Day 1: Opening, Keynotes, **Hi3D Creator Workshop** & Build | Sat, 5 Dec 2026 · 09:00–18:00 | **Audi 6, APU, Kuala Lumpur** (Hi3D Workshop 13:30–14:30) |
| Day 2: Build & **Dual Submission Cutoff** | Sun, 6 Dec 2026 · 08:30–**12:00 noon** | Audi 6, APU KL |
| Judging, Top 10 Pitches & Awards | Sun, 6 Dec 2026 · 13:00–17:30 | 3m pitch + 3m Q&A · Awards 16:30 |

- **Official Handbook:** [docs/PARTICIPANT_HANDBOOK.md](docs/PARTICIPANT_HANDBOOK.md) · [PDF](docs/reference/ATOX-TAMAPUSC-Participant-Handbook.pdf)
- **Briefing & Venue Docs:** [Online Briefing Slides](docs/reference/Online%20Briefing.pdf) · [APU Logistics](docs/reference/APU%20Logistics.pdf) · [Briefing Recording (MP4)](docs/reference/)

### Quick Official Links

- **Claim Free Hi3D Pro + Bonus Credits (all 4 members):** [hi3d.ai](https://www.hi3d.ai/) → email on [Hi3D Membership Registration Sheet](https://docs.google.com/spreadsheets/d/14Boldzg-b_-3WaQraamrI3HzvkxkphMhNy8SHVYdUJU)
- **Submission #1 (due Sun 6 Dec 12:00):** [Attrax Demo Portal](https://portfolio.attrax.ai/tamapusc)
- **Submission #2 (due Sun 6 Dec 12:00):** [Feishu Project & PPT Form](https://wcndia7nxaeh.feishu.cn/share/base/form/shrcn2Pf29vzhdVW7FlA7ErT3Zg)

### Judging Rubric (RM 5,000 pool)

**Local Need & Impact (30%)** · Innovation (20%) · AI Integration (20%) · Prototype Execution (20%) · Pitch (10%). Placements: RM 1,500 / 1,000 / 500 + special awards (Hi3D, Best MVP, Social Impact, Most Promising — RM 500 each, stackable).

### Task Assignment & Workflow

1. **Ideation & strategy:** [docs/IDEATION.md](docs/IDEATION.md) · [Decided shortlist](docs/DECIDED_IDEAS_APEXELERATE.md)
2. **Task board:** [docs/TASKS.md](docs/TASKS.md) · GitHub Issues #15–#19
3. **CLI task manager:** `python3 scripts/manage_tasks.py status` (see README history)
4. **Contribution rules:** [CONTRIBUTING.md](CONTRIBUTING.md)

</details>

---

<div align="center">

**Pasang3D** · Understand the repair. See every part. Follow every step.

*Built with ♥ in Kuala Lumpur for the ATOX × TAMAPUSC Malaysia AI Hackathon 2026*

</div>
