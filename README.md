# Convivial Technologies website

The company site for https://www.convivialtech.com.au/. A static site built with Vite and TypeScript, with no framework and no backend. It replaces the earlier Squarespace site and keeps that site's content, layout and look, so the move is not noticeable to visitors.

## Run it

```
npm install
npm run dev        # development server
npm run build      # type-check and build into dist/
npm run preview    # serve dist/ the way the host does
npm run test:browser   # Playwright tests against the built site (run the build first)
```

The tests use Playwright 1.63.0, the same version as the Collection Paradise site, so both share one installed browser. If the browser is missing, run `npx playwright install chromium`.

## Pages

| Address | File |
|---|---|
| `/` | `index.html` |
| `/trydemo` | `trydemo/index.html` |
| `/team` | `team/index.html` |
| `/privacypolicy` | `privacypolicy/index.html` |
| `/gettingstarted` | `gettingstarted/index.html` |
| `/showcase` | `showcase/index.html` |
| anything else | `404.html` |

The addresses match the old Squarespace site, so existing links keep working. The privacy policy and getting-started pages are not in the navigation, as before. The product showcase (`/showcase`) is reachable only by its address: it has no link, is not in the sitemap, and is marked `noindex` so search engines leave it out. To change its videos, edit the `iframe` addresses in `showcase/index.html`; unlisted Vimeo videos need their `h=` code. Other old addresses (`/about`, `/contact`, `/demo`, `/trydemo-4`, `/home`, `/homebackup`, `/homenew2`) redirect to the nearest page through the `routes` list in `render.yaml`; the local preview reads the same list.

Each page is plain HTML. The parts every page shares live in `src/partials/` and are placed at build time wherever a page has the matching comment:

- `<!--head-->`: icons, fonts, stylesheet and script.
- `<!--header-->`: site name, navigation and the mobile menu button.
- `<!--form-->`: the contact form (used on Try a demo, and inside the contact band).
- `<!--contact-->`: the home page's "Contact us to learn more" band, which includes the form.
- `<!--footer-->`: location, contact details and the copyright year (`{{year}}` is the build year).

The `data-page` attribute on each page's `<html>` tag marks the matching navigation link as current. `vite.config.ts` does this work.

To change wording, edit the page's HTML file, or the partial for shared text. To add a page, create `<name>/index.html`, add it to `build.rollupOptions.input` in `vite.config.ts`, add a link in `src/partials/header.html`, and add it to `public/sitemap.xml`.

## Styling

`src/style.css` holds everything. It follows the Squarespace site: green `#31685f` header, footer and bands, Manrope headings, pill-shaped form fields, and full-width bands (`.band`, `.band-green`, `.band-light`, `.band-grey`, `.band-black`). Body text uses Atkinson Hyperlegible Next, the typeface of the Collection Paradise site (collectionparadise.com.au). There is one light theme.

## Contact form

`src/contact.ts` posts to the anonymous support endpoint that the Collection Paradise "Request a demo" form uses, which delivers to Teams:

```
https://collection-paradise-dev-server.onrender.com/api/support-tickets/anonymous
```

Messages arrive with the subject `Convivial Technologies website enquiry: <name>`. To send somewhere else, set `VITE_CONTACT_API_URL` as a build-time variable (on Render, or in `.env.local`) and rebuild. If sending fails, the form keeps what was typed and shows the contact email address.

## Video

The home page video is an embedded Vimeo player, shown with Vimeo's own poster and controls. To change it, edit the `src` of the `iframe` inside `.video-frame` in `index.html`.

## Deploy on Render

`render.yaml` describes a Static Site: build with `npm ci && npm run build`, publish `dist/`. Every page is a real file, so no rewrite rules are needed; the `routes` list holds redirects for old addresses, and unknown addresses fall through to `404.html`.

1. Push this repository to GitHub and create the Static Site in Render from it (New > Blueprint, or New > Static Site with the settings above).
2. Check the `onrender.com` address: `/`, `/trydemo` and `/team` return 200 without redirecting, `/about` redirects to `/team`, and a made-up address returns the not-found page. If the site was created as a plain Static Site and not from the blueprint, add the redirects from `render.yaml` by hand under Redirects/Rewrites in the Render dashboard.
3. Send one message through the contact form and confirm it arrives in Teams.
4. In Render, add `www.convivialtech.com.au` and `convivialtech.com.au` as custom domains, then point the domain's DNS records at Render as it instructs.
5. Once the new site is live on the domain, cancel the Squarespace site.
