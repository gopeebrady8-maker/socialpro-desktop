/** Desktop integrations. Everything degrades gracefully when running in a normal browser (npm run dev). */
import { isTauri } from './env';
import { supabase } from './supabase';

/** Save a file to the user's Downloads folder (desktop) or trigger a browser download. Returns where it went. */
export async function saveFile(filename: string, data: Blob | string): Promise<string> {
  const blob = typeof data === 'string' ? new Blob([data], { type: 'text/plain;charset=utf-8' }) : data;
  if (isTauri) {
    const { writeFile, BaseDirectory } = await import('@tauri-apps/plugin-fs');
    await writeFile(filename, new Uint8Array(await blob.arrayBuffer()), { baseDir: BaseDirectory.Download });
    return `Downloads/${filename}`;
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return filename;
}

export async function copyText(text: string) {
  await navigator.clipboard.writeText(text);
}

/** "Copy caption + download media" in one click. */
export async function copyAndDownload(caption: string, mediaPaths: string[]): Promise<string[]> {
  await copyText(caption);
  const saved: string[] = [];
  if (!supabase) return saved;
  for (const path of mediaPaths) {
    const { data, error } = await supabase.storage.from('media').download(path);
    if (error || !data) continue;
    saved.push(await saveFile(path.split('/').pop() || 'media', data));
  }
  return saved;
}

export async function notify(title: string, body: string) {
  if (isTauri) {
    const n = await import('@tauri-apps/plugin-notification');
    let ok = await n.isPermissionGranted();
    if (!ok) ok = (await n.requestPermission()) === 'granted';
    if (ok) n.sendNotification({ title, body });
    return;
  }
  if ('Notification' in window) {
    if (Notification.permission === 'default') await Notification.requestPermission();
    if (Notification.permission === 'granted') new Notification(title, { body });
  }
}

export async function openExternal(url: string) {
  if (isTauri) {
    const { openUrl } = await import('@tauri-apps/plugin-opener');
    await openUrl(url);
  } else {
    window.open(url, '_blank', 'noopener');
  }
}

/** Listen for socialpro:// links (Google sign-in return, social account connected). */
export async function onDeepLink(handler: (url: string) => void): Promise<() => void> {
  if (!isTauri) return () => {};
  const { onOpenUrl, getCurrent } = await import('@tauri-apps/plugin-deep-link');
  const first = await getCurrent();
  first?.forEach(handler);
  return onOpenUrl((urls) => urls.forEach(handler));
}

/** Check for a new version on start-up; download and restart when the user agrees. */
export async function checkForUpdates(ask: (version: string) => Promise<boolean>) {
  if (!isTauri) return;
  try {
    const { check } = await import('@tauri-apps/plugin-updater');
    const update = await check();
    if (update && (await ask(update.version))) {
      await update.downloadAndInstall();
      const { relaunch } = await import('@tauri-apps/plugin-process');
      await relaunch();
    }
  } catch (e) {
    console.info('Update check skipped:', e);
  }
}

export async function windowControls() {
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  const w = getCurrentWindow();
  return { minimize: () => w.minimize(), toggleMaximize: () => w.toggleMaximize(), close: () => w.close() };
}
