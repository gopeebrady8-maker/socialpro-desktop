import re
REL="https://github.com/gopeebrady8-maker/socialpro-desktop/releases/latest"
MARK=open('site/assets/socialpro-mark.svg').read()
def mark(sz,uid):
    s=MARK.replace('viewBox="0 0 64 64">',f'viewBox="0 0 64 64" width="{sz}" height="{sz}" aria-hidden="true">')
    s=s.replace('id="bg"',f'id="{uid}bg"').replace('url(#bg)',f'url(#{uid}bg)').replace('id="ch"',f'id="{uid}ch"').replace('url(#ch)',f'url(#{uid}ch)')
    return re.sub(r'\n\s*','',s)
APPLE='<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.7-1-2.7-4.1zM13.9 4.9c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z"/></svg>'
WIN='<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2 4.4l8.2-1.1v7.9H2zm9.2-1.3L22 1.6v9.6H11.2zM2 12.2h8.2v7.9L2 19zm9.2 0H22v9.6l-10.8-1.5z"/></svg>'
DLICON='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>'
def head(title,desc,cur):
    links=[('index.html','Home'),('features.html','Features'),('pricing.html','Pricing')]
    nav=''.join(f'<a class="link" href="{h}"{" aria-current=\"page\"" if h==cur else ""}>{l}</a>' for h,l in links)
    return f'''<!doctype html>
<html lang="en">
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
<a class="btn btn-cherry btn-sm" href="download.html"{" aria-current=\"page\"" if cur=="download.html" else ""}>{DLICON}Download</a>
</div></header>
<main>
'''
FOOT=f'''</main>
<footer><div class="wrap row">
<a class="brand" href="index.html" style="margin:0">{mark(30,'ft')}<span>Social<em>Pro</em></span></a>
<span class="copy">© 2026 SocialPro · <a href="privacy.html">Privacy</a> · <a href="terms.html">Terms</a></span>
<a class="credit" href="https://btdesign.co.za" aria-label="Designed by BT Design"><span>Designed by</span><img src="assets/bt-logo-cherry.png" alt="BT Design"></a>
</div></footer>
<script src="assets/site.js"></script>
</body>
</html>
'''
def cta(eyebrow,title,extra=''):
    return f'''<section class="cta wrap reveal">
<p class="eyebrow">{eyebrow}</p>
<h2 class="display h2">{title}</h2>
<div class="ctas"><a class="btn btn-line" data-os="mac" href="download.html?get=mac">{APPLE}Download for Mac</a><a class="btn btn-line" data-os="win" href="download.html?get=windows">{WIN}Download for Windows</a></div>
{extra}
</section>
'''
PI={"instagram": "M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077", "facebook": "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z", "tiktok": "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z", "x": "M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z", "youtube": "m18.931 9.99-1.441-.601 1.717-.913a4.48 4.48 0 0 0 1.874-6.078 4.506 4.506 0 0 0-6.09-1.874L4.792 5.929a4.504 4.504 0 0 0-2.402 4.193 4.521 4.521 0 0 0 2.666 3.904c.036.012 1.442.6 1.442.6l-1.706.901a4.51 4.51 0 0 0-2.369 3.967A4.528 4.528 0 0 0 6.93 24c.725 0 1.437-.174 2.08-.508l10.21-5.406a4.494 4.494 0 0 0 2.39-4.192 4.525 4.525 0 0 0-2.678-3.904ZM9.597 15.19V8.824l6.007 3.184z", "linkedin": "M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.12 20.45H3.56V9h3.56v11.45z"}
PI['podcast']='M12 1.5a4 4 0 0 1 4 4v6a4 4 0 0 1-8 0v-6a4 4 0 0 1 4-4zm7 10a7 7 0 0 1-6 6.93V21h3.5v2h-9v-2H11v-2.57A7 7 0 0 1 5 11.5h2a5 5 0 0 0 10 0h2z'
PBG={'instagram':'radial-gradient(circle at 30% 107%,#FDF497 0%,#FD5949 45%,#D6249F 60%,#285AEB 90%)','facebook':'#1877F2','tiktok':'#000','linkedin':'#0A66C2','x':'#000','youtube':'#FF0000','podcast':'linear-gradient(160deg,#A855F7,#6D28D9)'}
PNAME={'instagram':'Instagram','facebook':'Facebook','tiktok':'TikTok','linkedin':'LinkedIn','x':'X','youtube':'YouTube','podcast':'Podcasts'}
def glyph(k,sz=22): return f'<svg width="{sz}" height="{sz}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="{PI[k]}"/></svg>'
I=lambda p: f'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="{p}"/></svg>'
ICO={'idea':'M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z','pen':'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z','cal':'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4','chart':'M4 20V10M10 20V4M16 20v-7M2 20h20','flag':'M4 22V4M4 4h13l-2 4 2 4H4','hash':'M4 9h16M4 15h16M10 3L8 21M16 3l-2 18'}

