# Vanimo FTZ Chat Widget (embed)

Floating chat widget for [vanimoftz.com.pg](http://vanimoftz.com.pg/). Built as a **script-tag embed** — not a standalone portal.

## Local development

```bash
npm install
npm run dev
```

Opens the widget-only preview at `http://localhost:3000`.

## Build embed bundle

```bash
npm run build:embed
```

Output in `dist/embed/`:

| File | Purpose |
|------|---------|
| `vanimo-chat-widget.js` | Self-contained IIFE (React bundled) |
| `vanimo-chat-widget.css` | Widget styles (scoped to `#vanimo-chat-root`) |

Set production API URL before building:

```bash
# .env.production
VITE_API_BASE_URL=https://vanimo-ftz-demo.onrender.com/api
```

## Embed on vanimoftz.com.pg

Upload `dist/embed/vanimo-chat-widget.js` and `vanimo-chat-widget.css` to your CDN or site assets folder, then add **before `</body>`**:

```html
<div
  id="vanimo-chat-root"
  data-api-base-url="https://vanimo-ftz-demo.onrender.com/api"
></div>
<link rel="stylesheet" href="/assets/vanimo-chat-widget.css" />
<script src="/assets/vanimo-chat-widget.js" defer></script>
```

Replace paths and `data-api-base-url` with your deployed backend URL.

### Notes

- The mount node must use `id="vanimo-chat-root"`.
- Optional `data-api-base-url` overrides the build-time API URL at runtime.
- Widget styles are scoped and **do not** reset host page CSS (Tailwind preflight disabled).
- Ensure your backend `FRONTEND_URL` includes `https://vanimoftz.com.pg` for CORS.

## Test embed locally

1. Build: `npm run build:embed`
2. Serve: `npm run preview:embed`
3. Open `http://localhost:4173/embed-demo.html`

## Manual mount (optional)

If the script loads before the mount node exists:

```html
<script>
  window.VanimoChatWidget.mount(document.getElementById('vanimo-chat-root'));
</script>
```
