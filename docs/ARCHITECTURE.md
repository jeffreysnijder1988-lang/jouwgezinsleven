# Architecture

## Doel

JouwGezinsleven moet honderden tot duizenden contentitems kunnen verwerken zonder dat iedere publieke URL als afzonderlijke handgemaakte webpagina onderhouden hoeft te worden.

## Hoofdarchitectuur

Sanity
↓
Astro data layer
↓
Layouts + components
↓
Static generation
↓
HTML / CSS / minimale JS
↓
cPanel

Waar actuele externe data nodig is:

Extern platform/API
↓
source adapter
↓
normalisatie
↓
JouwGezinsleven component
↓
publieke pagina

## Frontend

Gebruik Astro als basis.

Prioriteit:

1. statische HTML;
2. server/build-time data;
3. minimale client-side JavaScript;
4. interactieve islands alleen wanneer nodig.

Gebruik geen volledige client-side SPA voor gewone contentpagina's.

## Content

Sanity is source of truth voor:

- redactionele artikelen;
- onderwerpen;
- levensfasen;
- auteurs;
- redactionele landingspagina's;
- eigen gidsen;
- interne relaties;
- SEO-data;
- curated netwerkverwijzingen.

Sanity is NIET source of truth voor:

- Lomamo voorraad;
- Lomamo prijzen;
- opvangaanbiedersaccounts;
- speeltuinabonnementen;
- boekingen;
- bestellingen;
- externe platformvoorraad;
- transactionele CRM-data.

## Componentstructuur

Richt minimaal in:

src/
  components/
    global/
    content/
    cards/
    navigation/
    seo/
    network/
    ui/

  layouts/
    BaseLayout.astro
    ArticleLayout.astro
    HubLayout.astro
    ListingLayout.astro
    LandingLayout.astro

  pages/

  lib/
    sanity/
    seo/
    schema/
    network/
    helpers/

  styles/
    tokens.css
    global.css
    typography.css
    utilities.css

(Status 2026-09-29: ListingLayout en LandingLayout worden pas toegevoegd wanneer er een paginatype is dat ze nodig heeft. Daarnaast bestaat `lib/content/` als data access layer met de centrale route-registry.)

## BaseLayout

Iedere publieke pagina loopt via BaseLayout.

BaseLayout beheert minimaal:

- html/head
- metadata
- canonical
- Open Graph
- favicon
- globale styles
- Header
- main
- Footer

Pagina's mogen deze onderdelen niet dupliceren.

## Source adapters

Externe Studio Cutter-data wordt benaderd via adapters.

Voorbeeld:

src/lib/network/lomamo.ts
src/lib/network/welkespeeltuin.ts
src/lib/network/opvangkiezer.ts
src/lib/network/vakantiemetjongekinderen.ts

Publieke componenten mogen niet rechtstreeks allerlei externe API-structuren kennen.

Adapter:

externe data
↓
gestandaardiseerd intern object
↓
component

Hierdoor kan een externe backend later veranderen zonder de hele site te herschrijven.

## Deployment

De productiebuild is volledig statisch (`dist/`) en vereist geen Node-runtime op de server.

```
Sanity publish ─webhook→ GitHub repository_dispatch ─→ GitHub Actions "Publish"
   build (npm run build, perspective "published") → QA (qa-dist) → deploy-poort (verify-dist)
   → release-artifact (90 dagen) → scripts/deploy.sh (SFTP/FTPS, gefaseerd, manifest-gebaseerd)
   → cPanel document root → live verificatie
```

- Git is de source of truth voor code; Sanity voor content. De pipeline schrijft niets terug naar Git of Sanity.
- Deploy alleen na een geslaagde build, QA en deploy-poort. Een lopende deploy wordt nooit onderbroken; de nieuwste content wint.
- Alleen bestanden die de pipeline zelf plaatste, worden ooit verwijderd (manifest). De document root wordt nooit geleegd.
- Rollback: een eerdere release-artifact opnieuw deployen (`workflow_dispatch` met `rollback_run_id`), of de pre-deploy-snapshot terugzetten.
- Volledige beschrijving, secrets en procedures: `AUTOMATION_AND_PUBLISHING.md`.

Code-locaties: `.github/workflows/publish.yml`, `scripts/deploy.sh`, `scripts/verify-dist.mjs`, `scripts/qa-dist.mjs`, `scripts/sanity-webhook.mjs`, `deploy/sanity-webhook.json`.

## Statistieken en toestemming (20-12-2026)

Bezoekersstatistieken lopen via Google Analytics 4 (property JouwGezinsleven, meet-ID `G-3VB9FNZW8E`, onder het Studio Cutter-account).

