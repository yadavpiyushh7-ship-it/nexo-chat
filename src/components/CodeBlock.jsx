import React, { useState } from 'react';
import { Copy, Check, Sparkles, Code2 } from 'lucide-react';

const LANGUAGE_LABELS = {
  cpp: 'C++',
  'c++': 'C++',
  py: 'Python',
  python: 'Python',
  js: 'JavaScript',
  javascript: 'JavaScript',
  sql: 'SQL',
  java: 'Java',
  ts: 'TypeScript',
};

const KEYWORDS = new Set([
  'int', 'long', 'double', 'float', 'bool', 'char', 'void', 'string', 'auto', 'const',
  'vector', 'unordered_map', 'map', 'set', 'pair', 'class', 'struct', 'public', 'private',
  'return', 'if', 'else', 'for', 'while', 'do', 'break', 'continue', 'switch', 'case',
  'def', 'import', 'from', 'as', 'in', 'not', 'and', 'or', 'True', 'False', 'None', 'self',
  'function', 'let', 'var', 'async', 'await', 'try', 'catch', 'new', 'export', 'default',
  'SELECT', 'FROM', 'WHERE', 'JOIN', 'INNER', 'LEFT', 'GROUP', 'BY', 'ORDER', 'HAVING',
  'INSERT', 'INTO', 'VALUES', 'UPDATE', 'DELETE', 'CREATE', 'TABLE', 'INDEX', 'ON', 'AS',
  'select', 'from', 'where', 'join', 'group', 'by', 'order', 'having', 'count', 'distinct',
  'include', 'using', 'namespace', 'std', 'cout', 'cin', 'endl', 'max', 'min', 'true', 'false'
]);

function highlightLine(line) {
  // Handle single-line comments first
  const commentIdx = (() => {
    const slashIdx = line.indexOf('//');
    const hashIdx = line.indexOf('#');
    const sqlIdx = line.indexOf('--');
    const candidates = [slashIdx, hashIdx, sqlIdx].filter((i) => i !== -1);
    if (candidates.length === 0) return -1;
    // Ignore #include preprocessor slightly or highlight nicely
    if (line.trim().startsWith('#include')) return -1;
    return Math.min(...candidates);
  })();

  const codePart = commentIdx !== -1 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx !== -1 ? line.slice(commentIdx) : '';

  // Tokenize strings, words, numbers, symbols safely
  const tokenRegex = /("(?:\\.|[^"])*"|'(?:\\.|[^'])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b|#include)/g;
  const parts = [];
  let lastIndex = 0;
  let match;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(codePart)) !== null) {
    if (match.index > lastIndex) {
      parts.push(<span key={`p_${keyIdx++}`}>{codePart.slice(lastIndex, match.index)}</span>);
    }
    const token = match[0];
    if (token.startsWith('"') || token.startsWith("'")) {
      parts.push(<span key={`p_${keyIdx++}`} className="text-emerald-300">{token}</span>);
    } else if (token === '#include') {
      parts.push(<span key={`p_${keyIdx++}`} className="text-pink-400 font-semibold">{token}</span>);
    } else if (/^\d/.test(token)) {
      parts.push(<span key={`p_${keyIdx++}`} className="text-amber-300">{token}</span>);
    } else if (KEYWORDS.has(token)) {
      parts.push(<span key={`p_${keyIdx++}`} className="text-sky-300 font-semibold">{token}</span>);
    } else {
      parts.push(<span key={`p_${keyIdx++}`}>{token}</span>);
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < codePart.length) {
    parts.push(<span key={`p_${keyIdx++}`}>{codePart.slice(lastIndex)}</span>);
  }

  if (commentPart) {
    parts.push(<span key={`c_${keyIdx++}`} className="text-slate-400 italic">{commentPart}</span>);
  }

  return parts.length > 0 ? parts : '\u00A0';
}

/**
 * Parses message text into text & fenced ```lang code ``` segments
 */
export function parseMessageSegments(text) {
  if (!text) return [];
  const regex = /```([a-zA-Z0-9+#_-]*)[ \t]*\r?\n([\s\S]*?)```/g;
  const segments = [];
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const plain = text.slice(lastIndex, match.index).trim();
      if (plain) segments.push({ type: 'text', content: plain });
    }
    segments.push({
      type: 'code',
      language: (match[1] || 'cpp').toLowerCase(),
      code: match[2].replace(/\r?\n$/, ''),
    });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    const rest = text.slice(lastIndex).trim();
    if (rest) segments.push({ type: 'text', content: rest });
  }

  return segments;
}

