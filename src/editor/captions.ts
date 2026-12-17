/** Captions: auto captions from speech, splitting into short lines, and SRT import/export. */
import { supabase } from '@/lib/supabase';
import { DEMO_MODE } from '@/lib/env';
import { uid, type Caption } from './types';

export interface Word { word: string; start: number; end: number }

/** Group words into short caption lines (social style: a few words at a time). */
export function chunkWords(words: Word[], maxWords = 4, maxGap = 0.6): Caption[] {
  const out: Caption[] = [];
  let cur: Word[] = [];
  const flush = () => {
    if (!cur.length) return;
    out.push({ id: uid(), start: cur[0].start, end: cur[cur.length - 1].end, text: cur.map((w) => w.word.trim()).join(' ') });
    cur = [];
  };
  for (const w of words) {
    const prev = cur[cur.length - 1];
    if (cur.length >= maxWords || (prev && w.start - prev.end > maxGap) || (prev && /[.!?]$/.test(prev.word.trim()))) flush();
    cur.push(w);
  }
  flush();
  // Keep each caption on screen until the next one starts (no flicker), but never longer than +0.6s.
  for (let i = 0; i < out.length; i++) {
    const next = out[i + 1];
    out[i].end = next ? Math.min(next.start, out[i].end + 0.6) : out[i].end + 0.4;
  }
  return out;
}

/** Send the clips' sound to the transcription function; returns timed words. */
export async function transcribe(audio: Uint8Array, language?: string): Promise<Word[]> {
  if (DEMO_MODE || !supabase) throw new Error('Auto captions need your SocialPro account to be online.');
  const form = new FormData();
  form.append('file', new Blob([audio], { type: 'audio/mpeg' }), 'speech.mp3');
  if (language) form.append('language', language);
  const { data, error } = await supabase.functions.invoke('transcribe', { body: form });
  if (error) throw new Error(error.message || 'Auto captions failed.');
  if (!data?.words?.length) throw new Error('No speech found in your clips.');
  return data.words as Word[];
}

const ts = (s: number) => {
  const ms = Math.round(s * 1000);
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), sec = Math.floor((ms % 60000) / 1000), r = ms % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(r).padStart(3, '0')}`;
};
const parseTs = (t: string) => {
  const m = /(\d+):(\d+):(\d+)[,.](\d+)/.exec(t.trim());
  return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000 : 0;
};

export function toSrt(caps: Caption[]): string {
  return caps.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${c.text}\n`).join('\n');
}

export function fromSrt(text: string): Caption[] {
  return text.replace(/\r/g, '').split(/\n\s*\n/).map((block) => {
    const lines = block.trim().split('\n');
    const timeLine = lines.find((l) => l.includes('-->'));
    if (!timeLine) return null;
    const [a, b] = timeLine.split('-->');
    const textLines = lines.slice(lines.indexOf(timeLine) + 1);
    return { id: uid(), start: parseTs(a), end: parseTs(b), text: textLines.join(' ').trim() };
  }).filter((c): c is Caption => !!c && !!c.text);
}