TILES=[('instagram','t1',118),('tiktok','t2',96),('youtube','t3',104),('facebook','t4',88),('podcast','t5',80),('x','t6',72)]
tiles=''.join(f'<div class="tile3d {c}" style="--s:{sz}px;--bg:{PBG[k]}"><span>{glyph(k,round(sz*.46))}</span></div>' for k,c,sz in TILES)
marq=''.join(f'<span><i style="background:{PBG[k]}">{glyph(k,16)}</i>{PNAME[k]}</span>' for k in ['instagram','facebook','tiktok','youtube','x','podcast'])
MOM=[('Thanksgiving','US'),('Bonfire Night','UK'),('Heritage Day','South Africa'),('Anzac Day','Australia'),('Canada Day','Canada'),('Diwali','Worldwide'),('Black Friday','Worldwide'),('Payday weekend','South Africa'),('Mothering Sunday','UK'),('Lunar New Year','Worldwide'),('Waitangi Day','New Zealand'),('Small Business Saturday','US')]
moms=''.join(f'<span>{n}<small>{c}</small></span>' for n,c in MOM)

home=head('SocialPro – the AI social media planner for small businesses','Plan, write and track your social media with AI. Ideas, captions, a weekly calendar and video stats for every brand you run. For Mac and Windows.','index.html')+f"""
<section class="hero home wrap">
<div class="stage" aria-hidden="true">
<svg class="orbit" viewBox="0 0 600 600"><ellipse cx="300" cy="300" rx="270" ry="150" transform="rotate(-18 300 300)"/><ellipse cx="300" cy="300" rx="200" ry="250" transform="rotate(24 300 300)"/></svg>
{tiles}
<div class="pop p1"><b>+340</b> follows</div>
<div class="pop p2"><b>48.2k</b> views</div>
</div>
<div class="split">
<div><p class="eyebrow">AI social media planner · Mac &amp; Windows</p><h1 class="display">Plan less.</h1>
<p class="lede">Ideas, captions, a weekly calendar and real video stats for every brand you run. Built for small businesses, creators and agencies, wherever they are.</p>
<div class="ctas"><a class="btn btn-line" data-os="mac" href="download.html?get=mac">{APPLE}Download for Mac</a><a class="btn btn-line" data-os="win" href="download.html?get=windows">{WIN}Download for Windows</a></div>
<p class="note">7-day free trial of Pro · No card needed</p></div>
<div class="right display">Post <span class="serif">(more).</span></div>
</div>
</section>

<div class="marquee" aria-label="Works with Instagram, Facebook, TikTok, YouTube, X and podcasts"><div class="track" aria-hidden="true">{marq}{marq}</div></div>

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
<p class="muted" style="text-align:center;font-size:13px;margin-top:14px">The app, with sample data from the demo brand.</p>
</section>

<section class="block wrap">
<div class="split-head reveal"><h2 class="display h2">Plan. Write. <span class="serif">Learn.</span></h2><p>Three jobs that eat your week, done in one app. <a href="features.html">See every feature →</a></p></div>
<div class="pillars">
<a class="pillar reveal" href="features.html#calendar"><span class="num">01</span><h3>Plan</h3><p>One click fills the empty days in your week with a good mix of posts.</p><span class="go">Calendar →</span></a>
<a class="pillar red reveal" href="features.html#captions"><span class="num">02</span><h3>Write</h3><p>Captions in your brand voice, sized for every platform.</p><span class="go">Captions →</span></a>
<a class="pillar dark reveal" href="features.html#analytics"><span class="num">03</span><h3>Learn</h3><p>See which videos got watched, why, and what to post next.</p><span class="go">Analytics →</span></a>
</div>
</section>

<section class="block wrap">
<div class="split-head reveal"><h2 class="display h2">Local, <span class="serif">everywhere.</span></h2><p>Pick your country and SocialPro plans around the dates your customers care about, with the right spelling and currency.</p></div>
<div class="moments reveal">{moms}</div>
</section>

<section class="block wrap">
<div class="split-head reveal"><h2 class="display h2">Who it’s <span class="serif">for.</span></h2><p>From a one-person shop to an agency running ten clients.</p></div>
<div class="who">
<article class="reveal"><h3>Small businesses</h3><p>Cafés, salons, shops and studios that need to post every week without hiring a social media manager.</p><span class="chip">Starter · 1 brand</span></article>
<article class="reveal"><h3>Creators</h3><p>See what your audience actually watches and get follow-up ideas for your next video.</p><span class="chip">Pro · video insights</span></article>
<article class="reveal"><h3>Agencies</h3><p>Every client brand in one place, team approvals and monthly PDF reports with your logo.</p><span class="chip">Agency · 10 brands</span></article>
</div>
</section>
"""+cta('Free for 7 days · No card needed','Plan less.<br>Post <span class="serif">(more).</span>','<p class="note" style="margin-top:18px">Plans from $6 a month after your trial. <a href="pricing.html">See pricing</a></p>')+FOOT

