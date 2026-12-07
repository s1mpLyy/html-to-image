# Screenshot service (Cloudflare Worker)

This powers the tool's **URL** mode. It's a small Worker that uses [Cloudflare Browser Run](https://developers.cloudflare.com/browser-run/), a real headless Chrome running on Cloudflare, to load a page and return a screenshot. A browser can't screenshot another site from inside a web page, so this part has to run on a server.

## Deploy (one time)

```bash
cd worker
npx wrangler login      # opens the browser to sign in to Cloudflare
npx wrangler deploy
```

Wrangler prints the Worker's URL, for example `https://html-to-image-shot.<your-subdomain>.workers.dev`. Open the tool, switch to **URL**, expand **Screenshot service** and paste that URL. It's saved in your browser.

## Who can use it

- **By default**, only browser requests from the origins in `ALLOWED_ORIGINS` in `wrangler.jsonc` are accepted. `localhost` is always allowed, for development. If you host the tool somewhere else, add that origin.
- **To lock it down further**, set an access key. Requests without the key are then rejected, even from allowed origins. Enter the same key under **Screenshot service** in the tool.

  ```bash
  npx wrangler secret put ACCESS_KEY
  ```

An origin check only stops other websites, not scripts calling the Worker directly. If the URL is public, the access key is what protects your free browser minutes.

## API

`POST /screenshot` with a JSON body:

| Field | Default | Notes |
| --- | --- | --- |
| `url` | (required) | `http` or `https` only. Local and private addresses are refused. |
| `width`, `height` | 1440, 900 | Browser window size. Clamped to 320–3840 × 200–4000. |
| `scale` | 2 | Device pixel ratio, 1–3 |
| `fullPage` | false | Captures the whole scrollable page |
| `format` | `png` | `png`, `jpeg` or `webp` |
| `quality` | 90 | For JPEG and WebP |
| `waitUntil` | `networkidle2` | `load`, `domcontentloaded`, `networkidle0` or `networkidle2` |
| `hide` | (none) | CSS selectors to hide, separated by newlines or commas |

It returns the image bytes, or JSON `{ "error": "..." }` with a matching status code.

## Limits and cost

On the Workers **Free** plan, Browser Run includes 10 minutes of browser time per day and one capture every 10 seconds. A typical capture takes 3–8 seconds, so that's roughly 100+ captures a day. The **Paid** plan includes 10 hours a month, then $0.09 per browser hour. See [Browser Run limits](https://developers.cloudflare.com/browser-run/limits/).

Sites behind bot protection may block the capture or show a challenge page.
