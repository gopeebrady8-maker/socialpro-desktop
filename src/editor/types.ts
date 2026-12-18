/**
 * SocialPro video editor: the project model and the timeline maths.
 * One main video track (clips play one after another, with optional transitions between them),
 * plus text overlays, captions and audio tracks laid on top by start/end time.
 */

export type Aspect = '9:16' | '1:1' | '4:5' | '16:9';
export type Fit = 'fill' | 'fit';
export type Background = 'blur' | 'black' | 'white' | 'brand';
export type TransitionType = 'none' | 'fade' | 'fadeblack' | 'fadewhite' | 'slideleft' | 'slideup' | 'wipeleft' | 'circleopen' | 'zoomin';
export type TextAnim = 'none' | 'fade' | 'slideup' | 'pop';
export type FilterPreset = 'none' | 'vivid' | 'warm' | 'cool' | 'mono' | 'fade' | 'punch' | 'film';
/** Camera-style motion on a clip (CapCut-style). */
export type Effect = 'none' | 'zoomin' | 'zoomout' | 'punch' | 'shake' | 'pulse';

export interface Adjust { brightness: number; contrast: number; saturation: number } // -1…1, 0 = unchanged

export interface Clip {
  id: string;
  kind: 'video' | 'image';
  src: string;          // file path (desktop) or blob: URL (browser preview)
  name: string;
  srcDuration: number;  // length of the source file in seconds (images: 0)
  in: number;           // start inside the source
  out: number;          // end inside the source (images: their on-screen length)
  speed: number;        // 0.25…4
  volume: number;       // 0…2
  muted: boolean;
  fit: Fit;
  filter: FilterPreset;
  adjust: Adjust;
  transition: { type: TransitionType; duration: number }; // into THIS clip from the one before
  kenBurns: boolean;    // slow zoom (images)
  effect?: Effect;      // motion effect
  width?: number; height?: number;
}

export interface TextStyle {
  preset: string;
  font: string;
  size: number;          // % of the frame width
  color: string;
  stroke: string | null;
  bg: string | null;     // box behind the text
  weight: number;
  align: 'left' | 'center' | 'right';
  uppercase: boolean;
  shadow: boolean;
}

export interface TextItem {
  id: string;
  text: string;
  start: number; end: number; // timeline seconds
  x: number; y: number;       // centre position, 0…1 of the frame
  style: TextStyle;
  anim: TextAnim;
}

export interface Caption { id: string; start: number; end: number; text: string }

/** Picture-in-picture: a video, photo or logo laid over the main video. */
export interface OverlayItem {
  id: string;
  kind: 'video' | 'image';
  src: string; name: string;
  srcDuration: number;
  start: number;          // timeline position
  in: number; out: number; // part of the source used (images: 0 … on-screen length)
  x: number; y: number;   // centre, 0…1 of the frame
  w: number;              // width as a share of the frame width (0.05…1)
  aspect: number;         // source width / height
  opacity: number;        // 0…1
  round: boolean;         // rounded corners
  muted: boolean; volume: number;
  anim: TextAnim;
}

export interface AudioItem {
  id: string;
  src: string; name: string;
  srcDuration: number;
  start: number;  // timeline position
  in: number; out: number;
  volume: number;
  fadeIn: number; fadeOut: number;
  role: 'music' | 'voice' | 'sfx';
}

export interface EditorProject {
  id: string;
  name: string;
  aspect: Aspect;
  background: Background;
  clips: Clip[];
  texts: TextItem[];
  captions: Caption[];
  overlays: OverlayItem[];
  captionStyle: TextStyle & { y: number; maxWords: number };
  audio: AudioItem[];
  duckMusic: boolean;        // lower music while clips have their own sound
  quality: '720p' | '1080p' | '4k';
  fps: 24 | 30 | 60;
  cover: number;             // timeline second used as the cover frame
  updatedAt: string;
  createdAt: string;
}