def frow(eyebrow,title,body,items,vis,cls='',vcls=''):
    lis=''.join(f'<li>{x}</li>' for x in items)
    aid={'AI captions':'captions','Calendar':'calendar','Analytics':'analytics'}.get(eyebrow,eyebrow.lower().replace(' ','-'))
    return f'<div id="{aid}" class="frow {cls} reveal"><div><p class="eyebrow">{eyebrow}</p><h2>{title}</h2><p class="muted" style="font-size:17px;margin:0">{body}</p><ul>{lis}</ul></div><div class="vis {vcls}" aria-hidden="true">{vis}</div></div>'
pill=lambda t,st='': f'<span class="chip" style="{st}">{t}</span>'
features=head('Features – SocialPro','Everything SocialPro does: brand voice, AI ideas and captions, a weekly content calendar, campaigns, hashtags, video insights, team approvals and client reports.','features.html')+f'''
<section class="hero wrap" style="min-height:0;padding-bottom:20px">
<div class="split"><h1 class="display">Everything<br>you need.</h1><div class="right display" style="font-size:clamp(48px,7vw,110px)"><span class="serif">(Nothing</span><br><span class="serif">you don’t.)</span></div></div>
</section>
<section class="wrap" style="padding-bottom:40px">
{frow('Brands','One app, every brand.','Run your own business or ten clients. Each brand has its own profile, and the AI uses it for everything it writes.',['Name, logo, industry, location and target audience','Brand voice: friendly, professional, playful or bold','Brand colours, products and services','Words to avoid, so the AI never says them'],'<div class="display" style="font-size:34px">Salt &amp; Ember Café</div><div style="display:flex;gap:8px;flex-wrap:wrap">'+pill('Friendly','background:var(--ink);color:#fff')+pill('Professional')+pill('Playful')+pill('Bold')+'</div><div style="display:flex;gap:8px"><span style="width:44px;height:44px;border-radius:12px;background:#1F3A34"></span><span style="width:44px;height:44px;border-radius:12px;background:#E9B872"></span><span style="width:44px;height:44px;border-radius:12px;background:#F6EFE4;border:1px solid var(--line)"></span></div><div class="muted" style="font-size:14px">Avoid: cheap · guys · best in the world</div>')}
{frow('AI ideas','Never run out of ideas.','Ideas by brand, platform and goal, timed to the moments your customers care about.',['Goals: sales, awareness, engagement or launch','Holidays and shopping days for your country, plus worldwide moments','Save, favourite or dismiss ideas','Turn any idea into a caption in one click'],'<div class="mini-label" style="opacity:1">BLACK FRIDAY</div><div class="display" style="font-size:36px">Early-bird brunch deal</div><div style="opacity:.85">Plate the deal on camera, price on screen at second three.</div><div class="mini-label" style="opacity:.8">Instagram · Sales · Reel</div>','rev','red')}
{frow('AI captions','Write it once. Post it everywhere.','Captions written in the right style and length for each platform, with a live character counter.',['Instagram, Facebook, TikTok, YouTube and X','3 versions every time; rewrite, shorten, more fun or more professional','Tone, length, emoji on or off, call to action','English, or English with a touch of local slang','Upload a photo and the AI suggests a caption for it'],'<div style="display:flex;justify-content:space-between"><b>Version 1</b>'+pill('199 / 2 200')+'</div><div style="font-size:17px">The festive menu lands this Friday. Slow-roasted lamb, gingerbread milkshakes and that sea view you love. Tables go fast in December. Book now, link in bio.</div><div class="muted">#BrunchGoals #CafeLife #FestiveSeason</div><div style="display:flex;gap:6px;flex-wrap:wrap">'+pill('Rewrite')+pill('Shorten')+pill('More fun')+pill('More professional')+'</div>')}
{frow('Calendar','Your week, planned.','A week and month view with drag and drop, built for the way you actually post.',['“Plan my week”: a balanced mix of promo, value tips, behind the scenes, testimonials and engagement','Each post has a platform, time, caption, media and status: Idea → Draft → Ready → Posted','Desktop reminders when a post is due','Copy the caption and download the media in one click','Export the calendar to PDF or CSV for clients'],'<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;font-size:11px">'+''.join(f'<div style="border-radius:12px;background:rgba(255,255,255,.08);min-height:90px;padding:6px">{d}<div style="margin-top:6px;border-radius:8px;padding:5px;font-weight:600;{s}">{t}</div></div>' for d,t,s in [('Mon','Teaser','background:#fff;color:var(--ink)'),('Tue','Tip','border:1.5px solid #fff'),('Wed','Reel','border:1.5px dashed #A3A6AD'),('Thu','Review','background:#fff;color:var(--ink)'),('Fri','Launch','background:var(--cherry)'),('Sat','Poll','border:1.5px solid #fff'),('Sun','Sunset','border:1.5px solid #fff')])+'</div><span class="chip" style="background:var(--cherry);color:#fff;align-self:flex-start">Plan my week</span>','rev','dark')}
{frow('Campaigns','Teaser. Launch. Reminder. Last chance.','Set a goal, dates, offer, platforms and budget. The AI builds the whole campaign plan.',['A full plan from teaser to last-chance posts','Every post lands in your calendar as a draft','Track campaign progress as posts go out'],'<div class="display" style="font-size:34px">Festive Feast</div><div style="height:8px;border-radius:4px;background:var(--soft)"><div style="width:62%;height:8px;border-radius:4px;background:var(--cherry)"></div></div>'+''.join(f'<div style="display:flex;gap:10px;align-items:center"><span style="width:18px;height:18px;border-radius:50%;border:2px solid var(--cherry);{"background:var(--cherry)" if i<2 else ""}"></span><b>{n}</b></div>' for i,n in enumerate(['Teaser','Launch','Reminder','Last chance'])))}
{frow('Hashtags','#Popular. #Niche. #Local.','Hashtag suggestions by topic, location and platform, mixed the way that works.',['Popular, niche and local tags for your town or city','Save hashtag groups and insert them into captions','Stays within each platform’s hashtag limit'],'<div style="display:flex;gap:8px;flex-wrap:wrap">'+''.join(pill(t,'background:var(--cherry);color:#fff' if i in (0,3,5) else '') for i,t in enumerate(['#YourTown','#Brunch','#Foodie','#YourCityEats','#BrunchGoals','#CoastalEats','#LocalFood','#CafeLife']))+'</div>','rev')}
{frow('Analytics','What got watched. What to post next.','Connect your accounts or import results, and SocialPro tells you what worked.',['Connect Instagram, TikTok, YouTube and your podcast (read-only)','Views, watch time, shares, saves and follows for every video','The AI explains why a video got views and suggests the next one','Add results by hand or import CSVs from Meta Business Suite and TikTok','Best days and times, engagement rate and growth over time','AI monthly summary and a client PDF report with your logo'],'<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div style="border-radius:18px;padding:14px;background:var(--cherry)"><div class="mini-label">Views</div><div class="display" style="font-size:34px">48.2k</div></div><div style="border-radius:18px;padding:14px;background:rgba(255,255,255,.08)"><div class="mini-label">Avg. watched</div><div class="display" style="font-size:34px">72%</div></div></div><div style="border-radius:18px;padding:14px;background:rgba(255,255,255,.06)"><b style="color:var(--cherry-light)">Why it got views</b><div style="opacity:.8;font-size:14px;margin-top:4px">A strong hook in the first second, and it felt real rather than like an ad.</div></div>','','dark')}
{frow('Video editor','Edit it here. Post it everywhere.','A CapCut-style editor built in, so you go from clip to post without leaving SocialPro.',['Trim, split, speed, transitions, filters and colour','Overlays: picture-in-picture video, photos and PNGs','Motion effects: zoom, punch, pulse and shake','Remove silences in one click for jump-cut edits','Record a voice-over, import music or take the sound from any video','Auto captions, text, emoji stickers, and export in 9:16, 1:1, 4:5 or 16:9 up to 4K','Smooth preview: heavy 4K and 60fps clips edit like light ones'],'<div style="border-radius:18px;overflow:hidden;background:#1B1C20;aspect-ratio:16/10;position:relative"><div style="position:absolute;left:34%;right:34%;top:10%;bottom:30%;border-radius:12px;background:linear-gradient(160deg,#F5A524,#E11D48)"></div><div style="position:absolute;right:36%;top:14%;width:12%;aspect-ratio:1;border-radius:10px;background:#3B82F6;outline:2px solid #fff"></div><div class="display" style="position:absolute;left:0;right:0;top:48%;text-align:center;color:#fff;font-size:22px">WAIT FOR IT 🔥</div><div style="position:absolute;left:4%;right:4%;bottom:6%;display:grid;gap:5px"><div style="height:12px;border-radius:5px;background:#7C3AED;width:40%;margin-left:30%"></div><div style="height:20px;border-radius:5px;background:linear-gradient(90deg,#E11D48 0 45%,#F5A524 45% 100%)"></div><div style="height:12px;border-radius:5px;background:#10B981;opacity:.8"></div></div></div>','','dark')}
{frow('Team','Work together.','Invite your team or your clients to a brand.',['Roles: Owner, Editor and Viewer','Comments and approvals on every post','Team members on the Agency plan'],'<div style="display:grid;gap:10px">'+''.join(f'<div style="display:flex;align-items:center;gap:12px"><span style="width:40px;height:40px;border-radius:50%;background:{c};color:#fff;display:grid;place-items:center;font-weight:700;font-size:13px">{i}</span><b style="flex:1">{n}</b>{pill(r)}</div>' for i,n,r,c in [('YO','You','Owner','var(--ink)'),('LM','Lerato','Editor','var(--cherry)'),('SK','Sipho','Viewer','#8A8D94')])+'</div>','rev')}
{frow('Desktop','A real app for Mac and Windows.','Fast, native-feeling and built to sit next to your video editor.',['macOS 13 Ventura or newer (Intel and Apple Silicon), Windows 10 and 11','Works offline for viewing saved content, syncs when you’re back','Keyboard shortcuts: ⌘/Ctrl + N new post, ⌘/Ctrl + K search','Dark mode and automatic updates','Privacy-first: your data stays yours, and you can delete it any time'],'<div style="display:flex;gap:10px;align-items:center">'+mark(64,'d1')+'<div><div class="display" style="font-size:30px">SocialPro</div><div class="mini-label" style="opacity:.8">Mac · Windows</div></div></div><div style="display:flex;gap:8px;flex-wrap:wrap">'+pill('⌘ N  New post','background:rgba(255,255,255,.14);color:#fff')+pill('⌘ K  Search','background:rgba(255,255,255,.14);color:#fff')+'</div>','','red')}
</section>
'''+cta('Try every feature free for 7 days','See it on <span class="serif">your</span> brand.','<p class="note" style="margin-top:18px">Then from $6 a month. <a href="pricing.html">Compare plans</a></p>')+FOOT

