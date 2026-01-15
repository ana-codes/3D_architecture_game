# RNBO + Three.js starter (synth-only)

This is a minimal Three.js third-person “interior” demo that can load an RNBO **Web Export** JSON and run it in the browser.

Why you must run a server (not file://):
RNBO relies on AudioWorklets/WebAssembly, which browsers block on file URLs. Serve via Vite / Node.  
See Cycling '74 docs: "Loading a RNBO Device in the Browser".  

## Quick start

```bash
npm install
npm start
```

Open the URL Vite prints (usually http://localhost:5173)

Click **Start Audio** in the page.

## Add your RNBO export

1) In Max/RNBO, export your patch using the **Web Export Target** so you get a single JSON file (e.g. `patcher.export.json`).  
2) Put it here:

`public/rnbo/patcher.export.json`

3) Reload the page and click **Start Audio** again.

If the RNBO export is missing, this starter automatically falls back to a basic WebAudio oscillator
so you can test movement + audio wiring immediately.

## Controls
- WASD: move
- Mouse: orbit camera (drag)
- Shift: sprint
- Space: “trigger” (sends a bang-like event to RNBO if available)

## How the game drives RNBO
- The demo looks for a parameter named `macro` first.
- If not found, it uses the first available RNBO parameter as the “macro”.
- Player speed maps to macro (smoothed).
- Master gain slider always works (WebAudio gain node after RNBO).

## Notes
- If your RNBO patch has *named parameters*, you can rename the expected one to `macro` for convenience.
- You can extend `src/rnbo.js` to map room zones / collisions to different parameters.