- Configuratie: `src/lib/analytics/index.ts`. `PUBLIC_GA4_ID` overschrijft de meet-ID; een lege waarde zet de meting uit. Fixture-builds en testomgevingen (`PUBLIC_NOINDEX_SITE=1`) meten nooit.
- De tag staat op één plek: `BaseLayout` rendert `components/global/ConsentBanner.astro`, dat `public/scripts/consent.js` laadt. Geen inline scripts (CSP).
- Consent Mode v2, variant "basic": alles staat standaard op `denied` en er wordt niets van Google geladen. Pas na toestemming wordt `analytics_storage` `granted` en `gtag.js` opgehaald. Advertentiesignalen blijven altijd `denied`.
- De keuze staat in `localStorage` (`jgl-consent`) en vervalt na een half jaar. De knop "Cookie-instellingen" in de footer opent de melding opnieuw; intrekken wist de `_ga`-cookies.
- De CSP in `public/.htaccess` staat `*.googletagmanager.com`, `*.google-analytics.com` en `*.analytics.google.com` toe. Een extra dienst (bijvoorbeeld advertenties) vraagt een aanpassing van de CSP, de melding en de privacyverklaring.
- De privacyverklaring (`page-privacy` in Sanity) moet de meting beschrijven vóórdat de tag live staat.

## Zoeken op de site (29-12-2026)

De zoekknop in de header opent een venster dat zoekt met Pagefind: een statische index, geen server of externe dienst.

- Bouwen: `npm run build` draait na `astro build` automatisch `npm run search:index`; de index staat in `dist/pagefind/`. `npx astro build` alleen maakt geen index.
- Code: knop in `SiteHeader`, venster in `components/global/SiteSearch.astro`, logica in `public/scripts/search.js`. De index laadt pas als iemand het venster opent.
- Wat vindbaar is: `<main>` van alle inhoudspagina's (`data-pagefind-body` in `BaseLayout`), behalve de homepage, de 404 en noindex-pagina's. Herhaalde blokken (kaarten, "Lees ook", bronnen, netwerk) hebben `data-pagefind-ignore`. Geef nieuwe herhaalde blokken dat attribuut ook.
- `public/.htaccess`: `'wasm-unsafe-eval'` in de CSP en de uitzondering voor `pagefind-entry.json` zijn nodig; zonder een van beide werkt zoeken niet.
- `scripts/deploy.sh`: `pagefind-entry.json` gaat pas live na de indexbestanden (fase B) en oude indexbestanden blijven één release staan.
- `scripts/verify-dist.mjs` blokkeert de deploy als de index ontbreekt of te weinig pagina's bevat.
- Zoekopdrachten worden niet gemeten of bewaard.

## Pinterest-feeds (20-12-2026)

Pins worden niet via een API of Make geplaatst, maar via Auto-publish van Pinterest: per bord leest Pinterest een RSS-feed en maakt van elk nieuw item binnen 24 uur een pin.

- Bron: het veld `pinterest` op `article` in Sanity (staande pin-afbeelding, bord, datum "in de feed vanaf", optioneel eigen titel en beschrijving).
- Route: `src/pages/pinterest/[board].xml.ts`, query `PINTEREST_ITEMS_QUERY`. Eén feed per bord dat minstens één item heeft. Testbuilds (noindex) krijgen geen feeds.
- Spreiding: de nachtelijke build (04:10 UTC) zet items met de datum van vandaag in de feed.
- Website-verificatie: `src/lib/seo/verification.ts` (meta `p:domain_verify`), via BaseLayout.
- Nieuw bord: waarde toevoegen in het schema (`studio/schemaTypes/documents/article.ts`) en de feed `/pinterest/<bord>.xml` koppelen in Pinterest onder Auto-publish.

## Environment variables

API keys en secrets:

- nooit hardcoden;
- nooit committen;
- via environment variables (lokaal `.env`, in CI GitHub Secrets/Environments);
- alleen publieke tokens naar clientcode wanneer technisch noodzakelijk en veilig.

## Performance

Voorkom:

- zware clientbundles;
- onnodige libraries;
- duplicated JS;
- layout shifts;
- enorme afbeeldingen;
- third-party scripts zonder duidelijke functie.

## Architectuurwijzigingen

Een fundamentele wijziging aan stack, routing, datamodel of source-of-truth moet eerst worden beschreven voordat deze wordt geïmplementeerd.

## Zwangerschap week voor week (23-10-2026)

- Sanity-typen: `pregnancyWeek` (één per week; week 1–3 samen via `weekStart`), `pregnancyMilestone` (afspraken/regelzaken met weekFrom–weekTo), `trimesterInfo` (3x, alarmsignalen) en singleton `pregnancyHub` (tekst weekoverzicht).
- Routes via de route-registry onder de pijler met ID `pillar-zwanger` (`PREGNANCY_PILLAR_ID` in `lib/sanity/queries.ts`): `/zwanger/<n>-weken-zwanger/` en `/zwanger/week-voor-week/`. Gerenderd door `pages/[pillar]/[slug].astro` met `PregnancyWeekLayout` en `PregnancyHubLayout`.
- Een week komt alleen online met `reviewStatus = approved`, minimaal 2 bronnen en een publicatiedatum die niet in de toekomst ligt; anders een buildwaarschuwing.
- Weekoverzicht is noindex tot er 6 indexeerbare weken zijn (`PREGNANCY_HUB_MIN_INDEXABLE`).
- Geen medische review (besluit 23-10-2026): Article-schema, geen MedicalWebPage, vaste disclaimer in de template. CI controleert dit.