check='<span class="y">✓</span>'
rows=[('Brands','1','3','10'),('AI captions per month','30','Unlimited','Unlimited'),('AI ideas and hashtags',check,check,check),('Content calendar and reminders',check,check,check),('Campaigns','–',check,check),('Analytics and video insights','–',check,check),('AI monthly summary','–',check,check),('Client PDF reports with your logo','–','–',check),('Team members (Owner, Editor, Viewer)','–','–',check)]
table=''.join(f'<tr><td>{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td><td>{r[3]}</td></tr>' for r in rows)
faq=[('How does the free trial work?','You get 7 days of Pro with no card needed. After that, choose the plan that fits.'),('Does SocialPro post for me?','Not yet. You copy the caption and download the media in one click, then post. Direct publishing is on the way.'),('Which platforms does it work with?','Captions for Instagram, Facebook, TikTok, YouTube and X. Every video and its stats from Instagram, TikTok and YouTube, plus your podcast episodes.'),('What computer do I need?','A Mac with macOS 13 Ventura or newer (Intel or Apple Silicon), or a Windows 10 or 11 PC.'),('Which currency do I pay in?','Prices are in US dollars. In South Africa you pay in rand: R99, R249 or R399 a month. Plans are billed monthly and you can cancel any time.'),('Does it work in my country?','Yes. SocialPro works anywhere. Pick your country for each brand and the AI plans around your local holidays and shopping days, with the right spelling and currency.'),('Is my data safe?','Your posts, media and stats are private to you and the people you invite. Social accounts are connected read-only, and you can delete your account and data from Settings at any time.')]
faqh=''.join(f'<details><summary>{q}</summary><p>{a}</p></details>' for q,a in faq)
pricing=head('Pricing – SocialPro','SocialPro plans: Starter $6, Pro $14, Agency $22 a month (R99, R249, R399 in South Africa). 7-day free trial, no card needed.','pricing.html')+f'''
<section class="hero wrap" style="min-height:0;padding-bottom:30px">
<div class="split"><h1 class="display">Simple<br>pricing.</h1><div class="right display" style="font-size:clamp(48px,7vw,110px)"><span class="serif">(No surprises.)</span></div></div>
<p class="lede">Start with 7 days of Pro, free. No card needed. Prices in US dollars, or rand in South Africa.</p>
</section>
<section class="wrap" style="padding:30px 0 90px">
<div class="plans">
<div class="plan reveal"><div class="display" style="font-size:28px">Starter</div><div class="price">$6<small> / month</small></div><div class="zar">R99 / month in South Africa</div><p class="muted" style="margin:0">For one business getting consistent.</p><ul><li>1 brand</li><li>30 AI captions a month</li><li>AI ideas and hashtags</li><li>Content calendar and reminders</li></ul><a class="btn btn-line" href="download.html">Start free trial</a></div>
<div class="plan hl reveal"><div style="display:flex;justify-content:space-between;align-items:center"><div class="display" style="font-size:28px">Pro</div><span class="chip" style="background:rgba(255,255,255,.2);color:#fff">Most popular</span></div><div class="price">$14<small> / month</small></div><div class="zar">R249 / month in South Africa</div><p style="margin:0;opacity:.85">For growing businesses that want results.</p><ul><li>3 brands</li><li>Unlimited AI captions</li><li>Campaigns</li><li>Analytics and video insights</li><li>AI monthly summary</li></ul><a class="btn" href="download.html">Start free trial</a></div>
<div class="plan reveal"><div class="display" style="font-size:28px">Agency</div><div class="price">$22<small> / month</small></div><div class="zar">R399 / month in South Africa</div><p class="muted" style="margin:0">For agencies running client brands.</p><ul><li>10 brands</li><li>Everything in Pro</li><li>Client PDF reports with your logo</li><li>Team members and approvals</li></ul><a class="btn btn-line" href="download.html">Start free trial</a></div>
</div>
</section>
<section class="wrap reveal" style="padding-bottom:90px">
<h2 class="display" style="font-size:clamp(36px,4.4vw,60px);margin:0 0 24px">Compare plans</h2>
<div class="tablebox"><table class="compare"><thead><tr><th scope="col">Feature</th><th scope="col">Starter</th><th scope="col">Pro</th><th scope="col">Agency</th></tr></thead><tbody>{table}</tbody></table></div>
</section>
<section class="wrap" style="padding-bottom:40px;max-width:860px">
<h2 class="display reveal" style="font-size:clamp(36px,4.4vw,60px);margin:0 0 24px">Questions</h2>
{faqh}
<p class="muted" style="margin-top:28px">Still unsure? <a href="download.html">Download SocialPro</a> and try Pro free for 7 days, or email <a href="mailto:info@btdesign.co.za">info@btdesign.co.za</a>.</p>
</section>
'''+FOOT

