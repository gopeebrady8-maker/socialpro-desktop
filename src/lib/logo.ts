/** Brand logos live in the private "logos" bucket; the app shows them through short-lived signed links. */
import { useEffect, useState } from 'react';
import { supabase } from './supabase';

const cache = new Map<string, { url: string; until: number }>();

export function useLogoUrl(path: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(() => (path ? cache.get(path)?.url ?? null : null));
  useEffect(() => {
    if (!path || !supabase) { setUrl(null); return; }
    const hit = cache.get(path);
    if (hit && hit.until > Date.now()) { setUrl(hit.url); return; }
    let live = true;
    void supabase.storage.from('logos').createSignedUrl(path, 60 * 60 * 24).then(({ data }) => {
      if (!data?.signedUrl || !live) return;
      cache.set(path, { url: data.signedUrl, until: Date.now() + 60 * 60 * 23 * 1000 });
      setUrl(data.signedUrl);
    });
    return () => { live = false; };
  }, [path]);
  return url;
}

const TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

/** Upload a logo for a brand and return its storage path. PNG, JPG or WebP, up to 5 MB. */
export async function uploadLogo(brandId: string, file: File): Promise<string> {
  if (!supabase) throw new Error('Sign in to upload a logo.');
  const ext = TYPES[file.type];
  if (!ext) throw new Error('Please choose a PNG, JPG or WebP image.');
  if (file.size > 5 * 1024 * 1024) throw new Error('That image is over 5 MB. Please choose a smaller one.');
  const path = `${brandId}/logo-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from('logos').upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(error.message);
  return path;
}

export async function removeLogo(path: string) {
  if (supabase) await supabase.storage.from('logos').remove([path]);
  cache.delete(path);
}
