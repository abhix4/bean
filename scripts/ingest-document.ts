// Local-first by default. The bounded Phase 1 path remains available with --legacy.
if (process.argv.includes('--legacy')) {
  process.argv = process.argv.filter((arg) => arg !== '--legacy');
  await import('./knowledge/legacy-ingest.ts');
} else {
  await import('./knowledge/cli.ts');
}
export {};
