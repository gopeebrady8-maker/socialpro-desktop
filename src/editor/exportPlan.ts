/**
 * Turns an editor project into one ffmpeg command (pure function, no I/O, so it can be tested anywhere).
 * Inputs: the clips, then the audio tracks, then one transparent PNG per text overlay/caption.
 */
import { clipLen, combinedAdjust, FILTERS, frameSize, layout, transLen, type EditorProject, type Effect } from './types';

export interface OverlayFile { path: string; start: number; end: number; anim: string }
export interface Plan { args: string[]; duration: number; width: number; height: number }

const n = (x: number, d = 3) => Number(x.toFixed(d)).toString();

function atempo(speed: number): string[] {
  const out: string[] = [];
  let s = speed;
  while (s > 2) { out.push('atempo=2'); s /= 2; }
  while (s < 0.5) { out.push('atempo=0.5'); s /= 0.5; }
  if (Math.abs(s - 1) > 0.001) out.push(`atempo=${n(s, 4)}`);
  return out;
}

/** ffmpeg zoompan expressions matching effectAt() in types.ts (on = output frame number). */
function effectZoom(e: Effect | undefined, frames: number, fps: number): { z: string; x: string; y: string } | null {
  const s = `(on/${fps})`, k = `(on/${Math.max(1, frames)})`;
  const cx = "iw/2-(iw/zoom/2)", cy = "ih/2-(ih/zoom/2)";
  switch (e) {
    case 'zoomin': return { z: `1+0.12*${k}`, x: cx, y: cy };
    case 'zoomout': return { z: `1.12-0.12*${k}`, x: cx, y: cy };
    case 'punch': return { z: `1+0.18*max(0\\,1-${s}/0.35)`, x: cx, y: cy };
    case 'pulse': return { z: `1+0.05*abs(sin(${s}*PI*2))`, x: cx, y: cy };
    case 'shake': return { z: '1.06', x: `${cx}+iw*0.012*sin(${s}*47)`, y: `${cy}+ih*0.012*sin(${s}*59+1)` };
    default: return null;
  }
}