export const ASPECTS: { id: Aspect; label: string; note: string }[] = [
  { id: '9:16', label: '9:16', note: 'Reels, TikTok, Shorts, Stories' },
  { id: '1:1', label: '1:1', note: 'Instagram and Facebook feed' },
  { id: '4:5', label: '4:5', note: 'Instagram portrait feed' },
  { id: '16:9', label: '16:9', note: 'YouTube, X' },
];

export function frameSize(aspect: Aspect, quality: EditorProject['quality']): { w: number; h: number } {
  const short = quality === '720p' ? 720 : quality === '4k' ? 2160 : 1080;
  const [a, b] = aspect.split(':').map(Number);
  const even = (n: number) => Math.round(n / 2) * 2;
  return a >= b ? { w: even((short * a) / b), h: short } : { w: short, h: even((short * b) / a) };
}

export const uid = () => Math.random().toString(36).slice(2, 10);

/** On-screen length of a clip (after trimming and speed). */
export const clipLen = (c: Clip) => Math.max(0.1, (c.out - c.in) / (c.kind === 'video' ? c.speed : 1));

/** Transition length into clip i, limited so it never eats more than half of either clip. */
export function transLen(clips: Clip[], i: number): number {
  if (i === 0) return 0;
  const t = clips[i].transition;
  if (t.type === 'none') return 0;
  return Math.max(0.1, Math.min(t.duration, clipLen(clips[i]) / 2, clipLen(clips[i - 1]) / 2));
}

/** Where each clip starts and ends on the timeline (transitions overlap neighbours). */
export function layout(clips: Clip[]): { start: number; end: number; len: number; overlap: number }[] {
  const out: { start: number; end: number; len: number; overlap: number }[] = [];
  let t = 0;
  clips.forEach((c, i) => {
    const len = clipLen(c), ov = transLen(clips, i);
    const start = Math.max(0, t - ov);
    out.push({ start, end: start + len, len, overlap: ov });
    t = start + len;
  });
  return out;
}

export function projectDuration(p: EditorProject): number {
  const l = layout(p.clips);
  const v = l.length ? l[l.length - 1].end : 0;
  const t = Math.max(0, ...p.texts.map((x) => x.end), ...p.captions.map((x) => x.end));
  const a = Math.max(0, ...p.audio.map((x) => x.start + (x.out - x.in)), ...(p.overlays ?? []).map((o) => o.start + (o.out - o.in)));
  return Math.max(v, p.clips.length ? 0 : Math.max(t, a), 0);
}

/** CSS / ffmpeg values for the colour presets (brightness, contrast, saturation offsets + optional tint). */
export const FILTERS: Record<FilterPreset, { label: string; adjust: Adjust; tint?: [number, number, number] }> = {
  none: { label: 'Original', adjust: { brightness: 0, contrast: 0, saturation: 0 } },
  vivid: { label: 'Vivid', adjust: { brightness: 0.02, contrast: 0.12, saturation: 0.35 } },
  punch: { label: 'Punch', adjust: { brightness: 0, contrast: 0.25, saturation: 0.2 } },
  warm: { label: 'Warm', adjust: { brightness: 0.03, contrast: 0.05, saturation: 0.1 }, tint: [1.08, 1.0, 0.9] },
  cool: { label: 'Cool', adjust: { brightness: 0, contrast: 0.05, saturation: 0.05 }, tint: [0.92, 1.0, 1.1] },
  film: { label: 'Film', adjust: { brightness: 0.02, contrast: -0.08, saturation: -0.15 }, tint: [1.05, 1.0, 0.94] },
  fade: { label: 'Faded', adjust: { brightness: 0.06, contrast: -0.2, saturation: -0.25 } },
  mono: { label: 'Mono', adjust: { brightness: 0, contrast: 0.1, saturation: -1 } },
};

