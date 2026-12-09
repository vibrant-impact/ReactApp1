![SyncState Focus Studio Hero](docs/images/syncstate_hero.png)

# SyncState — Daily Focus Session Tracker

**SyncState** is a React + TypeScript focus session tracker designed to help users plan, time, and log their daily focus blocks. Built with Vite and Tailwind CSS, it pairs a live stopwatch and preset timer with brainwave-aligned categories, scheduled breaks, embedded Spotify soundscapes, and persistent `localStorage` history.

---

## Core Features

* **Live Focus Timer:** Enter a task name and click **Start** to run a live, drift-free timer counting up in real time (`MM:SS` / `H:MM:SS`). Click **Stop** (or **Complete**) to log the session and reset the timer.
* **Flexible Presets & Scheduled Breaks:** Run an open-ended stopwatch or choose timed presets (`10 min`, `30 min`, `1 hr`, `2 hr`, or custom) with configurable break lengths and automatic mid-session break intervals.
* **Reusable Setups & Recent Tasks:** Save custom focus configurations (category, duration, and break plan) and reload previously run tasks with one click.
* **Focus Soundscapes (Spotify):** Browse curated Spotify playlists matched to each category's target brainwave state (**Work**, **Study**, **Meditation**, **Exercise**) or save your own favorite Spotify playlist URLs.
* **Session History & Daily Breakdown:** Filter completed sessions by category or date scope, search by task name, edit or delete entries inline, and track daily time distribution across categories.
* **Zero-Config Persistence:** All sessions, saved setups, recent tasks, and custom playlists are persisted automatically in browser `localStorage`.

---

## Workspace Walkthrough

### Focus Timer & Session Setup
Configure your task, category, duration, and break schedule alongside the live chronometer dial and session controls.

![SyncState Focus Timer and Setup](docs/images/syncstate_session.png)

### Focus Soundscapes
Play curated or custom-saved Spotify playlists directly inside the workspace without interrupting your active timer.

![SyncState Focus Soundscapes](docs/images/syncstate_soundscapes.png)

### Completed Session History
Review, search, filter, edit, delete, or re-run any logged focus session.

![SyncState Session History](docs/images/syncstate_history.png)

### Daily Category Breakdown
Visualize how your focus time is distributed across **Work**, **Study**, **Meditation**, and **Exercise**.

![SyncState Daily Breakdown](docs/images/syncstate_breakdown.png)

---

## Tech Stack

* **Framework:** React 19 + TypeScript
* **Build Tool:** Vite
* **Styling:** Tailwind CSS v4
* **Icons:** Lucide React
* **Storage:** Browser `localStorage` & `sessionStorage`

---

## Getting Started

### Prerequisites
* Node.js (v18+ recommended)
* npm

### Installation & Local Development

1. **Clone the repository:**
   ```bash
   git clone https://github.com/vibrant-impact/ReactApp1.git
   cd ReactApp1
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```

4. **Lint & build for production:**
   ```bash
   npm run lint
   npm run build
   ```

---

## Project Structure

```text
├── docs/
│   └── images/                 # README screenshots
├── public/                     # Favicon and static assets
├── src/
│   ├── assets/                 # Header banner and SyncState logo icon
│   ├── components/
│   │   ├── CategoryBreakdown.tsx
│   │   ├── ErrorBoundary.tsx
│   │   ├── FocusAudioPanel.tsx
│   │   ├── FocusTimerConsole.tsx
│   │   ├── SessionList.tsx
│   │   ├── SessionSetupPanel.tsx
│   │   └── WorkspaceHeaderBanner.tsx
│   ├── data/
│   │   └── spotifyPlaylists.ts # Curated Spotify playlists & URL parsers
│   ├── hooks/
│   │   ├── useFocusPlaylists.ts
│   │   ├── useFocusSessions.ts
│   │   └── useFocusSetups.ts
│   ├── types/
│   │   └── focus.ts            # Shared types, presets, and formatters
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── index.html
├── package.json
└── vite.config.ts
```