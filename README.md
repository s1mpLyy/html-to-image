# HTML to Image

A small browser tool that turns HTML, or any web page, into an image. You paste HTML (Tailwind or plain CSS) or enter a URL, and export a sharp PNG, JPEG or WebP.

**Live:** https://s1mplyy.github.io/html-to-image/

- **HTML mode** is one static page with no build step and no backend. Rendering happens in the browser with [html-to-image](https://github.com/bubkoo/html-to-image).
- **URL mode** sends the URL to a small Cloudflare Worker that loads the page in a real headless Chrome ([Browser Run](https://developers.cloudflare.com/browser-run/)) and returns the screenshot. See [`worker/`](worker/) for the one-time deploy.

## Features

- **URL capture**: full page or a set window size, with device presets (desktop, laptop, tablet, mobile), a choice of what to wait for, and CSS selectors to hide things like cookie banners
- **Live preview at real size**, scaled to fit, on a checkered background that shows transparency
- **Size presets:** Open Graph 1200×630, X/Twitter 1600×900, square 1080×1080, portrait 1080×1350 and story 1080×1920, plus custom sizes and auto height
- **Export:** PNG, JPEG or WebP at 1×, 2× or 3×, with adjustable quality and an optional white background
- **Tailwind CSS v4** via the browser build, which you can turn on or off per design
- **Arabic and RTL ready:** IBM Plex Sans Arabic is bundled and embedded in every export
- **Your own fonts and images:** upload `.woff2`, `.woff`, `.ttf` or `.otf` files and images, then reference an image with `src="asset:name.png"`
- **Templates:** a blog card, an Arabic sale banner and a quote post
- **Download** or **copy to clipboard**. Ctrl/Cmd + Enter exports.
- Your HTML and settings are saved in `localStorage`

## Run it

Serve the folder over HTTP. The bundled fonts are loaded with `fetch`, so opening `index.html` directly from disk won't embed them.

```bash
npx serve .
# or
python3 -m http.server 8080
```

It also works as-is on GitHub Pages, Cloudflare Pages or any static host.

## How it works

1. Your HTML is placed in a same-origin `iframe` at the exact output size. Tailwind and html-to-image are loaded inside that frame.
2. Before rendering, any image that can't be loaded is swapped for a neutral placeholder of the same size: missing `src`, `srcset`, or lazy images that would never load. This stops one bad image from breaking the whole export.
3. `html-to-image` clones the DOM with computed styles inline, embeds the fonts as data URIs, wraps everything in an SVG `foreignObject` and draws it onto a canvas at the chosen pixel ratio.
4. The canvas is encoded as PNG, JPEG or WebP.

## Limits

- **Images from other domains** are only embedded if their server sends CORS headers. Otherwise they're left blank. You can upload them as assets instead.
- **Google Fonts** and other remote fonts are embedded when they can be fetched. If one can't be, upload the font file.
- **Relative stylesheets** (`href="/_nuxt/style.css"`) from a saved page won't exist here. Paste their CSS into a `<style>` tag.
- Very large pages, with thousands of elements, work but are slow, because every element's computed style is inlined.
- Safari can't encode WebP, so it falls back to PNG.
- To capture a live site, use URL mode, which uses a real browser.

## Running inside Claude

The page detects when it's running as a Claude artifact. There it saves files through Claude's `downloads` capability and replaces web images with placeholders up front, because that sandbox blocks them. Outside Claude it uses a normal browser download.

## Credits

- [html-to-image](https://github.com/bubkoo/html-to-image) (MIT)
- [Tailwind CSS](https://tailwindcss.com) browser build (MIT)
- [IBM Plex Sans Arabic](https://github.com/IBM/plex) via Fontsource, under the SIL Open Font License 1.1 (see `fonts/OFL.txt`)