export function combinedAdjust(c: Clip): Adjust {
  const f = FILTERS[c.filter].adjust;
  const clamp = (n: number) => Math.max(-1, Math.min(1, n));
  return { brightness: clamp(f.brightness + c.adjust.brightness), contrast: clamp(f.contrast + c.adjust.contrast), saturation: clamp(f.saturation + c.adjust.saturation) };
}

/** CSS filter string used by the preview (matches the ffmpeg eq filter used on export closely enough). */
export function cssFilter(c: Clip): string {
  const a = combinedAdjust(c);
  const parts = [`brightness(${(1 + a.brightness).toFixed(3)})`, `contrast(${(1 + a.contrast).toFixed(3)})`, `saturate(${(1 + a.saturation).toFixed(3)})`];
  const tint = FILTERS[c.filter].tint;
  if (tint) parts.push(tint[0] > tint[2] ? 'sepia(0.12)' : 'hue-rotate(-8deg)');
  return parts.join(' ');
}

export const TRANSITIONS: { id: TransitionType; label: string }[] = [
  { id: 'none', label: 'Cut' },
  { id: 'fade', label: 'Dissolve' },
  { id: 'fadeblack', label: 'Dip to black' },
  { id: 'fadewhite', label: 'Flash' },
  { id: 'slideleft', label: 'Slide' },
  { id: 'slideup', label: 'Slide up' },
  { id: 'wipeleft', label: 'Wipe' },
  { id: 'circleopen', label: 'Circle' },
  { id: 'zoomin', label: 'Zoom' },
];

export const TEXT_PRESETS: { id: string; label: string; style: TextStyle }[] = [
  { id: 'bold', label: 'Bold', style: { preset: 'bold', font: 'Inter Tight', size: 8, color: '#FFFFFF', stroke: '#0F1012', bg: null, weight: 800, align: 'center', uppercase: false, shadow: true } },
  { id: 'box', label: 'Boxed', style: { preset: 'box', font: 'Inter Tight', size: 6.5, color: '#0F1012', stroke: null, bg: '#FFFFFF', weight: 800, align: 'center', uppercase: false, shadow: false } },
  { id: 'brand', label: 'Brand', style: { preset: 'brand', font: 'Inter Tight', size: 7, color: '#FFFFFF', stroke: null, bg: '#E11D48', weight: 800, align: 'center', uppercase: false, shadow: false } },
  { id: 'loud', label: 'Loud', style: { preset: 'loud', font: 'Inter Tight', size: 10, color: '#F5A524', stroke: '#0F1012', bg: null, weight: 900, align: 'center', uppercase: true, shadow: true } },
  { id: 'clean', label: 'Clean', style: { preset: 'clean', font: 'Inter', size: 5.5, color: '#FFFFFF', stroke: null, bg: null, weight: 600, align: 'center', uppercase: false, shadow: true } },
  { id: 'serif', label: 'Editorial', style: { preset: 'serif', font: 'Instrument Serif', size: 9, color: '#FFFFFF', stroke: null, bg: null, weight: 400, align: 'center', uppercase: false, shadow: true } },
  { id: 'note', label: 'Note', style: { preset: 'note', font: 'Inter', size: 5, color: '#0F1012', stroke: null, bg: '#F5A524', weight: 700, align: 'left', uppercase: false, shadow: false } },
  { id: 'dark', label: 'Dark', style: { preset: 'dark', font: 'Inter Tight', size: 6, color: '#FFFFFF', stroke: null, bg: 'rgba(15,16,18,.78)', weight: 700, align: 'center', uppercase: false, shadow: false } },
];

export const CAPTION_PRESETS = TEXT_PRESETS.filter((p) => ['bold', 'box', 'brand', 'loud', 'dark'].includes(p.id));

export function newProject(name = 'Untitled video'): EditorProject {
  const now = new Date().toISOString();
  return {
    id: uid(), name, aspect: '9:16', background: 'blur', clips: [], texts: [], captions: [], overlays: [],
    captionStyle: { ...TEXT_PRESETS[0].style, size: 6.5, y: 0.72, maxWords: 4 },
    audio: [], duckMusic: true, quality: '1080p', fps: 30, cover: 0, createdAt: now, updatedAt: now,
  };
}

