/**
 * No text is left in the code, and none is read too early. The language is chosen when the app starts, so a text read
 * at module level would stay Finnish.
 */
import { parseSync } from 'vite';
import { describe, expect, it } from 'vitest';

const sources = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>(['../**/*.ts', '!../**/*.test.ts', '!../texts/**', '!../**/fixtures.ts'], { query: '?raw', import: 'default', eager: true }),
  ).map(([key, code]) => [key.replace('../', ''), code]),
);

/** Every file outside src/texts/ but the tests: these may import the texts only through the index. */
const importers = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>(['../**/*.ts', '!../**/*.test.ts', '!../texts/**'], { query: '?raw', import: 'default', eager: true }),
  ).map(([key, code]) => [key.replace('../', ''), code]),
);

/** Finnish literals that stay in the code for good, by file under src/: file names, message templates and the like. */
const ALLOWED: Record<string, readonly string[]> = {};

/** Files whose texts have not been moved to src/texts/ yet. Each one leaves the list when its texts do. */
const NOT_MOVED: readonly string[] = [
  'app.ts',
  'domain/accents.ts',
  'domain/amount.ts',
  'domain/bookkeeping/attachment.ts',
  'domain/bookkeeping/index.ts',
  'domain/bookkeeping/reconcile.ts',
  'domain/bookkeeping/report.ts',
  'domain/bookkeeping/settings.ts',
  'domain/bookkeeping/settlements.ts',
  'domain/bookkeeping/statement.ts',
  'domain/catalogue.ts',
  'domain/debts.ts',
  'domain/legacy/migrate.ts',
  'domain/links.ts',
  'domain/reference.ts',
  'domain/settings.ts',
  'domain/taxman/debts.ts',
  'domain/taxman/events.ts',
  'domain/taxman/index.ts',
  'domain/taxman/mapping.ts',
  'domain/taxman/match.ts',
  'domain/taxman/messages.ts',
  'domain/taxman/own-event.ts',
  'domain/taxman/payments.ts',
  'domain/taxman/registrations.ts',
  'domain/taxman/settings.ts',
  'domain/taxman/xlsx.ts',
  'domain/template.ts',
  'domain/transfer.ts',
  'ui/bookkeeping/cards.ts',
  'ui/bookkeeping/results.ts',
  'ui/bookkeeping/view.ts',
  'ui/debts/rows.ts',
  'ui/debts/view.ts',
  'ui/event-dialog.ts',
  'ui/help/view.ts',
  'ui/references/dialog.ts',
  'ui/references/rows.ts',
  'ui/references/view.ts',
  'ui/saved-list.ts',
  'ui/settings-view.ts',
  'ui/start-view.ts',
  'ui/summary.ts',
  'ui/taxman/mapping.ts',
  'ui/taxman/results.ts',
  'ui/taxman/view.ts',
];

interface Node {
  readonly type: string;
  readonly start: number;
  readonly [field: string]: unknown;
}

const isNode = (value: unknown): value is Node => typeof value === 'object' && value !== null && typeof (value as Node).type === 'string';

const children = (node: Node): Node[] => Object.values(node).flat().filter(isNode);

function parse(path: string, code: string): Node {
  const { program, errors } = parseSync(path, code);
  if (errors.length > 0) throw new Error(`${path}: ${errors[0]!.message}`);
  return program as unknown as Node;
}

/** The string literals and template parts that have ä or ö. */
function finnishLiterals(path: string, code: string): string[] {
  const found: string[] = [];
  const visit = (node: Node) => {
    const value =
      node.type === 'Literal' ? node.value : node.type === 'TemplateElement' ? (node.value as { cooked: string | null; raw: string }).cooked : null;
    if (typeof value === 'string' && /[äöÄÖ]/.test(value)) found.push(value);
    children(node).forEach(visit);
  };
  visit(parse(path, code));
  return found;
}

/** The absolute path under /src/ that a file, at this path under src/, imports. */
const resolved = (path: string, source: string) => new URL(source, `file:///src/${path}`).pathname;
const TEXTS_INDEX = /^\/src\/texts(\/index)?(\.ts)?$/;

/** What the file imports from inside src/texts/ past the index. */
function importsPastTheIndex(path: string, code: string): string[] {
  const found: string[] = [];
  const visit = (node: Node) => {
    const source = isNode(node.source) ? node.source.value : null;
    if (typeof source === 'string' && source.startsWith('.')) {
      const target = resolved(path, source);
      if (target.startsWith('/src/texts/') && !TEXTS_INDEX.test(target)) found.push(`${path}: ${source}`);
    }
    children(node).forEach(visit);
  };
  visit(parse(path, code));
  return found;
}

const FUNCTIONS = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression']);
/** Parts of the tree that name a binding without reading it. */
const NOT_A_READ = new Set(['ImportDeclaration', 'TSTypeAnnotation', 'TSTypeAliasDeclaration', 'TSInterfaceDeclaration', 'TSTypeQuery', 'TSTypeReference', 'TSTypeParameterInstantiation']);
const LIVE = new Set(['texts', 'language']);

