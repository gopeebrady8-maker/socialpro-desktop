/**
 * Draws a text overlay or caption onto a canvas. The preview and the exported video both use this,
 * so what you see while editing is exactly what ends up in the MP4.
 */
import type { TextStyle } from './types';

const FONT_STACK: Record<string, string> = {
  'Inter Tight': '"Inter Tight", Inter, system-ui, sans-serif',
  Inter: 'Inter, system-ui, sans-serif',
  'Instrument Serif': '"Instrument Serif", Georgia, serif',
};

export const fontStack = (f: string) => FONT_STACK[f] ?? FONT_STACK.Inter;

/** Fonts offered in the text panel. */
export const FONTS = Object.keys(FONT_STACK);

export interface Box { x: number; y: number; w: number; h: number }

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    const words = para.split(/\s+/).filter(Boolean);
    let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxW && line) { out.push(line); line = w; } else line = test;
    }
    out.push(line);
  }
  return out;
}

/**
 * Draw `text` centred on (cx, cy) of a frame `frameW` wide. Returns the box it covered.
 * `scale` lets the preview draw at a smaller size with identical proportions.
 */
export function drawText(ctx: CanvasRenderingContext2D, text: string, style: TextStyle, frameW: number, cx: number, cy: number, opts: { alpha?: number; scale?: number; maxWidth?: number } = {}): Box {
  const sc = opts.scale ?? 1;
  const px = Math.max(8, (style.size / 100) * frameW) * sc;
  const t = style.uppercase ? text.toUpperCase() : text;
  ctx.save();
  ctx.globalAlpha = opts.alpha ?? 1;
  ctx.font = `${style.weight} ${px}px ${FONT_STACK[style.font] ?? FONT_STACK.Inter}`;
  ctx.textBaseline = 'middle';
  const maxW = (opts.maxWidth ?? frameW * 0.86) * (opts.maxWidth ? 1 : sc);
  const lines = wrap(ctx, t, maxW);
  const lh = px * 1.18;
  const widths = lines.map((l) => ctx.measureText(l).width);
  const blockW = Math.max(...widths, 1);
  const blockH = lh * lines.length;
  const padX = style.bg ? px * 0.45 : 0, padY = style.bg ? px * 0.25 : 0;
  const left = style.align === 'left' ? cx - blockW / 2 : style.align === 'right' ? cx + blockW / 2 : cx;
  ctx.textAlign = style.align;
  const top = cy - blockH / 2;

  if (style.bg) {
    ctx.fillStyle = style.bg;
    lines.forEach((_l, i) => {
      const w = widths[i];
      const x0 = style.align === 'left' ? left : style.align === 'right' ? left - w : left - w / 2;
      roundRect(ctx, x0 - padX, top + i * lh - padY + lh * 0.04, w + padX * 2, lh + padY * 2 - lh * 0.08, px * 0.28);
      ctx.fill();
    });
  }
  if (style.shadow && !style.bg) { ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = px * 0.25; ctx.shadowOffsetY = px * 0.06; }
  lines.forEach((l, i) => {
    const y = top + i * lh + lh / 2;
    if (style.stroke) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = px * 0.16;
      ctx.strokeStyle = style.stroke;
      ctx.strokeText(l, left, y);
      ctx.shadowColor = 'transparent';
    }
    ctx.fillStyle = style.color;
    ctx.fillText(l, left, y);
  });
  ctx.restore();
  return { x: cx - blockW / 2 - padX, y: top - padY, w: blockW + padX * 2, h: blockH + padY * 2 };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, h / 2, w / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/**
 * Render one overlay to a transparent PNG the size of the whole frame (for export).
 * Returns PNG bytes.
 */
export async function renderOverlayPng(text: string, style: TextStyle, w: number, h: number, x: number, y: number): Promise<Uint8Array> {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  // Make sure the font is loaded before drawing (fonts load lazily the first time they're used).
  try { await document.fonts?.load(`${style.weight} 48px ${fontStack(style.font)}`); await document.fonts?.ready; } catch { /* fall back to system font */ }
  drawText(ctx, text, style, w, x * w, y * h);
  const blob: Blob = await new Promise((res) => c.toBlob((b) => res(b!), 'image/png'));
  return new Uint8Array(await blob.arrayBuffer());
}

/** Animation state of an overlay at local time t (seconds since it appeared), for the preview. */
export function animState(anim: string, t: number, dur: number): { alpha: number; dy: number; scale: number } {
  const inT = Math.min(1, t / 0.3), outT = Math.min(1, Math.max(0, (dur - t) / 0.25));
  const ease = (k: number) => 1 - Math.pow(1 - k, 3);
  switch (anim) {
    case 'fade': return { alpha: Math.min(ease(inT), outT), dy: 0, scale: 1 };
    case 'slideup': return { alpha: Math.min(ease(inT), outT), dy: (1 - ease(inT)) * 0.05, scale: 1 };
    case 'pop': return { alpha: Math.min(inT * 2, 1, outT), dy: 0, scale: 0.7 + 0.3 * ease(Math.min(1, t / 0.22)) + (t < 0.22 ? 0 : 0) };
    default: return { alpha: 1, dy: 0, scale: 1 };
  }
}
