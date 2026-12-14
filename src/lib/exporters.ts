/** CSV + PDF exports (calendar for clients, monthly report with the brand logo). */
import { format } from 'date-fns';
import type { Brand, Post, PostResult, Video } from '@shared/types';
import { PLATFORMS } from '@shared/platforms';
import { saveFile } from './desktop';
import btLogo from '@/assets/bt-logo-cherry.png';

const csvCell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function exportCalendarCsv(brand: Brand, posts: Post[]) {
  const head = ['Date', 'Time', 'Platform', 'Title', 'Status', 'Type', 'Caption', 'Hashtags'];
  const rows = posts.filter((p) => p.scheduled_at).sort((a, b) => a.scheduled_at!.localeCompare(b.scheduled_at!)).map((p) => [
    format(new Date(p.scheduled_at!), 'yyyy-MM-dd'), format(new Date(p.scheduled_at!), 'HH:mm'), PLATFORMS[p.platform].label,
    p.title, p.status, p.post_type ?? '', p.caption, p.hashtags.join(' '),
  ]);
  const csv = [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
  return saveFile(`${slug(brand.name)}-calendar-${format(new Date(), 'yyyy-MM-dd')}.csv`, '﻿' + csv);
}

async function imageData(src: string): Promise<string> {
  const blob = await (await fetch(src)).blob();
  return new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsDataURL(blob); });
}

async function pdfBase(title: string, subtitle: string, brandLogo?: string | null) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  doc.setFillColor(15, 16, 18); doc.rect(0, 0, 595, 110, 'F');
  if (brandLogo) { try { doc.addImage(brandLogo, 'PNG', 40, 28, 54, 54); } catch { /* skip bad logo */ } }
  doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(24);
  doc.text(title, brandLogo ? 108 : 40, 58);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.setTextColor(200, 200, 200);
  doc.text(subtitle, brandLogo ? 108 : 40, 78);
  doc.setFillColor(210, 4, 45); doc.rect(0, 110, 595, 4, 'F');
  return doc;
}

async function pdfFooter(doc: import('jspdf').jsPDF) {
  const logo = await imageData(btLogo);
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8); doc.setTextColor(120, 120, 120);
    doc.text('Made with SocialPro · Designed by', 40, 820);
    doc.addImage(logo, 'PNG', 172, 811, 26, 11);
    doc.text(`${i} / ${pages}`, 555, 820, { align: 'right' });
  }
}

export async function exportCalendarPdf(brand: Brand, posts: Post[], rangeLabel: string, brandLogo?: string | null) {
  const autoTable = (await import('jspdf-autotable')).default;
  const doc = await pdfBase(`${brand.name} · Content calendar`, rangeLabel, brandLogo);
  autoTable(doc, {
    startY: 134,
    head: [['When', 'Platform', 'Post', 'Status']],
    body: posts.filter((p) => p.scheduled_at).sort((a, b) => a.scheduled_at!.localeCompare(b.scheduled_at!))
      .map((p) => [format(new Date(p.scheduled_at!), 'EEE d MMM, HH:mm'), PLATFORMS[p.platform].label, `${p.title}\n${p.caption}`.trim(), cap(p.status)]),
    styles: { fontSize: 9, cellPadding: 6, valign: 'top' },
    headStyles: { fillColor: [15, 16, 18] },
    columnStyles: { 0: { cellWidth: 100 }, 1: { cellWidth: 70 }, 3: { cellWidth: 55 } },
  });
  await pdfFooter(doc);
  return saveFile(`${slug(brand.name)}-calendar.pdf`, doc.output('blob'));
}

export interface MonthlySummary { headline: string; worked: string[]; didnt: string[]; next_month: string[] }

export async function exportMonthlyReport(brand: Brand, month: Date, summary: MonthlySummary, posts: (Post & { result?: PostResult })[], videos: Video[], brandLogo?: string | null) {
  const autoTable = (await import('jspdf-autotable')).default;
  const doc = await pdfBase(`${brand.name} · ${format(month, 'MMMM yyyy')}`, 'Monthly social media report', brandLogo);
  let y = 146;
  doc.setTextColor(15, 16, 18); doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
  const head = doc.splitTextToSize(summary.headline, 515); doc.text(head, 40, y); y += head.length * 18 + 8;
  const section = (title: string, items: string[]) => {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(210, 4, 45); doc.text(title.toUpperCase(), 40, y); y += 16;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(30, 30, 30);
    for (const it of items) { const l = doc.splitTextToSize('• ' + it, 515); doc.text(l, 40, y); y += l.length * 13 + 3; }
    y += 8;
  };
  section('What worked', summary.worked); section('What didn’t', summary.didnt); section('What to post next month', summary.next_month);
  if (videos.length) {
    autoTable(doc, { startY: y, head: [['Video', 'Platform', 'Views', 'Avg watched', 'Shares', 'Saves']],
      body: videos.map((v) => [v.title ?? '', PLATFORMS[v.platform].label, n(v.views), v.avg_watch_pct != null ? Math.round(v.avg_watch_pct) + '%' : '—', n(v.shares), n(v.saves)]),
      styles: { fontSize: 9 }, headStyles: { fillColor: [15, 16, 18] } });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 16;
  }
  if (posts.length) {
    autoTable(doc, { startY: y, head: [['Post', 'Platform', 'Reach', 'Likes', 'Comments', 'Shares', 'Clicks']],
      body: posts.map((p) => [p.title, PLATFORMS[p.platform].label, n(p.result?.reach), n(p.result?.likes), n(p.result?.comments), n(p.result?.shares), n(p.result?.clicks)]),
      styles: { fontSize: 9 }, headStyles: { fillColor: [15, 16, 18] } });
  }
  await pdfFooter(doc);
  return saveFile(`${slug(brand.name)}-report-${format(month, 'yyyy-MM')}.pdf`, doc.output('blob'));
}

/** Parse a Meta Business Suite / TikTok CSV export into post results (matching columns by name). */
export function parseResultsCsv(text: string): { title: string; date?: string; reach?: number; likes?: number; comments?: number; shares?: number; saves?: number; clicks?: number }[] {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const split = (l: string) => { const out: string[] = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map((s) => s.trim()); };
  const head = split(lines[0]).map((h) => h.toLowerCase());
  const col = (...names: string[]) => head.findIndex((h) => names.some((n) => h.includes(n)));
  const ix = { title: col('title', 'description', 'caption', 'post'), date: col('publish', 'date', 'time'), reach: col('reach', 'views', 'impressions'), likes: col('like', 'reaction'), comments: col('comment'), shares: col('share'), saves: col('save'), clicks: col('click') };
  const num = (s?: string) => (s ? Number(s.replace(/[^\d.]/g, '')) || 0 : undefined);
  return lines.slice(1).map((l) => { const c = split(l); return {
    title: ix.title >= 0 ? c[ix.title] : '', date: ix.date >= 0 ? c[ix.date] : undefined,
    reach: num(c[ix.reach]), likes: num(c[ix.likes]), comments: num(c[ix.comments]), shares: num(c[ix.shares]), saves: num(c[ix.saves]), clicks: num(c[ix.clicks]),
  }; });
}

const n = (x?: number | null) => (x == null ? '—' : x.toLocaleString('en-ZA'));
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