def dl(id,os,icon,file,req,steps,primary):
    st=''.join(f'<li>{s}</li>' for s in steps)
    return f'''<article id="{id}" class="plan {'hl' if primary else ''} reveal" style="gap:16px">
<div style="display:flex;align-items:center;gap:12px"><span style="width:52px;height:52px;border-radius:16px;display:grid;place-items:center;background:{'rgba(255,255,255,.18)' if primary else 'var(--soft)'}">{icon}</span><div><div class="display" style="font-size:30px">{os}</div><div style="font-size:14px;opacity:.8">{req}</div></div></div>
<a class="btn {'' if primary else 'btn-ink'}" href="/download/{id}" data-get="{id}">Download {file}</a>
<ol style="margin:0;padding-left:20px;display:grid;gap:8px;font-size:15px">{st}</ol>
</article>'''
GUIDE='<section id="open" class="wrap reveal" style="padding:10px 0 70px">\n<div class="split" style="align-items:end"><h2 class="display h2" style="font-size:clamp(40px,5vw,72px)">How to open <span class="serif">SocialPro.</span></h2>\n<div class="og-tabs" role="tablist" aria-label="Your computer"><button type="button" role="tab" id="og-tab-mac" aria-controls="og-mac" aria-selected="true">{APPLE} Mac</button><button type="button" role="tab" id="og-tab-win" aria-controls="og-win" aria-selected="false">{WIN} Windows</button></div></div>\n<p class="muted" style="max-width:720px;margin:14px 0 0;font-size:17px">The first time you open SocialPro, your computer shows a warning because SocialPro is from a new, independent developer. It’s safe: the files come straight from our official release. You only do this once.</p>\n\n<div id="og-mac" class="og-panel" role="tabpanel" aria-labelledby="og-tab-mac">\n<div class="og-grid">\n<div class="og-step"><div class="og-shot">\n  <div class="mw"><div class="mw-bar"><i></i><i></i><i></i><span>SocialPro</span></div>\n  <div class="mw-body dmg"><div class="ico app"><b>SP</b><small>SocialPro</small></div><div class="og-arrow">➜</div><div class="ico folder"><b></b><small>Applications</small></div></div></div>\n</div><h3>Drag it into Applications</h3><p>Open the downloaded <b>SocialPro-mac.dmg</b> and drag <b>SocialPro</b> onto the <b>Applications</b> folder.</p></div>\n\n<div class="og-step"><div class="og-shot">\n  <div class="mw"><div class="mw-bar"><i></i><i></i><i></i><span>Applications</span></div>\n  <div class="mw-body apps"><div class="ico app sm"><b>SP</b><small>SocialPro</small></div>\n  <div class="menu"><div class="hl">Open</div><div>Show Package Contents</div><hr><div>Move to Bin</div><div>Get Info</div></div><span class="cursor"></span></div></div>\n</div><h3>Right-click, then Open</h3><p>In <b>Applications</b>, right-click (or Control-click) <b>SocialPro</b> and choose <b>Open</b>. Don’t double-click the first time.</p></div>\n\n<div class="og-step"><div class="og-shot">\n  <div class="alert"><div class="ico app xs"><b>SP</b></div><b class="t">macOS cannot verify the developer of “SocialPro”. Are you sure you want to open it?</b>\n  <div class="btns"><span>Move to Bin</span><span class="go">Open</span><span>Cancel</span></div></div>\n</div><h3>Click Open</h3><p>Click <b>Open</b> in the message. That’s it: from now on SocialPro opens normally, straight from Launchpad or the Dock.</p></div>\n\n<div class="og-step"><div class="og-shot">\n  <div class="mw set"><div class="mw-bar"><i></i><i></i><i></i><span>Privacy &amp; Security</span></div>\n  <div class="mw-body"><div class="row-s"><span>Security</span></div><div class="row-s note">“SocialPro” was blocked to protect your Mac.<span class="go">Open Anyway</span></div></div></div>\n</div><h3>No Open button?</h3><p>On newer Macs (macOS 15 Sequoia and later) go to <b>System Settings → Privacy &amp; Security</b>, scroll down and click <b>Open Anyway</b>, then enter your Mac password.</p></div>\n</div>\n<details class="og-help"><summary>It says “SocialPro is damaged and can’t be opened”</summary>\n<p>That’s macOS being extra careful with apps downloaded from the internet, not a broken file. Open <b>Terminal</b> (in Applications → Utilities), paste this line, press Return, then open SocialPro again:</p>\n<pre><code>xattr -dr com.apple.quarantine /Applications/SocialPro.app</code></pre></details>\n</div>\n\n<div id="og-win" class="og-panel" role="tabpanel" aria-labelledby="og-tab-win" hidden>\n<div class="og-grid">\n<div class="og-step"><div class="og-shot">\n  <div class="bdl"><div class="bdl-row"><span class="f">SocialPro-windows.exe</span><span class="w">isn’t commonly downloaded</span></div><div class="btns"><span>Delete</span><span class="go">Keep</span></div></div>\n</div><h3>Keep the file</h3><p>If your browser says the file <b>isn’t commonly downloaded</b>, click <b>⋯ → Keep</b> (Edge) or <b>Keep</b> (Chrome). Then open <b>SocialPro-windows.exe</b>.</p></div>\n\n<div class="og-step"><div class="og-shot">\n  <div class="ss"><b class="h">Windows protected your PC</b><p>Microsoft Defender SmartScreen prevented an unrecognised app from starting.</p><u class="go-link">More info</u><div class="btns"><span class="dark">Don’t run</span></div></div>\n</div><h3>Click “More info”</h3><p>A blue <b>Windows protected your PC</b> box appears. Click the small <b>More info</b> link under the message.</p></div>\n\n<div class="og-step"><div class="og-shot">\n  <div class="ss"><b class="h">Windows protected your PC</b><p>App: SocialPro-windows.exe<br>Publisher: Unknown publisher</p><div class="btns"><span class="go">Run anyway</span><span class="dark">Don’t run</span></div></div>\n</div><h3>Click “Run anyway”</h3><p>Click <b>Run anyway</b>. If Windows asks whether to allow changes, click <b>Yes</b>.</p></div>\n\n<div class="og-step"><div class="og-shot">\n  <div class="mw win"><div class="mw-bar"><span>SocialPro Setup</span></div><div class="mw-body done"><div class="ico app sm"><b>SP</b></div><div class="bar"><span></span></div><small>Installing… SocialPro opens when it’s ready</small></div></div>\n</div><h3>Done</h3><p>SocialPro installs and opens by itself. Next time, find it in the <b>Start menu</b>.</p></div>\n</div>\n</div>\n<p class="muted" style="margin:26px 0 0;font-size:14px">Stuck? Email <a href="mailto:info@btdesign.co.za">info@btdesign.co.za</a> with a photo of the message and we’ll help you through it.</p>\n</section>\n'.replace('{APPLE}',APPLE).replace('{WIN}',WIN)
download=head('Download SocialPro for Mac and Windows','Download SocialPro for macOS 13 or newer (Intel and Apple Silicon) or Windows 10 and 11. 7-day free trial.','download.html')+f'''
<section class="hero wrap" style="min-height:0;padding-bottom:30px">
<div class="split"><h1 class="display">Get<br>SocialPro.</h1><div class="right display" style="font-size:clamp(48px,7vw,110px)">Mac <span class="serif">&amp;</span><br>Windows.</div></div>
<p class="lede"><b>Version 2.0</b> · Free to download, with a 7-day free trial of Pro. The app updates itself whenever a new version is out.</p>
</section>
<section class="wrap" style="padding:30px 0 80px">
<div id="dl-started" class="dl-started" role="status" aria-live="polite" hidden><b>Your download has started.</b> <span>Follow the steps below to install SocialPro.</span> <a id="dl-again" href="/download/mac">Didn’t start? Try again</a></div>
<div class="plans">
{dl('mac','Mac',APPLE.replace('18','28'),'for Mac (.dmg)','macOS 13 Ventura or newer · Intel and Apple Silicon',['Open the downloaded <b>.dmg</b> file.','Drag <b>SocialPro</b> into your Applications folder.','The first time, right-click SocialPro and choose <b>Open</b>. <a href="#open">See it step by step</a>.'],True)}
{dl('windows','Windows',WIN.replace('16','26'),'for Windows (.exe)','Windows 10 and 11 · 64-bit',['Open the downloaded <b>SocialPro-windows.exe</b>.','If Windows shows “Windows protected your PC”, click <b>More info → Run anyway</b>. <a href="#open">See it step by step</a>.','SocialPro opens when it’s installed, and adds itself to the Start menu.'],False)}
</div>
<p class="muted" style="text-align:center;font-size:14px;margin-top:22px">Installing on company PCs? <a href="/download/windows-msi" data-get="windows">Download the .msi installer</a> instead.</p>
</section>
'''+GUIDE+'''<section class="wrap reveal" style="padding-bottom:60px">
<div class="band">
<h2 class="display h2" style="color:#F3F3F0;font-size:clamp(40px,5vw,72px)">After you <span class="serif">install.</span></h2>
<div class="steps" style="margin-top:36px">
<div class="step" style="border-color:rgba(255,255,255,.25)"><h3>Sign up</h3><p style="color:#A3A6AD">With your email or Google. Your 7-day Pro trial starts straight away.</p></div>
<div class="step" style="border-color:rgba(255,255,255,.25)"><h3>Add your business</h3><p style="color:#A3A6AD">Upload your logo, add your website and set your brand voice.</p></div>
<div class="step" style="border-color:rgba(255,255,255,.25)"><h3>Connect your accounts</h3><p style="color:#A3A6AD">Instagram, TikTok, YouTube and your podcast. All your videos load in.</p></div>
</div>
<p style="color:#A3A6AD;margin:30px 0 0">Need help? Email <a href="mailto:info@btdesign.co.za" style="color:#fff">info@btdesign.co.za</a>.</p>
</div>
</section>
'''+FOOT

