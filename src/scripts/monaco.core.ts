/**
 * Monaco 的实际打包入口 —— 这个文件只允许被 `import()` 动态加载。
 *
 * 为什么要单独拆一个文件：`monaco.ts` 会被 ScriptPanel 静态 import，如果 contrib 的
 * 副作用 import 写在 monaco.ts 里，Rollup 会把这些模块算进主 chunk（实测主包从 484KB
 * 涨到 2959KB）。把它们收进本文件、只以 `import('./monaco.core')` 的方式触达，才能让
 * 整块代码待在异步 chunk 里。
 *
 * 用 editor.api 而不是 editor.main：editor.main 会把 58 个 contrib（TS/JSON/CSS/HTML
 * 语言服务、代码镜头、diff 编辑器……）全打进来，实测 3.7MB / gzip 971KB，还会额外产出
 * 7MB 的 ts.worker。这里只补 9 个纯编辑体验相关的 contrib，语言服务一个不要。
 */
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api.js';

import 'monaco-editor/esm/vs/editor/contrib/find/browser/findController.js';
import 'monaco-editor/esm/vs/editor/contrib/bracketMatching/browser/bracketMatching.js';
import 'monaco-editor/esm/vs/editor/contrib/clipboard/browser/clipboard.js';
import 'monaco-editor/esm/vs/editor/contrib/comment/browser/comment.js';
import 'monaco-editor/esm/vs/editor/contrib/contextmenu/browser/contextmenu.js';
import 'monaco-editor/esm/vs/editor/contrib/folding/browser/folding.js';
import 'monaco-editor/esm/vs/editor/contrib/hover/browser/hoverContribution.js';
import 'monaco-editor/esm/vs/editor/contrib/linesOperations/browser/linesOperations.js';
import 'monaco-editor/esm/vs/editor/contrib/wordHighlighter/browser/wordHighlighter.js';

export default monaco;
