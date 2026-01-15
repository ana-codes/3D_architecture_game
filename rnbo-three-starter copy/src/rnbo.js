import { createDevice } from "@rnbo/js";

let audioContext = null;
let outputGain = null;

// RNBO
let device = null;
let macroParam = null;
let macroName = null;

// Fallback oscillator
let osc = null;
let oscGain = null;

export async function initAudio() {
  if (!audioContext) {
    const WAContext = window.AudioContext || window.webkitAudioContext;
    audioContext = new WAContext();
  }
  await audioContext.resume();

  if (!outputGain) {
    outputGain = audioContext.createGain();
    outputGain.gain.value = 0.8;
    outputGain.connect(audioContext.destination);
  }

  // Try RNBO first
  const rnboLoaded = await tryLoadRnbo();

  if (!rnboLoaded) {
    setupFallbackOsc();
  }

  return { rnboLoaded, macroName: macroName ?? "osc" };
}

async function tryLoadRnbo() {
  try {
    const res = await fetch("/rnbo/patch.export.json", { cache: "no-store" });
    if (!res.ok) return false;

    const patcher = await res.json();
    device = await createDevice({ context: audioContext, patcher });

    // Connect RNBO device to output
    device.node.connect(outputGain);

    // Pick a “macro” parameter
    macroParam = device.parametersById.get("macro") ?? null;
    if (macroParam) {
      macroName = "macro";
    } else {
      // Choose first parameter if exists
      const it = device.parameters.values();
      const first = it.next();
      if (!first.done) {
        macroParam = first.value;
        macroName = macroParam.id;
      } else {
        macroParam = null;
        macroName = null;
      }
    }

    // If fallback osc is running, stop it
    stopFallbackOsc();
    return true;
  } catch (e) {
    console.warn("RNBO load failed, using fallback osc:", e);
    device = null;
    macroParam = null;
    macroName = null;
    return false;
  }
}

function setupFallbackOsc() {
  if (!audioContext) return;
  if (!osc) {
    osc = audioContext.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = 110;
    oscGain = audioContext.createGain();
    oscGain.gain.value = 0.0; // start silent until macro drives it
    osc.connect(oscGain).connect(outputGain);
    osc.start();
  }
}

function stopFallbackOsc() {
  if (osc) {
    try { osc.stop(); } catch {}
    osc.disconnect();
    osc = null;
  }
  if (oscGain) {
    oscGain.disconnect();
    oscGain = null;
  }
}

export function setMasterGain(v) {
  if (!outputGain) return;
  outputGain.gain.value = v;
}

export function setMacro(v) {
  // If RNBO macroParam exists, write the value directly (no 0..1 clamp)
  if (macroParam) {
    // Optional: clamp to the parameter's declared range if present
    const min = (typeof macroParam.min === "number") ? macroParam.min : -Infinity;
    const max = (typeof macroParam.max === "number") ? macroParam.max : Infinity;
    macroParam.value = Math.max(min, Math.min(max, v));
    return;
  }

  // fallback osc (only used when RNBO isn't loaded) — keep this 0..1-ish
  const x = Math.max(0, Math.min(1, (v - 32) / (300 - 32)));
  if (osc && oscGain) {
    oscGain.gain.value = x * 0.18;
    osc.frequency.value = 90 + x * 520;
  }
}

// export function setMacro(v) {

//   const x = clamp01(v);
//   // RNBO param
//   if (macroParam) {
//     macroParam.value = x;
//     return;
//   }
//   // fallback osc mapping
//   if (osc && oscGain) {
//     // Map macro to amplitude + brightness
//     oscGain.gain.value = x * 0.18;
//     osc.frequency.value = 90 + x * 520;
//   }
// }

export function trigger() {
  // RNBO message event (optional): if your patch has an inport named "trig" you can handle it.
  if (device) {
    try {
      // If you created a message inlet called "trig", this will work:
      device.messageEvent?.emit?.("trig", [1]);
    } catch {
      // ignore if not present
    }
  } else {
    // fallback: little pitch pop
    if (osc) osc.frequency.setValueAtTime(440, audioContext.currentTime);
    if (osc) osc.frequency.exponentialRampToValueAtTime(110, audioContext.currentTime + 0.08);
  }
}

function clamp01(x) { return Math.max(0, Math.min(1, x)); }