connected=head('SocialPro · Connection','Connecting your account to SocialPro.','')+'''<section class="wrap" style="min-height:62vh;display:grid;place-items:center;padding:60px 0">
<div class="cardx" style="max-width:480px;width:100%;text-align:center;padding:44px 36px;border-radius:32px;background:#fff;box-shadow:0 24px 60px rgba(15,16,18,.08)">
<div id="cx-icon" style="width:64px;height:64px;margin:0 auto 18px;border-radius:18px;display:grid;place-items:center;font:800 28px 'Inter Tight',sans-serif;color:#fff;background:#E11D48">✓</div>
<h1 id="cx-title" class="display" style="font-size:clamp(32px,4vw,44px);margin:0 0 10px">Connected</h1>
<p id="cx-msg" style="color:#5B5E66;line-height:1.55;margin:0 0 26px">Your account is linked. Your videos and stats are loading into SocialPro now.</p>
<a class="btn btn-cherry" href="socialpro://connected">Back to SocialPro</a>
<p style="color:#8A8D94;font-size:13px;margin:18px 0 0">You can close this tab.</p>
</div></section>
<script>
(function(){var q=new URLSearchParams(location.search);if(q.get('ok')==='0'){var i=document.getElementById('cx-icon');i.textContent='!';i.style.background='#F5A524';}
var t=q.get('title'),m=q.get('msg');if(t)document.getElementById('cx-title').textContent=t.slice(0,80);if(m)document.getElementById('cx-msg').textContent=m.slice(0,300);})();
</script>
'''+FOOT

from legal import PRIVACY, TERMS, UPDATED
def legal_page(fn, title, h1, body):
    return head(f'{title} · SocialPro', f'SocialPro {title.lower()}.', fn)+f'''<section class="wrap legal">
<p class="eyebrow">Last updated {UPDATED}</p>
<h1 class="display">{h1}</h1>
{body}
</section>
'''+FOOT
privacy=legal_page('privacy.html','Privacy Policy','Privacy <span class="serif">policy.</span>',PRIVACY)
terms=legal_page('terms.html','Terms of Service','Terms of <span class="serif">service.</span>',TERMS)

for n,c in [('privacy.html',privacy),('terms.html',terms),('connected.html',connected),('index.html',home),('features.html',features),('pricing.html',pricing),('download.html',download)]:
    open('site/'+n,'w').write(c.replace('<head>','<head>\n<meta name="robots" content="noindex">',1) if n=='connected.html' else c)
print('built')
