/**
 * Monaco 按需加载：只在打开脚本面板时才拉这个大 chunk。
 * 真正碰 monaco 的代码都在 monaco.core.ts（只允许动态 import），这里只做语言与主题注册。
 */
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';

type Monaco = typeof import('monaco-editor/esm/vs/editor/editor.api.js');

let ready: Promise<Monaco> | null = null;

const KEYWORDS = [
  'indicator', 'strategy', 'plot', 'plotshape', 'plotchar', 'plotarrow', 'plotcandle', 'plotbar',
  'hline', 'fill', 'bgcolor', 'barcolor', 'alertcondition', 'alert', 'input', 'ta', 'math', 'str',
  'array', 'matrix', 'map', 'request', 'color', 'label', 'line', 'box', 'table', 'linefill', 'polyline',
  'var', 'varip', 'if', 'else', 'for', 'to', 'while', 'switch', 'break', 'continue', 'return', 'import',
  'export', 'type', 'method', 'and', 'or', 'not', 'true', 'false', 'na',
];

export function loadMonaco() {
  if (ready) return ready;
  (self as any).MonacoEnvironment = {
    getWorker: () => new EditorWorker(),
  };
  ready = import('./monaco.core').then(({ default: monaco }) => {
    if (!monaco.languages.getLanguages().some((l) => l.id === 'pine')) {
      monaco.languages.register({ id: 'pine' });
      monaco.languages.setMonarchTokensProvider('pine', {
        defaultToken: '',
        keywords: KEYWORDS,
        tokenizer: {
          root: [
            [/\/\/.*$/, 'comment'],
            [/"([^"\\]|\\.)*$/, 'string.invalid'],
            [/"/, { token: 'string.quote', bracket: '@open', next: '@string' }],
            [/'[^']*'/, 'string'],
            [/\b\d+(\.\d+)?\b/, 'number'],
            [/[a-zA-Z_$][\w$.]*/, { cases: { '@keywords': 'keyword', '@default': 'identifier' } }],
            [/[{}()[\]]/, '@brackets'],
            [/[<>](?!@symbols)/, '@brackets'],
            [/[=!<>]=?/, 'operator'],
          ],
          string: [
            [/[^\\"]+/, 'string'],
            [/\\./, 'string.escape.invalid'],
            [/"/, { token: 'string.quote', bracket: '@close', next: '@pop' }],
          ],
        },
      } as any);

      monaco.languages.setLanguageConfiguration('pine', {
        comments: { lineComment: '//' },
        brackets: [
          ['{', '}'],
          ['[', ']'],
          ['(', ')'],
        ],
        autoClosingPairs: [
          { open: '{', close: '}' },
          { open: '[', close: ']' },
          { open: '(', close: ')' },
          { open: '"', close: '"' },
          { open: "'", close: "'" },
        ],
      });

      monaco.editor.defineTheme('otl-dark', {
        base: 'vs-dark',
        inherit: true,
        rules: [],
        colors: {
          'editor.background': '#12161f',
          'editor.lineHighlightBackground': '#1a1f2b',
          'editorLineNumber.foreground': '#4a5162',
          'editorGutter.background': '#12161f',
        },
      });
      monaco.editor.defineTheme('otl-light', {
        base: 'vs',
        inherit: true,
        rules: [],
        colors: { 'editor.background': '#ffffff' },
      });
    }
    return monaco;
  });
  return ready;
}
