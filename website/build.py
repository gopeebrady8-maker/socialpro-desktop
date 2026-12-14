import re
REL="https://github.com/gopeebrady8-maker/socialpro-desktop/releases/latest"
MARK=open('site/assets/socialpro-mark.svg').read()
def mark(sz,uid):
    s=MARK.replace('viewBox="0 0 64 64">',f'viewBox="0 0 64 64" width="{sz}" height="{sz}" aria-hidden="true">')
    s=s.replace('id="bg"',f'id="{uid}bg"').replace('url(#bg)',f'url(#{uid}bg)').replace('id="ch"',f'id="{uid}ch"').replace('url(#ch)',f'url(#{uid}ch)')
    return re.sub(r'\n\s*','',s)
APPLE='<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.7-1-2.7-4.1zM13.9 4.9c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z"/></svg>'
WIN='<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2 4.4l8.2-1.1v7.9H2zm9.2-1.3L22 1.6v9.6H11.2zM2 12.2h8.2v7.9L2 19zm9.2 0H22v9.6l-10.8-1.5z"/></svg>'
def head(title,desc,cur):
    links=[('index.html','Home'),('features.html','Features'),('pricing.html','Pricing'),('download.html','Download')]
    nav=''.join(f'<a class="link" href="{h}"{" aria-current=\"page\"" if h==cur else ""}>{l}</a>' for h,l in links)
    return f'''<!doctype html>
<html lang="en-ZA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="assets/socialpro-icon.png">
<link rel="icon" type="image/svg+xml" href="favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@500;600;700;800&family=Inter:wght@400;500;600&family=Instrument+Serif:ital@1&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/styles.css">
</head>
<body>
<header class="nav wrap"><div class="bar">
<a class="brand" href="index.html" aria-label="SocialPro home">{mark(36,'nav')}<span>Social<em>Pro</em></span></a>
{nav}
<a class="btn btn-cherry btn-sm" href="download.html">Get the app</a>
</div></header>
<main>
'''
FOOT=f'''</main>
<footer><div class="wrap row">
<a class="brand" href="index.html" style="margin:0">{mark(30,'ft')}<span>Social<em>Pro</em></span></a>
<nav aria-label="Footer"><a href="features.html">Features</a><a href="pricing.html">Pricing</a><a href="download.html">Download</a><a href="mailto:info@btdesign.co.za">Contact</a></nav>
<span class="muted" style="font-size:13px">© 2026 SocialPro</span>
<a class="credit" href="https://btdesign.co.za" aria-label="Designed by BT Design"><span>Designed by</span><img src="assets/bt-logo-cherry.png" alt="BT Design"></a>
</div></footer>
<script src="assets/site.js"></script>
</body>
</html>
'''
CTA=f'''<section class="cta wrap reveal">
<p class="eyebrow">7-day free trial · No card needed</p>
<h2 class="display h2">Plan less.<br>Post <span class="serif">(more).</span></h2>
<div class="ctas"><a class="btn btn-line" data-os="mac" href="download.html#mac">{APPLE}Download for Mac</a><a class="btn btn-line" data-os="win" href="download.html#windows">{WIN}Download for Windows</a></div>
</section>
'''
I=lambda p: f'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="{p}"/></svg>'
ICO={'idea':'M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z','pen':'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z','cal':'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4','chart':'M4 20V10M10 20V4M16 20v-7M2 20h20','flag':'M4 22V4M4 4h13l-2 4 2 4H4','hash':'M4 9h16M4 15h16M10 3L8 21M16 3l-2 18'}

