/** Importing media into the editor and reading its length/size. Works in the desktop app and in a browser. */
import { isTauri } from '@/lib/env';

export const VIDEO_EXT = ['mp4', 'mov', 'm4v', 'webm', 'mkv', 'avi'];
export const IMAGE_EXT = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'gif'];
export const AUDIO_EXT = ['mp3', 'm4a', 'aac', 'wav', 'ogg', 'flac'];

export type Kind = 'video' | 'image' | 'audio';
export interface Imported { kind: Kind; src: string; name: string; duration: number; width?: number; height?: number }

const ext = (name: string) => name.split('.').pop()?.toLowerCase() ?? '';
export function kindOf(name: string, mime = ''): Kind | null {
  const e = ext(name);
  if (mime.startsWith('video/') || VIDEO_EXT.includes(e)) return 'video';
  if (mime.startsWith('image/') || IMAGE_EXT.includes(e)) return 'image';
  if (mime.startsWith('audio/') || AUDIO_EXT.includes(e)) return 'audio';
  return null;
}

let convert: ((p: string) => string) | null = null;
/** URL the webview can play for a stored source (file path on desktop, blob: URL in a browser). */
export function mediaUrl(src: string): string {
  if (!isTauri || src.startsWith('blob:') || src.startsWith('http') || src.startsWith('data:')) return src;
  return convert ? convert(src) : src;
}
export async function initMedia() {
  if (isTauri && !convert) {
    const { convertFileSrc } = await import('@tauri-apps/api/core');
    convert = convertFileSrc;
  }
}

export function probe(kind: Kind, url: string): Promise<{ duration: number; width?: number; height?: number }> {
  return new Promise((resolve) => {
    if (kind === 'image') {
      const img = new Image();
      img.onload = () => resolve({ duration: 0, width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => resolve({ duration: 0 });
      img.src = url;
      return;
    }
    const el = document.createElement(kind === 'video' ? 'video' : 'audio');
    el.preload = 'metadata';
    const done = () => resolve({ duration: isFinite(el.duration) ? el.duration : 0, width: (el as HTMLVideoElement).videoWidth, height: (el as HTMLVideoElement).videoHeight });
    el.onloadedmetadata = done;
    el.onerror = () => resolve({ duration: 0 });
    setTimeout(done, 8000);
    el.src = url;
  });
}

/** Ask the user for files. Desktop: native picker (keeps real file paths). Browser: file input. */
export async function pickMedia(accept: Kind[]): Promise<Imported[]> {
  const exts = accept.flatMap((k) => (k === 'video' ? VIDEO_EXT : k === 'image' ? IMAGE_EXT : AUDIO_EXT));
  if (isTauri) {
    await initMedia();
    const { open } = await import('@tauri-apps/plugin-dialog');
    const picked = await open({ multiple: true, filters: [{ name: 'Media', extensions: exts }] });
    const paths = (Array.isArray(picked) ? picked : picked ? [picked] : []) as string[];
    return fromPaths(paths);
  }
  return new Promise((resolve) => {
    const input = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: exts.map((e) => '.' + e).join(',') });
    input.onchange = async () => resolve(await fromFiles(Array.from(input.files ?? [])));
    input.click();
  });
}

export async function fromPaths(paths: string[]): Promise<Imported[]> {
  await initMedia();
  const out: Imported[] = [];
  for (const p of paths) {
    const name = p.split(/[\\/]/).pop() ?? p;
    const kind = kindOf(name);
    if (!kind) continue;
    const meta = await probe(kind, mediaUrl(p));
    out.push({ kind, src: p, name, ...meta });
  }
  return out;
}

export async function fromFiles(files: File[]): Promise<Imported[]> {
  const out: Imported[] = [];
  for (const f of files) {
    const kind = kindOf(f.name, f.type);
    if (!kind) continue;
    const url = URL.createObjectURL(f);
    const meta = await probe(kind, url);
    out.push({ kind, src: url, name: f.name, ...meta });
  }
  return out;
}