function indexToAlphaLabel(idx) {
  let n = idx;
  let out = '';
  do {
    out = String.fromCharCode(97 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return `${out})`;
}

function cleanResidualSymbols(str) {
  return String(str || '')
    .replace(/\*/g, '')
    .replace(/(?:^|\s)-{3,}(?=\s|$)/g, ' ');
}

/**
 * Renders inline rich text cleanly without leaking raw asterisks or --- dividers:
 * **bold**, *bold*, _italic_, ~strikethrough~, `inline code`, clickable URLs
 */
export function renderFormattedInlineText(text, onExternalLinkClick = null) {
  if (!text) return null;
  const normalized = String(text).replace(/\*{3}([^*\n]+?)\*{3}/g, '**$1**');
  const pattern = /(https?:\/\/[^\s<>"{}|\\^`[\]]+|upi:\/\/[^\s<>"{}|\\^`[\]]+|`[^`\n]+`|\*\*[^*\n]+?\*\*|\*[^*\n]+?\*|_[^_\n]+_|~[^~\n]+~)/g;
  const parts = [];
  let lastIdx = 0;
  let match;
  let key = 0;

  while ((match = pattern.exec(normalized)) !== null) {
    if (match.index > lastIdx) {
      const plain = cleanResidualSymbols(normalized.slice(lastIdx, match.index));
      if (plain) parts.push(<React.Fragment key={`t_${key++}`}>{plain}</React.Fragment>);
    }
    const token = match[0];
    if (/^(https?:\/\/|upi:\/\/)/i.test(token)) {
      parts.push(
        <a
          key={`u_${key++}`}
          href={token}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => {
            if (onExternalLinkClick) {
              e.preventDefault();
              e.stopPropagation();
              onExternalLinkClick(token);
            }
          }}
          className="underline text-[#027eb5] dark:text-sky-400 hover:opacity-80 break-all cursor-pointer"
        >
          {token}
        </a>
      );
    } else if (token.startsWith('`')) {
      parts.push(
        <code
          key={`c_${key++}`}
          className="px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/15 font-mono text-[12.5px]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**')) {
      const inner = cleanResidualSymbols(token.slice(2, -2));
      parts.push(
        <strong key={`bb_${key++}`} className="font-semibold">
          {inner}
        </strong>
      );
    } else if (token.startsWith('*')) {
      const inner = cleanResidualSymbols(token.slice(1, -1));
      parts.push(
        <strong key={`b_${key++}`} className="font-semibold">
          {inner}
        </strong>
      );
    } else if (token.startsWith('_')) {
      parts.push(
        <em key={`i_${key++}`} className="italic">
          {cleanResidualSymbols(token.slice(1, -1))}
        </em>
      );
    } else if (token.startsWith('~')) {
      parts.push(
        <del key={`s_${key++}`} className="line-through opacity-80">
          {cleanResidualSymbols(token.slice(1, -1))}
        </del>
      );
    }
    lastIdx = pattern.lastIndex;
  }

  if (lastIdx < normalized.length) {
    const rest = cleanResidualSymbols(normalized.slice(lastIdx));
    if (rest) parts.push(<React.Fragment key={`t_${key++}`}>{rest}</React.Fragment>);
  }
  return parts;
}

/**
 * Universal chat message formatter (headings, bold, numbered lists, alphabetical sub-points).
 * Intended for plain/markdown text outside fenced ```code``` blocks.
 */
export function formatChatContent(text, onExternalLinkClick = null) {
  if (!text) return null;
  const lines = String(text).split(/\r?\n/);
  const blocks = [];
  let alphaIdx = 0;

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();

    // Skip raw horizontal dividers like ---, ***, ___
    if (/^([-*_])\1{2,}$/.test(trimmed)) {
      alphaIdx = 0;
      return;
    }

    // Preserve vertical paragraph spacing without leaking stray whitespace
    if (!trimmed) {
      alphaIdx = 0;
      if (blocks.length > 0 && blocks[blocks.length - 1]?.type !== 'spacer') {
        blocks.push({ type: 'spacer', key: `sp_${idx}` });
      }
      return;
    }

    // Markdown headings (# to ######): strip hashes & render bold
    const headingMatch = rawLine.match(/^\s*#{1,6}\s+(.+)$/);
    if (headingMatch) {
      alphaIdx = 0;
      const headingBody = headingMatch[1].replace(/\*{1,3}([^*\n]+?)\*{1,3}/g, '$1').replace(/\*/g, '').trim();
      blocks.push(
        <div key={`h_${idx}`} className="font-bold text-[15px] leading-snug pt-1">
          {renderFormattedInlineText(headingBody, onExternalLinkClick)}
        </div>
      );
      return;
    }

    // Numbered lists (1., 2., 3.)
    const numberedMatch = rawLine.match(/^\s*(\d+\.)\s+(.+)$/);
    if (numberedMatch) {
      alphaIdx = 0;
      blocks.push(
        <div key={`num_${idx}`} className="flex items-start gap-1.5 pl-0.5 leading-[1.42]">
          <span className="font-bold flex-shrink-0">{numberedMatch[1]}</span>
          <span className="flex-1 min-w-0">
            {renderFormattedInlineText(numberedMatch[2], onExternalLinkClick)}
          </span>
        </div>
      );
      return;
    }

    // Already alphabetical lists (a), b), c))
    const alphaExistingMatch = rawLine.match(/^\s*([a-zA-Z]\))\s+(.+)$/);
    if (alphaExistingMatch) {
      blocks.push(
        <div key={`alp_ex_${idx}`} className="flex items-start gap-1.5 pl-3 leading-[1.42]">
          <span className="font-semibold flex-shrink-0">{alphaExistingMatch[1].toLowerCase()}</span>
          <span className="flex-1 min-w-0">
            {renderFormattedInlineText(alphaExistingMatch[2], onExternalLinkClick)}
          </span>
        </div>
      );
      return;
    }

    // Unordered bullets (* , - , • ) -> alphabetical a), b), c) resetting per block
    const bulletMatch = rawLine.match(/^\s*(?:[-*•◦]+)\s+(.+)$/);
    if (bulletMatch) {
      const label = indexToAlphaLabel(alphaIdx++);
      blocks.push(
        <div key={`bul_${idx}`} className="flex items-start gap-1.5 pl-3 leading-[1.42]">
          <span className="font-semibold flex-shrink-0">{label}</span>
          <span className="flex-1 min-w-0">
            {renderFormattedInlineText(bulletMatch[1], onExternalLinkClick)}
          </span>
        </div>
      );
      return;
    }

    // Normal paragraph line
    alphaIdx = 0;
    blocks.push(
      <div key={`p_${idx}`} className="leading-[1.42]">
        {renderFormattedInlineText(rawLine, onExternalLinkClick)}
      </div>
    );
  });

  // Drop trailing spacer and map spacer entries cleanly
  while (blocks.length > 0 && blocks[blocks.length - 1]?.type === 'spacer') {
    blocks.pop();
  }

  return blocks.map((b) =>
    b?.type === 'spacer' ? <div key={b.key} className="h-1.5" /> : b
  );
}

/**
 * Strip raw markdown syntax for single-line sidebar message previews
 */
export function stripMarkdownForPreview(text = '') {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, '[Code Snippet]')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/^\s*([-*_])\1{2,}\s*$/gm, ' ')
    .replace(/\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export default function CodeBlock({ language = 'cpp', code = '', onExplainCode }) {
  const [copied, setCopied] = useState(false);

  const normalizedLang = String(language || 'cpp').toLowerCase();
  const badgeLabel = LANGUAGE_LABELS[normalizedLang] || normalizedLang.toUpperCase();

  const handleCopy = (e) => {
    e.stopPropagation();
    try {
      navigator.clipboard?.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const lines = String(code).split('\n');

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="my-1.5 rounded-xl overflow-hidden border border-slate-700/70 bg-[#0d1117] text-[#e6edf3] shadow-md text-left max-w-full min-w-[240px]"
    >
      {/* Code Header Bar */}
      <div className="px-3 py-1.5 bg-[#161b22] border-b border-slate-700/60 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <Code2 className="w-3.5 h-3.5 text-sky-400" />
          <span className="px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-300 text-[10.5px] font-bold tracking-wide uppercase">
            {badgeLabel}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {onExplainCode && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onExplainCode(code, badgeLabel);
              }}
              className="px-2 py-1 rounded-md bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
              title="Explain Code / Logic with AI"
            >
              <Sparkles className="w-3 h-3" />
              <span>Explain</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopy}
            className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 text-slate-200 text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
            title="Copy Code"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                <span className="text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>Copy Code</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Syntax-Highlighted Code Body */}
      <pre className="p-3 overflow-x-auto text-[12.5px] leading-relaxed font-mono select-text cursor-text">
        <code>
          {lines.map((line, i) => (
            <div key={i} className="table-row">
              <span className="table-cell pr-3 text-right select-none text-slate-600 text-[11px]">
                {i + 1}
              </span>
              <span className="table-cell whitespace-pre">{highlightLine(line)}</span>
            </div>
          ))}
        </code>
      </pre>
    </div>
  );
}
