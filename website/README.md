# SocialPro website

Four static pages: Home (`index.html`), Features, Pricing and Download. Same colours, fonts and logo as the app.
No build step: plain HTML, CSS and a little JavaScript in `site/`.

## Put it live on Cloudflare Pages

**Easiest:** double-click `deploy-to-cloudflare.command`.
- The first time, macOS may say it can't be opened: right-click it → **Open** → **Open**.
- A browser window opens to log in to Cloudflare. After that it uploads and prints the address,
  e.g. `https://socialpro.pages.dev`.
- Run it again any time you change the site.

**Or in Terminal:**
```
cd ~/Desktop/"App By BT Design"/socialPRO/website
npx -y wrangler@latest pages deploy site --project-name socialpro --branch main
```

## Use your own domain
Cloudflare dashboard → **Workers & Pages → socialpro → Custom domains → Set up a domain**, e.g. `socialpro.co.za`
or `socialpro.btdesign.co.za`.

## Download buttons
They point to `https://github.com/gopeebrady8-maker/socialpro-desktop/releases/latest`, the GitHub release
that the app's build creates. Publish the draft release on GitHub so the downloads are visible.

## Editing
- Text: edit the `.html` files in `site/` (or edit `build.py` and run `python3 build.py`, which rewrites all four pages
  with the shared nav and footer).
- Colours and layout: `site/assets/styles.css`.
