#!/bin/bash
# Uploads the SocialPro website to Cloudflare Pages.
# Double-click this file (or run it in Terminal). The first time, a browser window opens to log in to Cloudflare.
cd "$(dirname "$0")" || exit 1
echo "== Uploading the SocialPro website to Cloudflare Pages =="
npx -y wrangler@latest pages deploy site --project-name socialpro --branch main --commit-dirty=true
echo ""
echo "Done. Your site is live at https://socialpro.pages.dev (or your own domain once connected)."
read -p "Press Enter to close."