export function newClip(kind: Clip['kind'], src: string, name: string, srcDuration: number, size?: { width: number; height: number }): Clip {
  return {
    id: uid(), kind, src, name, srcDuration, in: 0, out: kind === 'image' ? 4 : srcDuration, speed: 1, volume: 1, muted: false,
    fit: 'fill', filter: 'none', adjust: { brightness: 0, contrast: 0, saturation: 0 }, transition: { type: 'none', duration: 0.5 },
    kenBurns: kind === 'image', effect: 'none', ...size,
  };
}

export function newText(start: number, presetId = 'bold', text = 'Your text'): TextItem {
  const p = TEXT_PRESETS.find((x) => x.id === presetId) ?? TEXT_PRESETS[0];
  return { id: uid(), text, start, end: start + 3, x: 0.5, y: 0.3, style: { ...p.style }, anim: 'pop' };
}

export const fmtTime = (s: number, frac = true) => {
  const m = Math.floor(s / 60), r = s - m * 60;
  return `${m}:${(frac ? r.toFixed(1) : Math.floor(r).toString()).padStart(frac ? 4 : 2, '0')}`;
};

export const EFFECTS: { id: Effect; label: string; note: string }[] = [
  { id: 'none', label: 'None', note: '' },
  { id: 'zoomin', label: 'Zoom in', note: 'Slow push in' },
  { id: 'zoomout', label: 'Zoom out', note: 'Slow pull back' },
  { id: 'punch', label: 'Punch', note: 'Quick zoom hit at the start' },
  { id: 'pulse', label: 'Pulse', note: 'Beat-style bounce' },
  { id: 'shake', label: 'Shake', note: 'Camera shake' },
];

/** Zoom and offset for a motion effect at k (0…1 through the clip) or local time s. Same maths in preview and export. */
export function effectAt(e: Effect | undefined, k: number, s: number): { z: number; dx: number; dy: number } {
  switch (e) {
    case 'zoomin': return { z: 1 + 0.12 * k, dx: 0, dy: 0 };
    case 'zoomout': return { z: 1.12 - 0.12 * k, dx: 0, dy: 0 };
    case 'punch': return { z: 1 + 0.18 * Math.max(0, 1 - s / 0.35), dx: 0, dy: 0 };
    case 'pulse': return { z: 1 + 0.05 * Math.abs(Math.sin(s * Math.PI * 2)), dx: 0, dy: 0 };
    case 'shake': return { z: 1.06, dx: 0.012 * Math.sin(s * 47), dy: 0.012 * Math.sin(s * 59 + 1) };
    default: return { z: 1, dx: 0, dy: 0 };
  }
}

export function newOverlay(kind: OverlayItem['kind'], src: string, name: string, srcDuration: number, start: number, aspect: number, opts: Partial<OverlayItem> = {}): OverlayItem {
  return {
    id: uid(), kind, src, name, srcDuration, start, in: 0, out: kind === 'image' ? 4 : Math.max(0.5, srcDuration),
    x: 0.72, y: 0.28, w: 0.4, aspect: aspect || 1, opacity: 1, round: true, muted: false, volume: 1, anim: 'pop', ...opts,
  };
}

/** Projects saved by older versions miss newer fields. */
export function normalise(p: EditorProject): EditorProject {
  return { ...p, overlays: p.overlays ?? [], clips: p.clips.map((c) => ({ ...c, effect: c.effect ?? 'none' })) };
}

/** Emoji stickers offered in the Text panel. */
export const STICKERS = ['🔥', '😂', '😍', '🤯', '👀', '💯', '✨', '🎉', '❤️', '👏', '🙌', '👇', '👉', '✅', '❌', '⭐', '💸', '📍', '🚀', '😎', '🤔', '😭', '🍕', '☕'];
