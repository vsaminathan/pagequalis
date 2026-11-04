import type { A11yResult, ScanResult } from './types';

export interface PageQualisPageApi {
  scan(): Promise<ScanResult>;
}

export interface PageQualisA11yApi {
  run(): Promise<A11yResult>;
}

/** The slice of the axe-core API this extension uses. The engine is injected as a file, never imported. */
export interface AxeApi {
  run(context: Document, options: Record<string, unknown>): Promise<unknown>;
}

declare global {
  // Set by the injected scanner in the extension's isolated world only.
  var __pagequalis: PageQualisPageApi | undefined;
  // Set by the injected accessibility runner, in the same isolated world.
  var __pagequalisA11y: PageQualisA11yApi | undefined;
  // Provided by vendor/axe.min.js once it has been injected.
  var axe: AxeApi | undefined;
}
