/**
 * Bezoekersstatistieken (Google Analytics 4) — centrale configuratie.
 *
 * De meet-ID is publiek (staat in elke pagina) en dus geen secret.
 * PUBLIC_GA4_ID overschrijft de standaard; een lege waarde zet de meting uit.
 * Testbuilds (fixture) en testomgevingen (PUBLIC_NOINDEX_SITE=1) meten nooit:
 * die mogen de cijfers van productie niet vervuilen.
 *
 * De tag zelf wordt alleen na toestemming geladen: zie public/scripts/consent.js
 * en components/global/ConsentBanner.astro.
 */
import { isFixtureBuild } from '../content/source';

const DEFAULT_GA4_ID = 'G-3VB9FNZW8E';

const configured = (import.meta.env.PUBLIC_GA4_ID as string | undefined) ?? DEFAULT_GA4_ID;

export const ga4Id: string | null = /^G-[A-Z0-9]+$/.test(configured.trim()) ? configured.trim() : null;

export const analyticsEnabled: boolean =
  ga4Id !== null && !isFixtureBuild && import.meta.env.PUBLIC_NOINDEX_SITE !== '1';
