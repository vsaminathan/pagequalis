// Removes core-js's legacy-browser fallback for Object.create from axe-core's readable build.
//
// Why: the Chrome Web Store flagged that fallback as obfuscated code ('java' + SCRIPT + ':', ActiveXObject, ...).
// It only runs where Object.create does not exist (Internet Explorer 8 and older), and this extension targets
// Chrome 116+, so the code could never run. Everything else in axe.js is shipped exactly as published.
//
// The patch is deliberately strict: it throws unless the expected block is found exactly once, so a new axe-core
// version cannot silently bring the code back (or silently change what we ship).

const START = "      var GT = '>';\n";
const END = "        return Properties === void 0 ? result : definePropertiesModule.f(result, Properties);\n      };\n";

const REPLACEMENT = [
  '      // PageQualis: core-js legacy fallback for Object.create removed (see scripts/axe-patch.mjs).',
  '      // Chrome 116+ always has Object.create. The next two lines keep the original key registration.',
  "      var IE_PROTO = sharedKey('IE_PROTO');",
  '      hiddenKeys[IE_PROTO] = true;',
  '      module.exports = Object.create;',
  '',
].join('\n');

/** @param {string} source contents of node_modules/axe-core/axe.js */
export function patchAxe(source) {
  const text = source.replace(/\r\n/g, '\n');
  const starts = text.split(START).length - 1;
  const start = text.indexOf(START);
  const end = text.indexOf(END, start);
  if (starts !== 1 || end === -1) {
    throw new Error('axe-patch: expected Object.create fallback block not found exactly once; review the axe-core upgrade.');
  }
  const patched = text.slice(0, start) + REPLACEMENT + text.slice(end + END.length);
  for (const forbidden of ['ActiveXObject', "'java' +", 'scriptTag']) {
    if (patched.includes(forbidden)) throw new Error(`axe-patch: "${forbidden}" is still present after patching.`);
  }
  return patched;
}
