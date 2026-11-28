// VS Code-Style Language Metadata & Tab Ghost-Text Inline Autocomplete Engine

export const VSCODE_LANGUAGES = [
  { id: 'cpp', label: 'C++', ext: 'main.cpp' },
  { id: 'python', label: 'Python', ext: 'main.py' },
  { id: 'javascript', label: 'JavaScript', ext: 'index.js' },
  { id: 'typescript', label: 'TypeScript', ext: 'index.ts' },
  { id: 'java', label: 'Java', ext: 'Main.java' },
  { id: 'c', label: 'C', ext: 'main.c' },
  { id: 'sql', label: 'SQL', ext: 'query.sql' },
  { id: 'html', label: 'HTML', ext: 'index.html' },
  { id: 'css', label: 'CSS', ext: 'styles.css' },
  { id: 'json', label: 'JSON', ext: 'config.json' },
  { id: 'bash', label: 'Bash', ext: 'script.sh' },
];

const SNIPPETS_BY_LANG = {
  cpp: [
    ['#include', ' <bits/stdc++.h>\nusing namespace std;'],
    ['using', ' namespace std;'],
    ['int main', '() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    return 0;\n}'],
    ['for', ' (int i = 0; i < n; i++) {\n    \n}'],
    ['while', ' (left <= right) {\n    \n}'],
    ['cout', ' << ans << endl;'],
    ['vector', '<int> nums;'],
    ['unordered_map', '<int, int> mp;'],
    ['if', ' (cond) {\n    \n}'],
  ],
  c: [
    ['#include', ' <stdio.h>'],
    ['int main', '(void) {\n    printf("Hello Nexo\\n");\n    return 0;\n}'],
    ['for', ' (int i = 0; i < n; i++) {\n    \n}'],
    ['printf', '("%d\\n", ans);'],
  ],
  python: [
    ['def ', 'solve():\n    pass'],
    ['if __name__', ' == "__main__":\n    solve()'],
    ['for ', 'i in range(n):\n    '],
    ['print(', 'f"Result: {ans}")'],
    ['import ', 'sys\ninput = sys.stdin.readline'],
    ['class ', 'Solution:\n    def solve(self, nums):\n        return 0'],
  ],
  javascript: [
    ['const ', 'handleAction = () => {\n    \n};'],
    ['function ', 'solve(arr) {\n    return arr;\n}'],
    ['async function ', 'fetchData(url) {\n    const res = await fetch(url);\n    return res.json();\n}'],
    ['console.', 'log("Debug:", data);'],
    ['for (let ', 'i = 0; i < arr.length; i++) {\n    \n}'],
    ['try', ' {\n    \n} catch (err) {\n    console.error(err);\n}'],
  ],
  typescript: [
    ['const ', 'handleAction = (): void => {\n    \n};'],
    ['interface ', 'UserProfile {\n    id: string;\n    name: string;\n}'],
    ['export async function ', 'getData<T>(url: string): Promise<T> {\n    const res = await fetch(url);\n    return res.json();\n}'],
    ['type ', 'Result<T> = { ok: true; data: T } | { ok: false; error: string };'],
  ],
  java: [
    ['public class ', 'Main {\n    public static void main(String[] args) {\n        System.out.println("Ready");\n    }\n}'],
    ['psvm', ' -> public static void main(String[] args) {\n    \n}'],
    ['System.out', '.println();'],
    ['for ', '(int i = 0; i < n; i++) {\n    \n}'],
  ],
  sql: [
    ['SELECT', ' * FROM users WHERE '],
    ['select', ' * from users where '],
    ['INSERT', ' INTO messages (sender_id, receiver_id, content) VALUES ();'],
    ['UPDATE', ' users SET avatar_url = "" WHERE id = "";'],
    ['CREATE TABLE', ' IF NOT EXISTS items (\n    id UUID PRIMARY KEY,\n    created_at TIMESTAMPTZ DEFAULT NOW()\n);'],
  ],
  html: [
    ['<!DOCTYPE', ' html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>Nexo</title>\n</head>\n<body>\n  \n</body>\n</html>'],
    ['<div', ' class="container"></div>'],
    ['<button', ' type="button">Click</button>'],
  ],
  css: [
    ['display:', ' flex;\nalign-items: center;\njustify-content: center;'],
    ['@media', ' (max-width: 768px) {\n  \n}'],
    ['background:', ' linear-gradient(135deg, #405DE6, #E1306C);'],
  ],
  json: [
    ['{', '\n  "name": "nexo-app",\n  "version": "1.0.0"\n}'],
    ['"scripts":', ' {\n  "dev": "vite",\n  "build": "vite build"\n}'],
  ],
  bash: [
    ['#!/bin/', 'bash\nset -euo pipefail'],
    ['npm ', 'run build'],
    ['git ', 'status -sb'],
  ],
};

export function getGhostSuggestion(code = '', cursorPos = 0, langId = 'cpp') {
  const beforeCursor = code.slice(0, cursorPos);
  const afterCursor = code.slice(cursorPos);
  // Only suggest when cursor is at end of a line or word boundary
  if (afterCursor && !/^[\r\n]/.test(afterCursor)) return '';
  const currentLine = beforeCursor.split('\n').pop() || '';
  const trimmed = currentLine.trimStart();
  if (!trimmed) return '';

  const list = SNIPPETS_BY_LANG[langId] || SNIPPETS_BY_LANG.cpp;
  for (const [trigger, completion] of list) {
    const fullSnippet = trigger + completion;
    if (trimmed.length >= 2 && fullSnippet.startsWith(trimmed) && fullSnippet.length > trimmed.length) {
      return fullSnippet.slice(trimmed.length);
    }
    if (trimmed === trigger) {
      return completion;
    }
  }
  return '';
}
