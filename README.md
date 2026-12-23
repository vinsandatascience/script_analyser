# WRITER AI — Screenplay Studio & AI Evaluation Agent

**WRITER AI** is a zero-dependency screenplay writer and deep click-to-analyze evaluation agent that scores your script across **Conflict**, **Flaws**, **Lags**, and **Pacing** with interactive SVG graphs and actionable rewrite decisions.

## Core Features

1. **Moderate-Feature Screenplay Editor**
   - Structured screenplay blocks (`Heading`, `Action`, `Character`, `Parenthetical`, `Dialogue`, `Transition`)
   - Smart keyboard shortcuts: `Enter` advances to the logical next element, `Tab` cycles element types, `Ctrl+Enter` runs AI evaluation
   - **Raw Paste / Story Import**: Paste Fountain-formatted scripts OR plain story paragraphs — WRITER AI automatically parses them into scenes
   - Scene Navigator with live status dots, conflict bars, reordering, delete, runtime & word counts
   - Undo/Redo, light/dark script paper toggle, auto-save in `localStorage`
   - Export `.fountain`, formatted `.txt`, Print/Save as PDF, Coverage Report `.md`, and telemetry `.json`

2. **Click-to-Analyze AI Evaluation Agent**
   - 6-stage evaluation pipeline scanning:
     - **Conflict** (external/internal opposition, reversals, stakes, ticking clocks, dialogue friction)
     - **Flaws** (exposition dumps, passive protagonist, action walls, setup/payoff gaps, flat endings, character imbalance, slugline issues)
     - **Lags** (dead zones across consecutive weak scenes, monologue drag, small talk filler, pacing drag)
     - **Structure & Curve** (comparison against the classic Hollywood 3-Act tension arc)
   - Weighted overall score (`0–100`), letter grade (`A+` to `F`), and Greenlight Verdict (`GREENLIGHT`, `CONSIDER`, `REWRITE`, `PASS / REWORK`)
   - Works **100% locally offline** out of the box, with an optional **Gemini API Key** field in Settings for live LLM Q&A inside the Agent Chat drawer

3. **Interactive Evaluation Graphs**
   - Radial Overall Score Gauge with draft delta badge
   - Conflict & Tension Arc vs Ideal 3-Act Curve (with shaded **Lag Dead Zones** & **Peak** pins)
   - Pacing & Lag Heatmap by Scene
   - 6-Axis Narrative Strength Radar
   - Flaws & Flag Breakdown Donut + ranked category bars
   - Character Voice & Tension Contribution chart
   - Click any point or bar on a graph to inspect scene metrics and jump directly into the script

4. **Decision Lab & Draft History**
   - Filter issues by Conflict, Flaws, Lags, or Critical severity
   - **What-If Score Simulator**: toggle proposed fixes to preview score lift before rewriting
   - Track Accepted / Dismissed rewrite decisions
   - Snapshot History chart comparing Draft 1 vs Draft 2 progression

5. **Custom WRITER AI Icon System**
   - Located in `assets/icons/` (and `favicon.svg`), plus embedded crisply across the app:
     - `writer-ai-logo.svg`
     - `conflict.svg`, `flaws.svg`, `lags.svg`, `score.svg`, `agent.svg`, `pacing.svg`, `structure.svg`, `dialogue.svg`, `scene.svg`, `decision.svg`, `export.svg`

## Running WRITER AI

- **Quickest:** Double-click `index.html` to open directly in any modern browser.
- **Local Server:** Run `npm start` (or `node server.mjs`) and visit `http://localhost:4173`.
