# Open Kit

[Use Open Kit](https://open-kit.pages.dev/)

Open Kit is a bilingual collection of free browser-based utilities. The static production build includes English and Arabic tool pages, localized 404 pages, a sitemap, and a robots file. Tool forms and instructions are pre-rendered. JavaScript supplies interactivity, and no backend or account is required to use the application on a public static host.

## Run locally

Use Node.js 22.13 or later and npm.

```sh
npm ci
npm run check
npm test
npm run build
npm run test:dist
npm run dev
```

Open the preview URL printed by Vite. Rebuild after a source or environment change. Clipboard and Web Crypto features require a secure context, such as HTTPS or localhost.

## Deploy on Cloudflare Pages

1. Push the source to your Git provider and connect the repository in Cloudflare Pages.
2. Choose the static build preset, set the build command to `npm run build`, and set the output directory to `dist`.
3. Set `NODE_VERSION` to 22 or newer and `SITE_URL` to the site's public HTTPS origin. Set it before building so canonical URLs, hreflang, robots and sitemap reflect your domain.
4. Deploy and confirm the home page, a direct deep-tool URL in each language, and `/sitemap.xml` load. For a [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) project, build with the assigned production origin and upload the contents of `dist/` as a folder or ZIP.

The build packages `_headers` for Cloudflare Pages. Directory-index routing serves each page without a catch-all SPA rewrite. Keep lowercase tool slugs and trailing slashes in published URLs.

Official Cloudflare references: [Static HTML](https://developers.cloudflare.com/pages/framework-guides/deploy-anything/) and [Custom headers](https://developers.cloudflare.com/pages/configuration/headers/).

## Tool catalog

Open Kit includes the 20 original routes and the verified operation registry under `src/expansion/`. The source catalog contains 1,000 proposed entries. Run `npm run catalog:status` for the published and remaining counts or `npm run catalog:status -- --list-pending` for the remaining entries.

Most tools work on local files or supplied values. Image editors accept PNG and JPEG unless specified otherwise. Audio editors accept uncompressed WAV. The video tools inspect file tracks and move compatible codecs between containers without re-encoding. A supported input format and any output constraints appear on the tool's page.

## Contact and optional revenue

Copy `.env.example` to `.env.local` for a local build or add the variables through the hosting build settings. Values prefixed with `VITE_` are public configuration. Never include credentials or API keys.

| Variable | What it enables |
| --- | --- |
| `VITE_CONTACT_EMAIL` | Contact email link |
| `VITE_SUPPORT_URL` | HTTPS payment link on the support page, such as a provider-hosted tip page |
| `VITE_AFFILIATE_URL` and `VITE_AFFILIATE_NAME` | Disclosed affiliate link |
| `VITE_SPONSOR_URL` and `VITE_SPONSOR_NAME` | Disclosed sponsored listing |
| `VITE_AD_URL` and `VITE_AD_NAME` | Disclosed static ad placement |

Partner placements are below the directory. They stay hidden until configured and use links instead of external scripts. Voluntary payments occur on the payment provider's page. The launch uses no ad network, analytics, or paid infrastructure.

## Project layout

- `src/registry.ts` defines tools, categories, translations, routes and related tools.
- `src/app.tsx` renders navigation, bilingual search, directories, tool pages and informational pages.
- `src/tools/` contains reusable controls and the original tool views.
- `src/expansion/` contains the numbered catalog, implemented operations, and shared workspace. The generated registry exposes only implemented operations.
- `src/prerender.ts` emits static HTML, localized metadata, XML sitemap and crawler directives.
- `public/` holds static hosting headers and the mark.
- `tests/` verifies tool logic, malformed inputs, authenticated encryption and generated output.

See [Adding tools](docs/adding-tools.md), [Security and limits](docs/security.md) and the [Expansion roadmap](docs/roadmap.md).

## License

Open Kit is available under the [MIT License](LICENSE).