home=head('SocialPro – AI social media planner for South African businesses','Plan, write and track your social media with AI. Ideas, captions, a weekly calendar and video stats for every brand you run. For Mac and Windows.','index.html')+f'''
<section class="hero home wrap">
<div class="stage" aria-hidden="true">
<div class="blob"></div>
<div class="float f1"><div style="height:110px;border-radius:14px;background:linear-gradient(160deg,#2B2D31,#0F1012 55%,#C0032A);display:flex;align-items:flex-end;padding:12px;color:#fff;font:800 20px/1 'Inter Tight',sans-serif">Festive<br>menu</div><div class="mini-label" style="margin-top:10px">Instagram · Ready · Fri 17:00</div></div>
<div class="float f2"><div class="mini-label">AI caption</div><div class="mini-title">“Toti’s sunniest table is waiting for you.”</div></div>
<div class="float f3"><div class="mini-label">Hashtags</div><div style="font-weight:600;font-size:14px;margin-top:6px">#Amanzimtoti<br>#DurbanEats</div></div>
<div class="float f4"><div class="mini-label">Top video</div><div class="mini-title" style="font-size:30px">48.2k</div><div class="mini-label">views · 72% watched</div></div>
<div class="float f5"><span class="chip" style="background:var(--cherry);color:#fff">Plan my week</span><div class="mini-label" style="margin-top:8px">7 posts drafted</div></div>
</div>
<div class="split">
<div><p class="eyebrow">AI social media planner · Mac &amp; Windows</p><h1 class="display">Plan less.</h1>
<p class="lede">Ideas, captions, a weekly calendar and real video stats for every brand you run. Made for South African small businesses and agencies.</p>
<div class="ctas"><a class="btn btn-line" data-os="mac" href="download.html#mac">{APPLE}Download for Mac</a><a class="btn btn-line" data-os="win" href="download.html#windows">{WIN}Download for Windows</a></div>
<p class="note">7-day free trial of Pro · No card needed</p></div>
<div class="right display">Post <span class="serif">(more).</span></div>
</div>
</section>

<div class="marquee" aria-label="Works with Instagram, Facebook, TikTok, LinkedIn, X and YouTube Shorts"><div class="track" aria-hidden="true"><span>Instagram</span><span>Facebook</span><span>TikTok</span><span>LinkedIn</span><span>X</span><span>YouTube Shorts</span><span>Instagram</span><span>Facebook</span><span>TikTok</span><span>LinkedIn</span><span>X</span><span>YouTube Shorts</span></div></div>

<section class="block wrap">
<div class="mock" role="img" aria-label="The SocialPro dashboard: this week's posts, key numbers and the posting calendar">
<div class="top"><i style="background:#FF5F57"></i><i style="background:#FEBC2E"></i><i style="background:#28C840"></i></div>
<div class="body">
<div class="side"><div class="on">Dashboard</div><span>Ideas</span><span>Create</span><span>Calendar</span><span>Campaigns</span><span>Hashtags</span><span>Analytics</span><span>Brands</span></div>
<div class="main">
<div class="tile" style="min-height:180px"><div class="eyebrow">This week</div><div class="display" style="font-size:52px;margin-top:10px">Your week,<br><span class="serif">triaged.</span></div></div>
<div class="tile" style="background:var(--ink);color:#fff"><div class="mini-label">Up next · Tue 12:30</div><div class="mini-title" style="font-size:20px">Beach picnic tip</div><div class="mini-label" style="margin-top:8px">Copy caption + media in one click</div></div>
<div class="kpis"><div style="background:var(--cherry);color:#fff">Engagement<b style="color:#fff">4.8%</b></div><div>Reach<b>12.4k</b></div><div style="background:var(--ink);color:#C7C9CE">Posts this week<b style="color:#fff">7/7</b></div><div>Ideas saved<b>12</b></div></div>
<div class="week"><div>Mon<em>Festive teaser</em></div><div>Tue<em class="d">Picnic tip</em></div><div>Wed<em class="i">Kitchen prep</em></div><div>Thu<em>Review</em></div><div>Fri<em class="d">Menu live</em></div><div>Sat<em class="d">Poll</em></div><div>Sun<em class="d">Sunset table</em></div></div>
</div></div></div>
<p class="muted" style="text-align:center;font-size:13px;margin-top:14px">Sample data from the demo brand.</p>
</section>

<section class="block wrap">
<div class="split-head reveal"><h2 class="display h2">Write it <span class="serif">once.</span></h2><p>SocialPro learns your brand voice, then writes for every platform in the right style and length.</p></div>
<div class="grid3">
<article class="card reveal"><div class="icon">{I(ICO['idea'])}</div><h3>AI ideas</h3><p>Post ideas by brand, platform and goal, with South African moments built in: payday weekends, Heritage Day, Back to School and the festive season.</p></article>
<article class="card red reveal"><div class="icon">{I(ICO['pen'])}</div><h3>AI captions</h3><p>Three versions for Instagram, Facebook, TikTok, LinkedIn and X. Rewrite, shorten, make it fun or professional, add SA slang, or caption a photo.</p></article>
<article class="card dark reveal"><div class="icon">{I(ICO['cal'])}</div><h3>Weekly calendar</h3><p>Drag and drop posts, let “Plan my week” fill the gaps with a balanced mix, and get a reminder on your desktop when a post is due.</p></article>
</div>
</section>

<section class="block wrap">
<div class="band reveal">
<div class="split-head" style="margin-bottom:0"><h2 class="display h2" style="color:#F3F3F0">What got watched.<br>What to post <span class="serif">next.</span></h2>
<p class="muted">Connect Instagram, Facebook, TikTok and YouTube Shorts. SocialPro pulls each video’s stats, explains why it got views, and gives you follow-up video ideas.</p></div>
<div class="stats"><div class="stat red"><span class="mini-label">Views</span><b>48.2k</b></div><div class="stat"><span class="mini-label">Avg. watched</span><b>72%</b></div><div class="stat"><span class="mini-label">Shares</span><b>1.1k</b></div><div class="stat"><span class="mini-label">Follows gained</span><b>+340</b></div></div>
<p class="muted" style="font-size:13px;margin:16px 0 0">Example from the demo brand. Read-only access to your accounts.</p>
</div>
</section>

<section class="block wrap">
<div class="split-head reveal"><h2 class="display h2">Made for <span class="serif">Mzansi.</span></h2><p>The AI knows the dates that matter to South African customers and writes in South African English.</p></div>
<div class="moments reveal"><span>Payday weekends</span><span>Back to School</span><span>Human Rights Day</span><span>Freedom Day</span><span>Youth Day</span><span>Women’s Day</span><span>Heritage Day</span><span>Black Friday</span><span>Day of Reconciliation</span><span>Festive season</span></div>
</section>

<section class="block wrap">
<div class="split-head reveal"><h2 class="display h2">Three steps.</h2><p>From install to a full week of posts in one sitting.</p></div>
<div class="steps">
<div class="step reveal"><h3>Add your brand</h3><p>Name, audience, voice, colours, products and words to avoid. Agencies add up to 10 brands.</p></div>
<div class="step reveal"><h3>Plan your week</h3><p>Pick ideas, generate captions and hashtags, or let the AI fill the week for you.</p></div>
<div class="step reveal"><h3>Post and learn</h3><p>Copy and post in one click, then see what worked and what to post next month.</p></div>
</div>
</section>

<section class="block wrap">
<div class="split-head reveal"><h2 class="display h2">Simple <span class="serif">pricing.</span></h2><p>Start with a 7-day free trial of Pro. Prices in rand, per month.</p></div>
<div class="plans">
<div class="plan reveal"><div class="display" style="font-size:26px">Starter</div><div class="price">R99<small> / month</small></div><p class="muted" style="margin:0">1 brand · 30 AI captions</p><a class="btn btn-line" href="pricing.html">See what’s included</a></div>
<div class="plan hl reveal"><div class="display" style="font-size:26px">Pro</div><div class="price">R249<small> / month</small></div><p style="margin:0;opacity:.85">3 brands · unlimited AI · analytics</p><a class="btn" href="pricing.html">See what’s included</a></div>
<div class="plan reveal"><div class="display" style="font-size:26px">Agency</div><div class="price">R399<small> / month</small></div><p class="muted" style="margin:0">10 brands · client reports · team</p><a class="btn btn-line" href="pricing.html">See what’s included</a></div>
</div>
</section>
'''+CTA+FOOT

