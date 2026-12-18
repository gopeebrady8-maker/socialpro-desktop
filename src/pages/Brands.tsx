import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ImagePlus, Plus, Trash2, X } from 'lucide-react';
import type { Brand, Member, Voice } from '@shared/types';
import { useApp } from '@/context/app';
import { supabase } from '@/lib/supabase';
import { callFn } from '@/lib/api';
import { DEMO_MODE } from '@/lib/env';
import { COUNTRIES } from '@shared/moments';
import { BrandMark } from '@/components/BrandMark';
import { removeLogo, uploadLogo } from '@/lib/logo';

/** Best guess at the user's country from the computer's language setting (e.g. en-GB → GB). */
const guessCountry = () => {
  const region = (navigator.language.split('-')[1] ?? '').toUpperCase();
  return COUNTRIES.some((c) => c.code === region && region) ? region : null;
};
import { Accent, Button, Card, cx, Field, H1, H2, Input, Modal, Pill, Select, Textarea } from '@/components/ui';

const VOICES: Voice[] = ['friendly', 'professional', 'playful', 'bold'];

export default function Brands() {
  const { brands, brand, setBrandId, brandsApi, plan, toast, user } = useApp();
  const [params, setParams] = useSearchParams();
  const [form, setForm] = useState<Brand | null>(brand);
  const [word, setWord] = useState('');
  const [members, setMembers] = useState<Member[]>([]);
  const [invite, setInvite] = useState(false);
  const [adding, setAdding] = useState(params.get('new') === '1');
  const [logoBusy, setLogoBusy] = useState(false);
  useEffect(() => setForm(brand), [brand]);
  useEffect(() => {
    if (!brand || DEMO_MODE || !supabase) { setMembers(brand ? [{ brand_id: brand.id, user_id: user!.id, role: 'owner', profile: { full_name: 'You' } }] : []); return; }
    void supabase.from('brand_members').select('brand_id,user_id,role,profile:profiles(full_name)').eq('brand_id', brand.id).then(({ data }) => setMembers((data as unknown as Member[]) ?? []));
  }, [brand, user]);
  const own = brands.filter((b) => !b.is_demo).length;

  if (!form) return <H1>Brands</H1>;
  const up = <K extends keyof Brand>(k: K, v: Brand[K]) => setForm({ ...form, [k]: v });
  const save = async () => {
    const { id, owner_id: _o, created_at: _c, is_demo: _d, ...patch } = form;
    let site = (patch.website ?? '').trim();
    if (site && !/^https?:\/\//i.test(site)) site = 'https://' + site;
    if (site) { try { new URL(site); } catch { toast('That website link doesn’t look right.', 'error'); return; } }
    try { await brandsApi.update(id, { ...patch, website: site || null }); up('website', site || null); toast('Brand saved'); } catch (e) { toast((e as Error).message, 'error'); }
  };
  const pickLogo = async (file: File | undefined) => {
    if (!file) return;
    setLogoBusy(true);
    try {
      const old = form.logo_path;
      const path = await uploadLogo(form.id, file);
      await brandsApi.update(form.id, { logo_path: path });
      setForm({ ...form, logo_path: path });
      if (old) void removeLogo(old);
      toast('Logo updated');
    } catch (e) { toast((e as Error).message, 'error'); }
    setLogoBusy(false);
  };
  const dropLogo = async () => {
    if (!form.logo_path) return;
    const old = form.logo_path;
    await brandsApi.update(form.id, { logo_path: null });
    setForm({ ...form, logo_path: null });
    void removeLogo(old);
    toast('Logo removed');
  };

  return (
    <div className="flex flex-col gap-[22px]">
      <div className="flex flex-wrap items-end justify-between gap-4"><H1>Every brand,<br />its own <Accent>voice.</Accent></H1>
        <span className="text-sm text-mute">{own} of {plan.max_brands} brand{plan.max_brands > 1 ? 's' : ''} on {plan.name}</span></div>
      <div className="flex flex-wrap items-start gap-5">
        <aside className="flex min-w-0 flex-[1_1_260px] flex-col gap-2.5">
          {brands.map((b) => (
            <button key={b.id} type="button" onClick={() => setBrandId(b.id)} className={cx('flex items-center gap-3 rounded-[22px] p-4 text-left', b.id === brand?.id ? 'bg-ink text-paper' : 'border border-edge bg-card')}>
              <BrandMark brand={b} className="h-11 w-11 rounded-[14px] text-sm" />
              <span><span className="block font-semibold">{b.name}</span><span className="text-xs opacity-65">{b.is_demo ? 'Demo brand' : b.industry ?? 'Brand'}</span></span>
            </button>
          ))}
          <button type="button" onClick={() => setAdding(true)} className="flex min-h-[76px] items-center justify-center gap-2 rounded-[22px] border-[1.5px] border-dashed border-edge text-sm font-semibold text-mute"><Plus className="h-4 w-4" />Add a brand</button>
        </aside>
        <section className="flex min-w-0 flex-[3_1_640px] flex-col gap-4">
          <Card className="grid grid-cols-2 gap-4">
            <div className="col-span-2"><H2>Brand profile</H2><p className="mt-1 text-[13px] text-mute">The AI uses this for everything it writes for this brand.</p></div>
            <div className="col-span-2 flex flex-wrap items-center gap-4 rounded-[20px] bg-tint p-4">
              <BrandMark brand={form} className="h-20 w-20 rounded-[22px] text-2xl shadow-card" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">Logo</div>
                <div className="text-xs text-mute">PNG, JPG or WebP, up to 5 MB. A square image works best.</div>
              </div>
              <label className={cx('inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-fg px-4 text-sm font-semibold text-bg hover:opacity-90', logoBusy && 'pointer-events-none opacity-60')}>
                <ImagePlus className="h-4 w-4" />{logoBusy ? 'Uploading…' : form.logo_path ? 'Change logo' : 'Upload logo'}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { void pickLogo(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
              {form.logo_path && <Button variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={dropLogo}>Remove</Button>}
            </div>
            <Field label="Business name"><Input value={form.name} onChange={(e) => up('name', e.target.value)} /></Field>
            <Field label="Industry"><Input value={form.industry ?? ''} onChange={(e) => up('industry', e.target.value)} /></Field>
            <Field label="Website"><Input type="url" inputMode="url" value={form.website ?? ''} onChange={(e) => up('website', e.target.value)} placeholder="e.g. btdesign.co.za" /></Field>
            <Field label="Location"><Input value={form.location ?? ''} onChange={(e) => up('location', e.target.value)} placeholder="e.g. Austin, Texas" /></Field>
            <Field label="Country (for local dates)"><Select value={form.country ?? ''} onChange={(e) => up('country', e.target.value || null)}>{COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</Select></Field>
            <Field label="Target audience"><Input value={form.target_audience ?? ''} onChange={(e) => up('target_audience', e.target.value)} /></Field>
            <div className="col-span-2 flex flex-col gap-2"><span className="text-xs font-semibold text-mute">Brand voice</span>
              <div className="flex flex-wrap gap-2">{VOICES.map((v) => <Pill key={v} active={form.voice === v} onClick={() => up('voice', v)} className="capitalize">{v}</Pill>)}</div></div>
            <div className="flex flex-col gap-2"><span className="text-xs font-semibold text-mute">Brand colours</span>
              <div className="flex flex-wrap gap-2">
                {form.colours.map((c, i) => (
                  <label key={i} className="relative h-11 w-11 cursor-pointer overflow-hidden rounded-xl border border-edge" style={{ background: c }} title={c}>
                    <input type="color" value={c} onChange={(e) => up('colours', form.colours.map((x, k) => (k === i ? e.target.value : x)))} className="absolute inset-0 opacity-0" aria-label={`Colour ${i + 1}`} />
                  </label>
                ))}
                <button type="button" aria-label="Add colour" onClick={() => up('colours', [...form.colours, '#888888'])} className="grid h-11 w-11 place-items-center rounded-xl border-[1.5px] border-dashed border-edge text-mute"><Plus className="h-4 w-4" /></button>
              </div></div>
            <Field label="Products and services"><Textarea rows={2} value={form.products ?? ''} onChange={(e) => up('products', e.target.value)} /></Field>
            <div className="col-span-2 flex flex-col gap-2"><span className="text-xs font-semibold text-mute">Words to avoid</span>
              <div className="flex flex-wrap gap-2">
                {form.words_to_avoid.map((w) => (
                  <button key={w} type="button" aria-label={`Remove ${w}`} onClick={() => up('words_to_avoid', form.words_to_avoid.filter((x) => x !== w))} className="flex min-h-9 items-center gap-1.5 rounded-full bg-amber/25 px-3 text-[13px] font-semibold">{w}<X className="h-3 w-3" /></button>
                ))}
                <form onSubmit={(e) => { e.preventDefault(); if (word.trim()) { up('words_to_avoid', [...new Set([...form.words_to_avoid, word.trim()])]); setWord(''); } }}>
                  <input value={word} onChange={(e) => setWord(e.target.value)} placeholder="Type a word…" aria-label="Add a word to avoid" className="min-h-9 rounded-full border border-dashed border-edge bg-transparent px-3 text-[13px] focus:outline-none" />
                </form>
              </div></div>
            <div className="col-span-2 flex justify-end"><Button variant="dark" onClick={save}>Save brand</Button></div>
          </Card>
          <Card>
            <div className="mb-2.5 flex items-baseline justify-between"><H2>Team on this brand</H2><Button variant="primary" size="sm" onClick={() => setInvite(true)} disabled={!plan.team_members}>{plan.team_members ? 'Invite member' : 'Team members: Agency plan'}</Button></div>
            {members.map((m) => (
              <div key={m.user_id} className="flex items-center gap-3 border-t border-edge py-3">
                <span className="grid h-[38px] w-[38px] place-items-center rounded-full bg-fg text-[13px] font-bold text-bg">{(m.profile?.full_name ?? '?').slice(0, 2).toUpperCase()}</span>
                <div className="flex-1 text-sm font-semibold">{m.user_id === user?.id ? 'You' : m.profile?.full_name ?? 'Team member'}</div>
                <span className="rounded-full bg-tint px-3 py-1.5 text-xs font-semibold capitalize">{m.role}</span>
              </div>
            ))}
            <p className="mt-2 text-xs text-mute">Owners manage billing and members. Editors create and approve posts. Viewers can comment.</p>
          </Card>
        </section>
      </div>

      <InviteModal open={invite} onClose={() => setInvite(false)} brandId={form.id} />
      <AddBrand open={adding} onClose={() => { setAdding(false); setParams({}); }} />
    </div>
  );
}

function InviteModal({ open, onClose, brandId }: { open: boolean; onClose: () => void; brandId: string }) {
  const { toast } = useApp();
  const [email, setEmail] = useState(''); const [role, setRole] = useState('editor'); const [busy, setBusy] = useState(false);
  return (
    <Modal open={open} onClose={onClose} title="Invite a team member">
      <div className="flex flex-col gap-3.5">
        <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Role"><Select value={role} onChange={(e) => setRole(e.target.value)}><option value="editor">Editor: create and approve posts</option><option value="viewer">Viewer: read and comment</option></Select></Field>
        <div className="flex justify-end gap-2"><Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={busy} disabled={!email.includes('@')} onClick={async () => { setBusy(true); try { await callFn('send-invite', { brand_id: brandId, email, role }); toast('Invite sent'); onClose(); } catch (e) { toast((e as Error).message, 'error'); } setBusy(false); }}>Send invite</Button></div>
      </div>
    </Modal>
  );
}

function AddBrand({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { brandsApi, setBrandId, toast, user } = useApp();
  const [name, setName] = useState(''); const [industry, setIndustry] = useState(''); const [busy, setBusy] = useState(false);
  return (
    <Modal open={open} onClose={onClose} title="Add a brand">
      <div className="flex flex-col gap-3.5">
        <Field label="Business name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Industry"><Input value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="e.g. Hair salon" /></Field>
        <div className="flex justify-end gap-2"><Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" loading={busy} disabled={!name.trim()} onClick={async () => {
            setBusy(true);
            try {
              const b = await brandsApi.insert({ name: name.trim(), industry, owner_id: user!.id, voice: 'friendly', colours: [], words_to_avoid: [], is_demo: false, logo_path: null, location: null, country: guessCountry(), target_audience: null, products: null, website: null });
              setBrandId(b.id); toast('Brand added'); onClose();
            } catch (e) { toast(String((e as Error).message).replace(/^BRAND_LIMIT: /, ''), 'error'); }
            setBusy(false);
          }}>Add brand</Button></div>
      </div>
    </Modal>
  );
}
