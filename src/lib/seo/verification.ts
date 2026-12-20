/**
 * Verificatietags van externe diensten, centraal op één plek (BaseLayout zet ze in <head>).
 * Alleen publieke codes; geen secrets.
 */
export const SITE_VERIFICATION: { name: string; content: string }[] = [
  // Pinterest: website claimen voor account JouwGezinsleven (20-12-2026). Nodig voor Auto-publish via /pinterest/*.xml.
  { name: 'p:domain_verify', content: 'a6d07c5d692d571e5e22f88d5c677d4f' },
];