/** Where the file, at this path under src/, reads the imported `texts` or `language` outside every function body. */
function moduleLevelReads(path: string, code: string): string[] {
  const program = parse(path, code);
  const names = new Set<string>();
  const namespaces = new Set<string>();
  for (const node of children(program)) {
    if (node.type !== 'ImportDeclaration') continue;
    if (!TEXTS_INDEX.test(resolved(path, (node.source as { value: string }).value))) continue;
    for (const specifier of node.specifiers as Node[]) {
      const local = (specifier.local as { name: string }).name;
      if (specifier.type === 'ImportNamespaceSpecifier') namespaces.add(local);
      else if (LIVE.has((specifier.imported as { name?: string } | undefined)?.name ?? '')) names.add(local);
    }
  }

  const found: string[] = [];
  const report = (node: Node) => found.push(`${path}:${code.slice(0, node.start).split('\n').length}`);
  const visit = (node: Node) => {
    if (FUNCTIONS.has(node.type) || NOT_A_READ.has(node.type)) return;
    if (node.type === 'Identifier') {
      if (names.has(node.name as string)) report(node);
    } else if (node.type === 'MemberExpression') {
      const object = node.object as Node;
      const property = node.property as Node;
      if (namespaces.has(object.name as string) && LIVE.has(property.name as string)) report(node);
      visit(object);
      if (node.computed) visit(property);
    } else if ('key' in node && 'computed' in node) {
      // A property's or class member's name is no read, unless it is computed.
      if (node.computed) visit(node.key as Node);
      if (isNode(node.value)) visit(node.value);
    } else {
      children(node).forEach(visit);
    }
  };
  visit(program);
  return found;
}

describe('the finder of module-level reads', () => {
  const reads = (code: string) => moduleLevelReads('a.ts', `import { texts } from './texts';\n${code}`);

  it('finds a text read at module level', () => {
    expect(reads('const A = texts.common.cancel;')).toEqual(['a.ts:2']);
    expect(reads('const o = { [texts.common.cancel]: 1 };')).toEqual(['a.ts:2']);
    expect(reads('class A { static b = texts.common.cancel; }')).toEqual(['a.ts:2']);
  });

  it('lets a function read a text', () => {
    expect(reads('const f = () => texts.common.cancel;')).toEqual([]);
    expect(reads('function f(a = texts.common.cancel) { return a; }')).toEqual([]);
    expect(reads('const o = { get a() { return texts.common.cancel; } };')).toEqual([]);
  });

  it('follows the imported binding', () => {
    const renamed = "import { texts as words, language as chosen } from '../texts/index';\nconst A = words.common;\nconst B = chosen;";
    expect(moduleLevelReads('ui/a.ts', renamed)).toEqual(['ui/a.ts:2', 'ui/a.ts:3']);
    expect(moduleLevelReads('a.ts', "import * as all from './texts';\nconst A = all.texts;")).toEqual(['a.ts:2']);
  });

  it('is not fooled by other things called texts', () => {
    expect(reads('const p = { texts: 1 };\nconst A = p.texts;\ntype B = typeof texts;')).toEqual([]);
    expect(moduleLevelReads('a.ts', "import { texts } from './other';\nconst A = texts;")).toEqual([]);
  });
});

describe('the finder of imports past the index', () => {
  it('lets the index be imported', () => {
    const code = "import { texts } from '../texts';\nimport type { Texts } from '../texts/index';\nimport './texts';";
    expect(importsPastTheIndex('ui/a.ts', code)).toEqual([]);
  });

  it('finds every other way in', () => {
    const code = "import { fi } from '../texts/fi';\nexport * from '../texts/en/common';\nconst r = () => import('../texts/render');";
    expect(importsPastTheIndex('ui/a.ts', code)).toEqual(['ui/a.ts: ../texts/fi', 'ui/a.ts: ../texts/en/common', 'ui/a.ts: ../texts/render']);
  });
});

describe('the sources', () => {
  it('imports the texts only through the index', () => {
    expect(Object.entries(importers).flatMap(([path, code]) => importsPastTheIndex(path, code))).toEqual([]);
  });

  it('reads no text at module level', () => {
    expect(Object.entries(sources).flatMap(([path, code]) => moduleLevelReads(path, code))).toEqual([]);
  });

  const left = new Map(
    Object.entries(sources).map(([path, code]) => [path, finnishLiterals(path, code).filter((text) => !ALLOWED[path]?.includes(text))]),
  );

  it('has no Finnish outside the text files', () => {
    expect([...left].filter(([path, found]) => found.length > 0 && !NOT_MOVED.includes(path))).toEqual([]);
  });

  it('lists no file or literal that is already gone', () => {
    expect(NOT_MOVED.filter((path) => !left.get(path)?.length)).toEqual([]);
    const gone = Object.entries(ALLOWED).flatMap(([path, allowed]) => {
      const found = finnishLiterals(path, sources[path] ?? '');
      return allowed.filter((text) => !found.includes(text)).map((text) => `${path}: ${text}`);
    });
    expect(gone).toEqual([]);
  });
});
