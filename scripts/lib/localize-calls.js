/**
 * Finds every `localize('key', lang, 'English fallback')` call in src/ using the
 * TypeScript parser, so translation scripts can tell which keys the code uses.
 * @module scripts/lib/localize-calls
 */
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const LOCALIZE_FNS = new Set(['localize', 'localizeWithLogging']);

/** @param {string} dir @param {string[]} out */
function walk(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '__tests__') continue;
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p, out);
    else if (/\.ts$/.test(entry.name) && !/\.(test|spec|d)\.ts$/.test(entry.name)) out.push(p);
  }
  return out;
}

/** @param {import('typescript').Node} node */
function literalText(node) {
  if (!node) return undefined;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  return undefined;
}

/**
 * Finds small helpers in a file that only prefix a key and call localize, e.g.
 *   function t(lang, key, fallback) { return localize(`editor.floorplan.${key}`, lang, fallback); }
 *   const t = (k, f) => localize(`editor.light.${k}`, lang, f);
 *   private _t(key, fallback) { return localize(`hub.themes.${key}`, this._lang, fallback); }
 * so calls like t(lang, 'done', 'Done') count as editor.floorplan.done.
 * @param {import('typescript').SourceFile} sf
 * @returns {Map<string, { prefix: string; keyIdx: number; fbIdx: number }>}
 */
function findWrappers(sf) {
  /** @type {Map<string, { prefix: string; keyIdx: number; fbIdx: number }>} */
  const wrappers = new Map();
  /** @param {import('typescript').Node | undefined} body */
  const callIn = body => {
    if (!body) return undefined;
    if (ts.isCallExpression(body)) return body;
    if (ts.isParenthesizedExpression(body)) return callIn(body.expression);
    if (ts.isBlock(body) && body.statements.length === 1) {
      const st = body.statements[0];
      if (ts.isReturnStatement(st)) return callIn(st.expression);
    }
    return undefined;
  };
  /** @param {string} name @param {import('typescript').SignatureDeclaration & { body?: import('typescript').Node }} fn */
  const consider = (name, fn) => {
    const call = callIn(fn.body);
    if (!call || !ts.isIdentifier(call.expression) || !LOCALIZE_FNS.has(call.expression.text)) return;
    const [keyArg, , fbArg] = call.arguments;
    if (!keyArg || !ts.isTemplateExpression(keyArg) || keyArg.templateSpans.length !== 1) return;
    const span = keyArg.templateSpans[0];
    if (span.literal.text !== '' || !ts.isIdentifier(span.expression)) return;
    const params = fn.parameters.map(p => (ts.isIdentifier(p.name) ? p.name.text : ''));
    const keyIdx = params.indexOf(span.expression.text);
    const fbIdx = fbArg && ts.isIdentifier(fbArg) ? params.indexOf(fbArg.text) : -1;
    if (keyIdx < 0) return;
    wrappers.set(name, { prefix: keyArg.head.text, keyIdx, fbIdx });
  };
  /** @param {import('typescript').Node} node */
  const visit = node => {
    if (ts.isFunctionDeclaration(node) && node.name) consider(node.name.text, node);
    else if (ts.isMethodDeclaration(node) && ts.isIdentifier(node.name)) consider(node.name.text, node);
    else if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))
    )
      consider(node.name.text, node.initializer);
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return wrappers;
}

/**
 * @param {string} srcDir absolute path to src/
 * @returns {{ key: string; fallback?: string; file: string; line: number }[]}
 */
function findLocalizeCalls(srcDir) {
  const root = path.dirname(srcDir);
  /** @type {{ key: string; fallback?: string; file: string; line: number }[]} */
  const calls = [];
  for (const file of walk(srcDir, [])) {
    const text = fs.readFileSync(file, 'utf8');
    if (!text.includes('localize')) continue;
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const wrappers = findWrappers(sf);
    /** @param {import('typescript').Node} node */
    const visit = node => {
      if (ts.isCallExpression(node)) {
        const callee = node.expression;
        const name = ts.isIdentifier(callee)
          ? callee.text
          : ts.isPropertyAccessExpression(callee)
            ? callee.name.text
            : '';
        if (LOCALIZE_FNS.has(name) && node.arguments.length >= 1) {
          const key = literalText(node.arguments[0]);
          if (key) {
            calls.push({
              key,
              fallback: literalText(node.arguments[2]),
              file: path.relative(root, file).split(path.sep).join('/'),
              line: sf.getLineAndCharacterOfPosition(node.getStart()).line + 1,
            });
          }
        } else if (wrappers.has(name)) {
          const w = /** @type {{ prefix: string; keyIdx: number; fbIdx: number }} */ (wrappers.get(name));
          const key = literalText(node.arguments[w.keyIdx]);
          if (key) {
            calls.push({
              key: w.prefix + key,
              fallback: w.fbIdx >= 0 ? literalText(node.arguments[w.fbIdx]) : undefined,
              file: path.relative(root, file).split(path.sep).join('/'),
              line: sf.getLineAndCharacterOfPosition(node.getStart()).line + 1,
            });
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return calls;
}

module.exports = { findLocalizeCalls };
