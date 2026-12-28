import type { Body } from './core/body.ts';
import type { CoatId } from './core/coats.ts';
import type { MotionId } from './core/motions.ts';
import type { FurId } from './core/shape.ts';
import { FILL, describe, mountCat, type CatView } from './dom/mount.ts';

const TEXT = ['code', 'coat', 'fur', 'motion', 'eyes', 'outline', 'sakura-ear', 'tail', 'ears', 'age', 'exclude', 'roam'], NUMBER = ['seed', 'width', 'scale', 'speed', 'fps', 'auto-seed'], FLAG = ['flip', 'paused', 'once', 'no-effects', 'auto'];

// lets the module load during server rendering, where there is no HTMLElement
const Base = (globalThis.HTMLElement ?? class {}) as typeof HTMLElement;

/**
 * <nyan-pix coat="calico" motion="yawn"></nyan-pix>
 * Attributes: code coat fur motion seed eyes outline ("none" removes it) width scale speed fps sakura-ear tail ears age flip paused once no-effects auto auto-seed roam exclude.
 * eyes takes one colour, or two for odd eyes: "left right". sakura-ear is "left" or "right".
 * coat fur motion seed eyes tail ears age sakura-ear also take "random"; currentCode is the code of the cat that came out.
 * roam is the room to walk around in, in CSS pixels, or "fill" for all the width there is; it turns auto on (auto="false" keeps one motion). exclude lists motions auto never picks: "hiss threaten".
 * Fires "error" if the canvas cannot be drawn on.
 * With `once`, fires "motionend" when the motion is over. aria-label overrides the default name.
 */
export class NyanPixElement extends Base {
  static observedAttributes = [...TEXT, ...NUMBER, ...FLAG, 'aria-label'];
  #cat: ReturnType<typeof mountCat> | undefined;
  #canvas: HTMLCanvasElement | undefined;
  #queued = false;

  #view(): CatView {
    const text = (name: string) => this.getAttribute(name)?.trim() || undefined;
    const num = (name: string) => {
      const raw = text(name);
      if (raw === undefined) return undefined;
      const n = Number(raw);
      return Number.isFinite(n) ? n : undefined;
    };
    const { tail, ears, age } = Object.fromEntries(['tail', 'ears', 'age'].map((n) => [n, text(n)])) as Partial<Body>;
    const outline = text('outline'), [left, right] = text('eyes')?.split(/\s+/) ?? [];
    return {
      code: text('code'), coat: text('coat') as CoatId, fur: text('fur') as FurId, motion: text('motion') as MotionId, eyes: right ? { left: left!, right } : left,
      tail, ears, age, sakuraEar: text('sakura-ear') as CatView['sakuraEar'],
      outline: outline === 'none' ? null : outline, seed: text('seed') === 'random' ? 'random' : num('seed'), width: num('width'), scale: num('scale'), speed: num('speed'), fps: num('fps'),
      flip: this.hasAttribute('flip') || undefined, effects: this.hasAttribute('no-effects') ? false : undefined,
      auto: this.hasAttribute('auto') ? text('auto') !== 'false' : undefined,
      autoSeed: num('auto-seed'), roam: this.getAttribute('roam')?.trim() === 'fill' ? 'fill' : num('roam'), exclude: text('exclude')?.split(/[\s,]+/) as CatView['exclude'],
      onMotionChange: (id) => this.dispatchEvent(new CustomEvent('motionchange', { detail: id })),
      paused: this.hasAttribute('paused'), loop: !this.hasAttribute('once'),
      onError: (error) => this.dispatchEvent(new CustomEvent('error', { detail: error })),
      onMotionEnd: () => this.dispatchEvent(new Event('motionend')),
    };
  }

  #apply() {
    const view = this.#view(), info = describe(view), scale = view.scale && view.scale > 0 ? view.scale : 4, canvas = this.#canvas!;
    canvas.style.cssText = `display:block;width:${info.width * scale}px;height:${info.height * scale}px;max-width:100%;object-fit:contain;image-rendering:pixelated`;
    if (view.roam === 'fill') Object.assign(canvas.style, FILL);
    const name = this.getAttribute('aria-label') ?? info.label;
    if (name) {
      canvas.removeAttribute('aria-hidden');
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', name);
    } else {
      canvas.removeAttribute('role');
      canvas.removeAttribute('aria-label');
      canvas.setAttribute('aria-hidden', 'true');
    }
    if (this.#cat) this.#cat.update(view); else this.#cat = mountCat(canvas, view);
  }

  get currentCode(): string | undefined { return this.#cat?.code(); }

  connectedCallback() {
    if (!this.#canvas) {
      const root = this.attachShadow({ mode: 'open' }), style = document.createElement('style');
      style.textContent = ':host{display:inline-block}:host([roam=fill]){display:block}:host([hidden]){display:none}';
      root.append(style, (this.#canvas = document.createElement('canvas')));
    }
    this.#apply();
  }
  disconnectedCallback() { this.#cat?.destroy(); this.#cat = undefined; }
  /** several attributes set together redraw once */
  attributeChangedCallback() {
    if (!this.#cat || this.#queued) return;
    this.#queued = true;
    queueMicrotask(() => { this.#queued = false; if (this.#cat) this.#apply(); });
  }
}

if (globalThis.customElements && !customElements.get('nyan-pix')) customElements.define('nyan-pix', NyanPixElement);
