Shadowrun 5E Character Builder — Offline PWA Bundle (v23)
=========================================================

Files included:
- index.html      : The full Shadowrun 5E Character Builder (v23)
- manifest.json   : Android / Chrome standalone app configuration
- sw.js           : Offline Service Worker (Network-First + Cache Fallback)
- icon-192.png    : Home screen app icon (192x192)
- icon-512.png    : Splash screen / high-res app icon (512x512)

FIRST-TIME INSTALL ON ANDROID (via GitHub Pages or Cloudflare Pages):
1. Upload all 5 files to a GitHub repository (with GitHub Pages enabled)
   or drag-and-drop the unzipped folder into Cloudflare Pages.
2. Open the HTTPS URL once in Chrome on your Android phone.
3. Tap the Chrome menu (three dots) -> "Install app" (or "Add to Home screen").
4. Launch "SR5 Builder" from your home screen — it now opens fullscreen with
   no Chrome tabs or address bar and works 100% offline.

HOW TO UPDATE LATER (NO UNINSTALL NEEDED):
1. Replace index.html on your host with the new version.
2. Open the installed app once while online — sw.js automatically fetches
   the updated index.html and refreshes the offline cache in the background.
3. Your saved character in localStorage stays intact across updates.
