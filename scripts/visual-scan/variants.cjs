/**
 * Reads every module's style options straight from src/types.ts, so a new
 * module or a new style is scanned without anyone listing it here.
 */
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const WANTED = /style|preset|layout|shape|variant|view|appearance/;
const NOT_LOOKS = /font|border_style|text_|_action|outline_style|hover|line_style|animation/;

module.exports = function variants(file = path.resolve(__dirname, '../../src/types.ts')) {
  const src = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const aliases = {};
  const interfaces = [];
  src.forEachChild(n => {
    if (ts.isTypeAliasDeclaration(n)) aliases[n.name.text] = n.type;
    if (ts.isInterfaceDeclaration(n)) interfaces.push(n);
  });
  const literals = t => {
    if (!t) return null;
    if (ts.isUnionTypeNode(t)) {
      const all = t.types.filter(x => x.kind !== ts.SyntaxKind.UndefinedKeyword).map(literals);
      return all.includes(null) ? null : all.flat();
    }
    if (ts.isLiteralTypeNode(t) && ts.isStringLiteral(t.literal)) return [t.literal.text];
    if (ts.isTypeReferenceNode(t) && aliases[t.typeName.text]) return literals(aliases[t.typeName.text]);
    return null;
  };
  const out = [];
  for (const i of interfaces) {
    let type = null;
    const keys = [];
    for (const m of i.members) {
      if (!ts.isPropertySignature(m) || !m.name) continue;
      const key = m.name.getText();
      const values = literals(m.type);
      if (key === 'type' && values) type = values[0];
      else if (values && values.length > 1 && WANTED.test(key) && !NOT_LOOKS.test(key)) keys.push([key, values]);
    }
    if (type) for (const [key, values] of keys) for (const value of values) out.push({ type, key, value });
  }
  return out;
};
