// Injected into the page after vendor/axe.min.js, on demand, once the main scan has already rendered.
// Runs the engine over the live DOM in the extension's isolated world and returns mapped findings.
// It reads the page only; nothing is sent anywhere and the page is never modified.
import { axeRunOptions, mapAxeResults, type AxeRunLike } from '../rules/accessibility/map-axe';
import type { A11yResult } from '../shared/types';

/** Reused by overlapping callers so one page never runs the engine twice at the same time. */
let inFlight: Promise<A11yResult> | undefined;

async function run(): Promise<A11yResult> {
  inFlight ??= execute().finally(() => {
    inFlight = undefined; // a later Rescan must get a fresh run
  });
  return inFlight;
}

async function execute(): Promise<A11yResult> {
  const axe = globalThis.axe;
  if (!axe) return { status: 'failed', findings: [], error: 'The accessibility engine was not loaded.' };
  try {
    const results = (await axe.run(document, axeRunOptions())) as AxeRunLike;
    return { status: 'completed', findings: mapAxeResults(results) };
  } catch (error) {
    return { status: 'failed', findings: [], error: error instanceof Error ? error.message : String(error) };
  }
}

globalThis.__pagequalisA11y = { run };
