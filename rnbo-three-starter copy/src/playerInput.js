export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = Object.create(null);
    this.yaw = 0;
    this.pitch = 0;
    this._trigger = false;

    // Keyboard
    window.addEventListener("keydown", (e) => {
      this.keys[e.code] = true;
      if (e.code === "Space") this._trigger = true;
    });
    window.addEventListener("keyup", (e) => {
      this.keys[e.code] = false;
    });

    // Mouse follow (no click-to-drag)
    // We track deltas as the mouse moves over the canvas.
    let lastX = null;
    let lastY = null;

    canvas.addEventListener("pointerenter", (e) => {
      lastX = e.clientX;
      lastY = e.clientY;
    });

    canvas.addEventListener("pointerleave", () => {
      lastX = null;
      lastY = null;
    });

    canvas.addEventListener("pointermove", (e) => {
      // If we don't have a previous point yet, initialize and return
      if (lastX === null || lastY === null) {
        lastX = e.clientX;
        lastY = e.clientY;
        return;
      }

      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;

      // Horizontal: move mouse right -> rotate camera right
      this.yaw -= dx * 0.005;

      // Vertical: INVERTED so mouse up looks up, mouse down looks down
      this.pitch += dy * 0.005;

      const lim = Math.PI * 0.32;
      this.pitch = Math.max(-lim, Math.min(lim, this.pitch));
    });
  }

  consumeTrigger() {
    const t = this._trigger;
    this._trigger = false;
    return t;
  }
}