def frow(eyebrow,title,body,items,vis,cls='',vcls=''):
    lis=''.join(f'<li>{x}</li>' for x in items)
    return f'<div class="frow {cls} reveal"><div><p class="eyebrow">{eyebrow}</p><h2>{title}</h2><p class="muted" style="font-size:17px;margin:0">{body}</p><ul>{lis}</ul></div><div class="vis {vcls}" aria-hidden="true">{vis}</div></div>'
pill=lambda t,st='': f'<span class="chip" style="{st}">{t}</span>'
features=head('Features – SocialPro','Everything SocialPro does: brand voice, AI ideas and captions, a weekly content calendar, campaigns, hashtags, video insights, team approvals and client reports.','features.html')+f'''
<section class="hero wrap" style="min-height:0;padding-bottom:20px">
<div class="split"><h1 class="display">Everything<br>you need.</h1><div class="right display" style="font-size:clamp(48px,7vw,110px)"><span class="serif">(Nothing</span><br><span class="serif">you don’t.)</span></div></div>
</section>
<section class="wrap" style="padding-bottom:40px">
{frow('Brands','One app, every brand.','Run your own business or ten clients. Each brand has its own profile, and the AI uses it for everything it writes.',['Name, logo, industry, location and target audience','Brand voice: friendly, professional, playful or bold','Brand colours, products and services','Words to avoid, so the AI never says them'],'<div class="display" style="font-size:34px">Salt &amp; Ember Café</div><div style="display:flex;gap:8px;flex-wrap:wrap">'+pill('Friendly','background:var(--ink);color:#fff')+pill('Professional')+pill('Playful')+pill('Bold')+'</div><div style="display:flex;gap:8px"><span style="width:44px;height:44px;border-radius:12px;background:#1F3A34"></span><span style="width:44px;height:44px;border-radius:12px;background:#E9B872"></span><span style="width:44px;height:44px;border-radius:12px;background:#F6EFE4;border:1px solid var(--line)"></span></div><div class="muted" style="font-size:14px">Avoid: cheap · guys · best in the world</div>')}
{frow('AI ideas','Never run out of ideas.','Ideas by brand, platform and goal, timed to the moments your customers care about.',['Goals: sales, awareness, engagement or launch','South African holidays, payday weekends and the festive season','Save, favourite or dismiss ideas','Turn any idea into a caption in one click'],'<div class="mini-label" style="opacity:1">PAYDAY WEEKEND</div><div class="display" style="font-size:36px">“Treat yourself” brunch combo</div><div style="opacity:.85">Plate the combo on camera, price on screen at second three.</div><div class="mini-label" style="opacity:.8">Instagram · Sales · Reel</div>','rev','red')}
{frow('AI captions','Write it once. Post it everywhere.','Captions written in the right style and length for each platform, with a live character counter.',['Instagram, Facebook, TikTok, LinkedIn and X','3 versions every time; rewrite, shorten, more fun or more professional','Tone, length, emoji on or off, call to action','English or English with SA slang','Upload a photo and the AI suggests a caption for it'],'<div style="display:flex;justify-content:space-between"><b>Version 1</b>'+pill('199 / 2 200')+'</div><div style="font-size:17px">The festive menu lands this Friday. Slow-roasted lamb, gingerbread milkshakes and that sea view you love. Tables go fast in December. Book now, link in bio.</div><div class="muted">#Amanzimtoti #DurbanEats #FestiveSeason</div><div style="display:flex;gap:6px;flex-wrap:wrap">'+pill('Rewrite')+pill('Shorten')+pill('More fun')+pill('More professional')+'</div>')}
{frow('Calendar','Your week, planned.','A week and month view with drag and drop, built for the way you actually post.',['“Plan my week”: a balanced mix of promo, value tips, behind the scenes, testimonials and engagement','Each post has a platform, time, caption, media and status: Idea → Draft → Ready → Posted','Desktop reminders when a post is due','Copy the caption and download the media in one click','Export the calendar to PDF or CSV for clients'],'<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;font-size:11px">'+''.join(f'<div style="border-radius:12px;background:rgba(255,255,255,.08);min-height:90px;padding:6px">{d}<div style="margin-top:6px;border-radius:8px;padding:5px;font-weight:600;{s}">{t}</div></div>' for d,t,s in [('Mon','Teaser','background:#fff;color:var(--ink)'),('Tue','Tip','border:1.5px solid #fff'),('Wed','Reel','border:1.5px dashed #A3A6AD'),('Thu','Review','background:#fff;color:var(--ink)'),('Fri','Launch','background:var(--cherry)'),('Sat','Poll','border:1.5px solid #fff'),('Sun','Sunset','border:1.5px solid #fff')])+'</div><span class="chip" style="background:var(--cherry);color:#fff;align-self:flex-start">Plan my week</span>','rev','dark')}
{frow('Campaigns','Teaser. Launch. Reminder. Last chance.','Set a goal, dates, offer, platforms and budget. The AI builds the whole campaign plan.',['A full plan from teaser to last-chance posts','Every post lands in your calendar as a draft','Track campaign progress as posts go out'],'<div class="display" style="font-size:34px">Festive Feast</div><div style="height:8px;border-radius:4px;background:var(--soft)"><div style="width:62%;height:8px;border-radius:4px;background:var(--cherry)"></div></div>'+''.join(f'<div style="display:flex;gap:10px;align-items:center"><span style="width:18px;height:18px;border-radius:50%;border:2px solid var(--cherry);{"background:var(--cherry)" if i<2 else ""}"></span><b>{n}</b></div>' for i,n in enumerate(['Teaser','Launch','Reminder','Last chance'])))}
{frow('Hashtags','#Popular. #Niche. #Local.','Hashtag suggestions by topic, location and platform, mixed the way that works.',['Popular, niche and local tags, e.g. #Durban #Amanzimtoti','Save hashtag groups and insert them into captions','Stays within each platform’s hashtag limit'],'<div style="display:flex;gap:8px;flex-wrap:wrap">'+''.join(pill(t,'background:var(--cherry);color:#fff' if i in (0,3,5) else '') for i,t in enumerate(['#Amanzimtoti','#Brunch','#FoodieSA','#DurbanEats','#BrunchGoals','#SouthCoastEats','#KZNFood','#CafeLife']))+'</div>','rev')}
{frow('Analytics','What got watched. What to post next.','Connect your accounts or import results, and SocialPro tells you what worked.',['Connect Instagram, Facebook, TikTok and YouTube Shorts (read-only)','Views, watch time, shares, saves and follows for every video','The AI explains why a video got views and suggests the next one','Add results by hand or import CSVs from Meta Business Suite and TikTok','Best days and times, engagement rate and growth over time','AI monthly summary and a client PDF report with your logo'],'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div style="border-radius:18px;padding:14px;background:var(--cherry)"><div class="mini-label">Views</div><div class="display" style="font-size:34px">48.2k</div></div><div style="border-radius:18px;padding:14px;background:rgba(255,255,255,.08)"><div class="mini-label">Avg. watched</div><div class="display" style="font-size:34px">72%</div></div></div><div style="border-radius:18px;padding:14px;background:rgba(255,255,255,.06)"><b style="color:var(--cherry-light)">Why it got views</b><div style="opacity:.8;font-size:14px;margin-top:4px">A strong hook in the first second, and it felt real rather than like an ad.</div></div>','','dark')}
{frow('Team','Work together.','Invite your team or your clients to a brand.',['Roles: Owner, Editor and Viewer','Comments and approvals on every post','Team members on the Agency plan'],'<div style="display:grid;gap:10px">'+''.join(f'<div style="display:flex;align-items:center;gap:12px"><span style="width:40px;height:40px;border-radius:50%;background:{c};color:#fff;display:grid;place-items:center;font-weight:700;font-size:13px">{i}</span><b style="flex:1">{n}</b>{pill(r)}</div>' for i,n,r,c in [('YO','You','Owner','var(--ink)'),('LM','Lerato','Editor','var(--cherry)'),('SK','Sipho','Viewer','#8A8D94')])+'</div>','rev')}
{frow('Desktop','A real app for Mac and Windows.','Fast, native-feeling and built to sit next to your video editor.',['macOS 13 Ventura or newer (Intel and Apple Silicon), Windows 10 and 11','Works offline for viewing saved content, syncs when you’re back','Keyboard shortcuts: ⌘/Ctrl + N new post, ⌘/Ctrl + K search','Dark mode and automatic updates','POPIA-friendly: your data stays yours, and you can delete it any time'],'<div style="display:flex;gap:10px;align-items:center">'+mark(64,'d1')+'<div><div class="display" style="font-size:30px">SocialPro</div><div class="mini-label" style="opacity:.8">Mac · Windows</div></div></div><div style="display:flex;gap:8px;flex-wrap:wrap">'+pill('⌘ N  New post','background:rgba(255,255,255,.14);color:#fff')+pill('⌘ K  Search','background:rgba(255,255,255,.14);color:#fff')+'</div>','','red')}
</section>
'''+CTA+FOOT