export function buildPlan(p: EditorProject, opts: { overlays: OverlayFile[]; clipHasAudio: boolean[]; overlayHasAudio?: boolean[]; out: string; brandColor?: string }): Plan {
  if (!p.clips.length) throw new Error('Add at least one video or photo to export.');
  const { w: W, h: H } = frameSize(p.aspect, p.quality);
  const fps = p.fps;
  const args: string[] = ['-hide_banner', '-y'];
  const f: string[] = [];
  const lay = layout(p.clips);
  const total = lay[lay.length - 1].end;

  // ---- inputs
  p.clips.forEach((c) => {
    if (c.kind === 'video') args.push('-ss', n(c.in), '-t', n(c.out - c.in), '-i', c.src);
    else args.push('-loop', '1', '-framerate', String(fps), '-t', n(clipLen(c)), '-i', c.src);
  });
  const audioBase = p.clips.length;
  p.audio.forEach((a) => args.push('-ss', n(a.in), '-t', n(a.out - a.in), '-i', a.src));
  const ovBase = audioBase + p.audio.length;
  opts.overlays.forEach((o) => args.push('-loop', '1', '-framerate', String(fps), '-t', n(Math.min(total, o.end) + 0.1), '-i', o.path));
  const pips = (p.overlays ?? []).filter((o) => o.start < total && o.out > o.in);
  const pipBase = ovBase + opts.overlays.length;
  pips.forEach((o) => {
    if (o.kind === 'video') args.push('-ss', n(o.in), '-t', n(o.out - o.in), '-i', o.src);
    else args.push('-loop', '1', '-framerate', String(fps), '-t', n(o.out - o.in), '-i', o.src);
  });

  const bgColor = p.background === 'white' ? 'white' : p.background === 'brand' ? (opts.brandColor ?? '#E11D48').replace('#', '0x') : 'black';

  // ---- each clip: timing, frame, colour
  p.clips.forEach((c, i) => {
    const len = clipLen(c);
    const pre = c.kind === 'video' ? `[${i}:v]setpts=(PTS-STARTPTS)/${n(c.speed, 4)},fps=${fps}` : `[${i}:v]fps=${fps}`;
    const fill = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`;
    const fit = `scale=${W}:${H}:force_original_aspect_ratio=decrease`;
    const a = combinedAdjust(c);
    const tint = FILTERS[c.filter].tint;
    const colour = [
      (a.brightness || a.contrast || a.saturation) ? `eq=brightness=${n(a.brightness * 0.5)}:contrast=${n(1 + a.contrast)}:saturation=${n(1 + a.saturation)}` : '',
      tint ? `colorchannelmixer=rr=${tint[0]}:gg=${tint[1]}:bb=${tint[2]}` : '',
    ].filter(Boolean).join(',');
    let chain: string;
    if (c.fit === 'fill') chain = `${pre},${fill}`;
    else if (p.background === 'blur') {
      f.push(`${pre},split[s${i}a][s${i}b]`);
      f.push(`[s${i}a]${fill},boxblur=40:4,eq=brightness=-0.06[bg${i}]`);
      f.push(`[s${i}b]${fit}[fg${i}]`);
      chain = `[bg${i}][fg${i}]overlay=(W-w)/2:(H-h)/2`;
    } else chain = `${pre},${fit},pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=${bgColor}`;
    const frames = Math.max(1, Math.round(len * fps));
    const fx = effectZoom(c.effect, frames, fps) ?? (c.kind === 'image' && c.kenBurns ? { z: `1+0.08*on/${frames}`, x: 'iw/2-(iw/zoom/2)', y: 'ih/2-(ih/zoom/2)' } : null);
    const kb = fx ? `,scale=${W * 2}:${H * 2},zoompan=z='${fx.z}':x='${fx.x}':y='${fx.y}':d=1:s=${W}x${H}:fps=${fps}` : '';
    f.push(`${chain}${kb}${colour ? ',' + colour : ''},trim=duration=${n(len)},setpts=PTS-STARTPTS,format=yuv420p,setsar=1,settb=AVTB[v${i}]`);

    // audio
    if (c.kind === 'video' && opts.clipHasAudio[i] && !c.muted && c.volume > 0) {
      f.push(`[${i}:a]asetpts=PTS-STARTPTS,${[...atempo(c.speed), `volume=${n(c.volume)}`].join(',')},aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad,atrim=duration=${n(len)}[a${i}]`);
    } else {
      f.push(`anullsrc=channel_layout=stereo:sample_rate=48000,atrim=duration=${n(len)}[a${i}]`);
    }
  });

  // ---- join clips (cuts or transitions)
  let cv = 'v0', ca = 'a0', L = clipLen(p.clips[0]);
  for (let i = 1; i < p.clips.length; i++) {
    const d = transLen(p.clips, i);
    const nv = `jv${i}`, na = `ja${i}`;
    if (d === 0) f.push(`[${cv}][${ca}][v${i}][a${i}]concat=n=2:v=1:a=1[${nv}][${na}]`);
    else {
      f.push(`[${cv}][v${i}]xfade=transition=${p.clips[i].transition.type}:duration=${n(d)}:offset=${n(L - d)}[${nv}]`);
      f.push(`[${ca}][a${i}]acrossfade=d=${n(d)}[${na}]`);
    }
    cv = nv; ca = na; L = L + clipLen(p.clips[i]) - d;
  }

  // ---- picture-in-picture (under the text)
  const pipAudio: string[] = [];
  pips.forEach((o, k) => {
    const idx = pipBase + k;
    const len = o.out - o.in;
    const pw = Math.max(2, Math.round((W * o.w) / 2) * 2);
    const ph = Math.max(2, Math.round(pw / (o.aspect || 1) / 2) * 2);
    const r = Math.round(Math.min(pw, ph) * 0.08);
    const round = o.round && r > 1
      ? `,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(gt(hypot(max(0\\,abs(X-W/2)-(W/2-${r}))\\,max(0\\,abs(Y-H/2)-(H/2-${r})))\\,${r})\\,0\\,alpha(X,Y))'` : '';
    const fadeIn = o.anim === 'none' ? '' : `,fade=t=in:st=0:d=${o.anim === 'pop' ? 0.15 : 0.3}:alpha=1`;
    const op = o.opacity < 1 ? `,colorchannelmixer=aa=${n(o.opacity)}` : '';
    f.push(`[${idx}:v]setpts=PTS-STARTPTS,fps=${fps},scale=${pw}:${ph},format=rgba${round}${op}${fadeIn},trim=duration=${n(len)},setpts=PTS+${n(o.start)}/TB[pip${k}]`);
    const s = n(o.start), e = n(Math.min(o.start + len, L));
    const x = n(o.x * W - pw / 2, 1), y = n(o.y * H - ph / 2, 1);
    f.push(`[${cv}][pip${k}]overlay=x=${x}:y=${y}:enable='between(t,${s},${e})':eof_action=pass[pv${k}]`);
    cv = `pv${k}`;
    if (o.kind === 'video' && !o.muted && o.volume > 0 && opts.overlayHasAudio?.[(p.overlays ?? []).indexOf(o)]) {
      const ms = Math.round(o.start * 1000);
      f.push(`[${idx}:a]asetpts=PTS-STARTPTS,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=${n(o.volume)},atrim=duration=${n(len)},adelay=${ms}|${ms}[pa${k}]`);
      pipAudio.push(`[pa${k}]`);
    }
  });

  // ---- text and captions on top
  opts.overlays.forEach((o, k) => {
    const idx = ovBase + k;
    const s = n(o.start), e = n(Math.min(o.end, L));
    const fadeIn = o.anim === 'none' ? '' : `,fade=t=in:st=${s}:d=${o.anim === 'pop' ? 0.12 : 0.3}:alpha=1`;
    const fadeOut = o.anim === 'none' ? '' : `,fade=t=out:st=${n(Math.max(o.start, Math.min(o.end, L) - 0.25))}:d=0.25:alpha=1`;
    f.push(`[${idx}:v]format=rgba${fadeIn}${fadeOut}[o${k}]`);
    const y = o.anim === 'slideup' ? `y='if(lt(t-${s},0.3),${H}*0.05*(1-(t-${s})/0.3),0)':eval=frame` : 'y=0';
    f.push(`[${cv}][o${k}]overlay=x=0:${y}:enable='between(t,${s},${e})':eof_action=pass[ov${k}]`);
    cv = `ov${k}`;
  });
  f.push(`[${cv}]format=yuv420p[vout]`);

  // ---- music, voice-overs and sound effects
  const music: string[] = [], other: string[] = [];
  p.audio.forEach((a, k) => {
    const len = a.out - a.in;
    const ms = Math.round(a.start * 1000);
    const fades = [a.fadeIn > 0 ? `afade=t=in:d=${n(a.fadeIn)}` : '', a.fadeOut > 0 ? `afade=t=out:st=${n(Math.max(0, len - a.fadeOut))}:d=${n(a.fadeOut)}` : ''].filter(Boolean);
    f.push(`[${audioBase + k}:a]asetpts=PTS-STARTPTS,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=${n(a.volume)}${fades.length ? ',' + fades.join(',') : ''},adelay=${ms}|${ms}[m${k}]`);
    (a.role === 'music' ? music : other).push(`[m${k}]`);
  });
  let mainAudio = `[${ca}]`;
  const mixIns: string[] = [];
  if (music.length) {
    const mus = music.length > 1 ? (f.push(`${music.join('')}amix=inputs=${music.length}:normalize=0:duration=longest[mus]`), '[mus]') : music[0];
    const anyClipSound = p.clips.some((c, i) => c.kind === 'video' && opts.clipHasAudio[i] && !c.muted && c.volume > 0);
    if (p.duckMusic && anyClipSound) {
      f.push(`${mainAudio}asplit=2[mainA][side]`);
      f.push(`${mus}[side]sidechaincompress=threshold=0.04:ratio=6:attack=30:release=400[musd]`);
      mainAudio = '[mainA]';
      mixIns.push('[musd]');
    } else mixIns.push(mus);
  }
  mixIns.push(...other, ...pipAudio);
  if (mixIns.length) f.push(`${mainAudio}${mixIns.join('')}amix=inputs=${mixIns.length + 1}:normalize=0:duration=first,alimiter=limit=0.95[aout]`);
  else f.push(`${mainAudio}anull[aout]`);

  const crf = p.quality === '720p' ? 22 : p.quality === '4k' ? 19 : 20;
  args.push(
    '-filter_complex', f.join(';'),
    '-map', '[vout]', '-map', '[aout]',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-r', String(fps),
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
    '-movflags', '+faststart', '-t', n(L), '-progress', 'pipe:1', '-nostats', opts.out,
  );
  return { args, duration: L, width: W, height: H };
}
