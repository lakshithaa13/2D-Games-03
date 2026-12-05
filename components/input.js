/**
 * Input controller for keyboard and pointer (mouse/touch) events.
 * Maps pointer coordinates into the logical canvas space.
 */
export class InputController {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{ width: number, height: number }} logicalSize
   */
  constructor(canvas, logicalSize) {
    this.canvas = canvas;
    this.logicalSize = logicalSize;
    this.keys = new Set();
    this.pointer = {
      active: false,
      x: logicalSize.width / 2,
      y: logicalSize.height / 2,
    };

    this._handlers = {};
    this._bindEvents();
  }

  /**
   * Register one-shot action callbacks (shift, pulse, pause).
   * @param {{ onShiftFacet?: (indexOrDelta: number, absolute?: boolean) => void, onPulse?: () => void, onPause?: () => void }} handlers
   */
  setActionHandlers(handlers) {
    this._handlers = handlers;
  }

  _bindEvents() {
    this._onKeyDown = (event) => {
      const code = event.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        event.preventDefault();
      }

      if (!event.repeat) {
        if (code === 'Digit1') this._handlers.onShiftFacet?.(0, true);
        if (code === 'Digit2') this._handlers.onShiftFacet?.(1, true);
        if (code === 'Digit3') this._handlers.onShiftFacet?.(2, true);
        if (code === 'KeyQ') this._handlers.onShiftFacet?.(-1, false);
        if (code === 'KeyE') this._handlers.onShiftFacet?.(1, false);
        if (code === 'Space') this._handlers.onPulse?.();
        if (code === 'KeyP' || code === 'Escape') this._handlers.onPause?.();
      }

      this.keys.add(code);
      if (this._isMovementKey(code)) {
        this.pointer.active = false;
      }
    };

    this._onKeyUp = (event) => {
      this.keys.delete(event.code);
    };

    this._onPointerMove = (event) => {
      const coords = this._toLogicalCoords(event.clientX, event.clientY);
      this.pointer.x = coords.x;
      this.pointer.y = coords.y;
    };

    this._onPointerDown = (event) => {
      const coords = this._toLogicalCoords(event.clientX, event.clientY);
      this.pointer.x = coords.x;
      this.pointer.y = coords.y;
      this.pointer.active = true;

      if (event.button === 2) {
        this._handlers.onShiftFacet?.(1, false);
      }
    };

    this._onContextMenu = (event) => {
      event.preventDefault();
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    this.canvas.addEventListener('contextmenu', this._onContextMenu);
  }

  _isMovementKey(code) {
    return [
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
    ].includes(code);
  }

  _toLogicalCoords(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.logicalSize.width / (rect.width || 1);
    const scaleY = this.logicalSize.height / (rect.height || 1);
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  /**
   * Returns normalized movement vector from keyboard input.
   * @returns {{ x: number, y: number }}
   */
  getMoveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;

    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('contextmenu', this._onContextMenu);
  }
}