check='<span class="y">✓</span>'
rows=[('Brands','1','3','10'),('AI captions per month','30','Unlimited','Unlimited'),('AI ideas and hashtags',check,check,check),('Content calendar and reminders',check,check,check),('Campaigns','–',check,check),('Analytics and video insights','–',check,check),('AI monthly summary','–',check,check),('Client PDF reports with your logo','–','–',check),('Team members (Owner, Editor, Viewer)','–','–',check)]
table=''.join(f'<tr><td>{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td><td>{r[3]}</td></tr>' for r in rows)
faq=[('How does the free trial work?','You get 7 days of Pro with no card needed. After that, choose the plan that fits.'),('Does SocialPro post for me?','Not yet. You copy the caption and download the media in one click, then post. Direct publishing is on the way.'),('Which platforms does it work with?','Captions for Instagram, Facebook, TikTok, LinkedIn and X. Video stats from Instagram, Facebook, TikTok and YouTube Shorts.'),('What computer do I need?','A Mac with macOS 13 Ventura or newer (Intel or Apple Silicon), or a Windows 10 or 11 PC.'),('How do I pay?','Plans are billed monthly in rand through PayFast or Paystack.'),('Is my data safe?','Your posts, media and stats are private to you and the people you invite. Social accounts are connected read-only, and you can delete your account and data from Settings at any time.')]
faqh=''.join(f'<details><summary>{q}</summary><p>{a}</p></details>' for q,a in faq)
pricing=head('Pricing – SocialPro','SocialPro plans: Starter R99, Pro R249, Agency R399 per month. 7-day free trial, no card needed.','pricing.html')+f'''
<section class="hero wrap" style="min-height:0;padding-bottom:30px">
<div class="split"><h1 class="display">Simple<br>pricing.</h1><div class="right display" style="font-size:clamp(48px,7vw,110px)">In <span class="serif">rand.</span></div></div>
<p class="lede">Start with 7 days of Pro, free. No card needed.</p>
</section>
<section class="wrap" style="padding:30px 0 90px">
<div class="plans">
<div class="plan reveal"><div class="display" style="font-size:28px">Starter</div><div class="price">R99<small> / month</small></div><p class="muted" style="margin:0">For one business getting consistent.</p><ul><li>1 brand</li><li>30 AI captions a month</li><li>AI ideas and hashtags</li><li>Content calendar and reminders</li></ul><a class="btn btn-line" href="download.html">Start free trial</a></div>
<div class="plan hl reveal"><div style="display:flex;justify-content:space-between;align-items:center"><div class="display" style="font-size:28px">Pro</div><span class="chip" style="background:rgba(255,255,255,.2);color:#fff">Most popular</span></div><div class="price">R249<small> / month</small></div><p style="margin:0;opacity:.85">For growing businesses that want results.</p><ul><li>3 brands</li><li>Unlimited AI captions</li><li>Campaigns</li><li>Analytics and video insights</li><li>AI monthly summary</li></ul><a class="btn" href="download.html">Start free trial</a></div>
<div class="plan reveal"><div class="display" style="font-size:28px">Agency</div><div class="price">R399<small> / month</small></div><p class="muted" style="margin:0">For agencies running client brands.</p><ul><li>10 brands</li><li>Everything in Pro</li><li>Client PDF reports with your logo</li><li>Team members and approvals</li></ul><a class="btn btn-line" href="download.html">Start free trial</a></div>
</div>
</section>
<section class="wrap reveal" style="padding-bottom:90px">
<h2 class="display" style="font-size:clamp(36px,4.4vw,60px);margin:0 0 24px">Compare plans</h2>
<div class="tablebox"><table class="compare"><thead><tr><th scope="col">Feature</th><th scope="col">Starter</th><th scope="col">Pro</th><th scope="col">Agency</th></tr></thead><tbody>{table}</tbody></table></div>
</section>
<section class="wrap" style="padding-bottom:40px;max-width:860px">
<h2 class="display reveal" style="font-size:clamp(36px,4.4vw,60px);margin:0 0 24px">Questions</h2>
{faqh}
</section>
'''+CTA+FOOT

def dl(id,os,icon,file,req,steps,primary):
    st=''.join(f'<li>{s}</li>' for s in steps)
    return f'''<article id="{id}" class="plan {'hl' if primary else ''} reveal" style="gap:16px">
<div style="display:flex;align-items:center;gap:12px"><span style="width:52px;height:52px;border-radius:16px;display:grid;place-items:center;background:{'rgba(255,255,255,.18)' if primary else 'var(--soft)'}">{icon}</span><div><div class="display" style="font-size:30px">{os}</div><div style="font-size:14px;opacity:.8">{req}</div></div></div>
<a class="btn {'' if primary else 'btn-ink'}" href="{REL}">Download {file}</a>
<ol style="margin:0;padding-left:20px;display:grid;gap:8px;font-size:15px">{st}</ol>
</article>'''
download=head('Download SocialPro for Mac and Windows','Download SocialPro for macOS 13 or newer (Intel and Apple Silicon) or Windows 10 and 11. 7-day free trial.','download.html')+f'''
<section class="hero wrap" style="min-height:0;padding-bottom:30px">
<div class="split"><h1 class="display">Get<br>SocialPro.</h1><div class="right display" style="font-size:clamp(48px,7vw,110px)">Mac <span class="serif">&amp;</span><br>Windows.</div></div>
<p class="lede">Free to download, with a 7-day free trial of Pro. The app updates itself when a new version is out.</p>
</section>
<section class="wrap" style="padding:30px 0 80px">
<div class="plans">
{dl('mac','Mac',APPLE.replace('18','28'),'for Mac (.dmg)','macOS 13 Ventura or newer · Intel and Apple Silicon',['Open the downloaded <b>.dmg</b> file.','Drag <b>SocialPro</b> into your Applications folder.','The first time, right-click SocialPro and choose <b>Open</b>, then <b>Open</b> again.'],True)}
{dl('windows','Windows',WIN.replace('16','26'),'for Windows (.exe)','Windows 10 and 11 · 64-bit',['Open the downloaded <b>SocialPro_x64-setup.exe</b>.','If Windows shows “Windows protected your PC”, click <b>More info → Run anyway</b>.','SocialPro opens when it’s installed, and adds itself to the Start menu.'],False)}
</div>
<p class="muted" style="text-align:center;font-size:14px;margin-top:22px">Prefer an .msi for company PCs? It’s on the same <a href="{REL}">downloads page</a>, along with every earlier version.</p>
</section>
<section class="wrap reveal" style="padding-bottom:60px">
<div class="band">
<h2 class="display h2" style="color:#F3F3F0;font-size:clamp(40px,5vw,72px)">After you <span class="serif">install.</span></h2>
<div class="steps" style="margin-top:36px">
<div class="step" style="border-color:rgba(255,255,255,.25)"><h3>Sign up</h3><p style="color:#A3A6AD">With your email or Google. Your 7-day Pro trial starts straight away.</p></div>
<div class="step" style="border-color:rgba(255,255,255,.25)"><h3>Explore the demo brand</h3><p style="color:#A3A6AD">A sample café with a full week of posts shows you how everything works.</p></div>
<div class="step" style="border-color:rgba(255,255,255,.25)"><h3>Add your business</h3><p style="color:#A3A6AD">Set your brand voice, connect your accounts and plan your first week.</p></div>
</div>
<p style="color:#A3A6AD;margin:30px 0 0">Need help? Email <a href="mailto:info@btdesign.co.za" style="color:#fff">info@btdesign.co.za</a>.</p>
</div>
</section>
'''+FOOT

for n,c in [('index.html',home),('features.html',features),('pricing.html',pricing),('download.html',download)]:
    open('site/'+n,'w').write(c)
print('built')
