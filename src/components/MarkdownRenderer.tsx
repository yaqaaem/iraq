import React, { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { isSafeHttpUrl } from '../lib/text';
import { ACTIVE_ITEMS } from '../data/catalog';

const activeRoutes = new Set(ACTIVE_ITEMS.map((item) => item.route));

type MdBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4; text: string; id: string }
  | { type: 'paragraph'; text: string }
  | { type: 'blockquote'; lines: string[] }
  | { type: 'code'; lang: string; content: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'hr' };

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  return /^\|?[\s:\-|]+\|?$/.test(trimmed);
}

export function parseMarkdownToBlocks(markdown: string): MdBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: MdBlock[] = [];
  let i = 0;
  let headingIdx = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1; // skip closing fence
      blocks.push({ type: 'code', lang, content: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // Heading
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      headingIdx += 1;
      const level = headingMatch[1].length as 1 | 2 | 3 | 4;
      blocks.push({
        type: 'heading',
        level,
        text: headingMatch[2].trim(),
        id: `sec-${headingIdx}`,
      });
      i += 1;
      continue;
    }

    // Table
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'blockquote', lines: qLines });
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'list', ordered: false, items });
      continue;
    }

    // Ordered list
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+[.)]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+[.)]\s+/, ''));
        i += 1;
      }
      blocks.push({ type: 'list', ordered: true, items });
      continue;
    }

    // Paragraph (consume until blank line or next structural block)
    const pLines: string[] = [trimmed];
    i += 1;
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('>') &&
      !/^[-*+]\s+/.test(lines[i].trim()) &&
      !/^\d+[.)]\s+/.test(lines[i].trim()) &&
      !(lines[i].trim().includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      pLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push({ type: 'paragraph', text: pLines.join(' ') });
  }

  return blocks;
}

function renderInline(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const pattern =
    /(\[([^\]]+)\]\(((?:https?:\/\/|#\/)[^\s)]+)\)|`([^`]+)`|\*\*([^*]+)\*\*|(https?:\/\/[^\s<>()]+))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }

    if (match[2] && match[3]) {
      const label = match[2];
      const href = match[3];
      if (activeRoutes.has(href)) {
        tokens.push(<a key={key++} href={href} className="font-bold text-teal-700 dark:text-teal-300 underline underline-offset-2 hover:opacity-80">{label}</a>);
      } else if (isSafeHttpUrl(href)) {
        tokens.push(
          <a
            key={key++}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-bold text-teal-700 dark:text-teal-300 underline decoration-2 underline-offset-2 hover:opacity-80"
          >
            <span>{label}</span>
            <ExternalLink className="size-3 shrink-0" />
          </a>
        );
      } else {
        tokens.push(label);
      }
    } else if (match[4]) {
      tokens.push(
        <code
          key={key++}
          className="rounded bg-[var(--paper-2)] border border-[var(--edge)] px-1.5 py-0.5 font-mono text-[0.88em] font-bold text-[var(--ink)] ltr-inline"
        >
          {match[4]}
        </code>
      );
    } else if (match[5]) {
      tokens.push(
        <strong key={key++} className="font-black text-[var(--ink)]">
          {match[5]}
        </strong>
      );
    } else if (match[6]) {
      const href = match[6].replace(/[.,;:!?،؛]+$/, '');
      const trailing = match[6].slice(href.length);
      if (isSafeHttpUrl(href)) {
        tokens.push(
          <a
            key={key++}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-mono text-xs font-bold text-teal-700 dark:text-teal-300 underline break-all ltr-inline"
          >
            <span>{href}</span>
            <ExternalLink className="size-3 shrink-0" />
          </a>
        );
      } else {
        tokens.push(href);
      }
      if (trailing) tokens.push(trailing);
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

const CopyableCodeBlock: React.FC<{ content: string; lang: string }> = ({ content, lang }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="my-3 rounded-lg border-2 border-[var(--edge)] bg-[var(--paper-2)] overflow-hidden">
      <div className="flex items-center justify-between border-b border-[var(--edge)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-bold text-[var(--ink-3)]">
        <span className="font-mono uppercase">{lang || 'متن آماده کپی'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[var(--ink)] hover:bg-[var(--hover)] cursor-pointer"
        >
          {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
          <span>{copied ? 'کپی شد' : 'کپی'}</span>
        </button>
      </div>
      <pre className="p-3.5 text-xs sm:text-[13px] leading-relaxed overflow-x-auto whitespace-pre-wrap text-[var(--ink)] font-sans">
        {content}
      </pre>
    </div>
  );
};

interface MarkdownRendererProps {
  markdown: string;
  fontSize?: 'sm' | 'md' | 'lg';
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ markdown, fontSize = 'md' }) => {
  const blocks = parseMarkdownToBlocks(markdown);
  const sizeClass =
    fontSize === 'lg'
      ? 'text-base sm:text-[17px] leading-8 sm:leading-9'
      : fontSize === 'sm'
      ? 'text-xs sm:text-[13px] leading-6'
      : 'text-sm leading-7';

  return (
    <div className={`space-y-3.5 text-[var(--ink-2)] ${sizeClass}`}>
      {blocks.map((block, idx) => {
        if (block.type === 'hr') {
          return <hr key={idx} className="my-5 border-[var(--edge)]" />;
        }

        if (block.type === 'heading') {
          if (block.level === 1) {
            return (
              <h1
                key={idx}
                id={block.id}
                className="text-xl sm:text-2xl font-black text-[var(--ink)] pt-1 pb-2 border-b-2 border-[var(--edge)]"
              >
                {renderInline(block.text)}
              </h1>
            );
          }
          if (block.level === 2) {
            return (
              <h2
                key={idx}
                id={block.id}
                className="text-base sm:text-lg font-black text-[var(--ink)] pt-4 pb-1.5 border-b border-[var(--line-soft)]"
              >
                {renderInline(block.text)}
              </h2>
            );
          }
          if (block.level === 3) {
            return (
              <h3
                key={idx}
                id={block.id}
                className="text-sm sm:text-base font-extrabold text-[var(--ink)] pt-2"
              >
                {renderInline(block.text)}
              </h3>
            );
          }
          return (
            <h4 key={idx} id={block.id} className="text-sm font-extrabold text-[var(--ink)] pt-1">
              {renderInline(block.text)}
            </h4>
          );
        }

        if (block.type === 'paragraph') {
          return (
            <p key={idx} className="leading-7">
              {renderInline(block.text)}
            </p>
          );
        }

        if (block.type === 'blockquote') {
          return (
            <blockquote
              key={idx}
              className="rounded-lg border-s-4 border-[var(--edge-strong)] bg-[var(--yellow)]/15 px-4 py-3 text-xs sm:text-sm text-[var(--ink)] space-y-1.5"
            >
              {block.lines.map((l, j) => (
                <p key={j}>{renderInline(l)}</p>
              ))}
            </blockquote>
          );
        }

        if (block.type === 'code') {
          return <CopyableCodeBlock key={idx} content={block.content} lang={block.lang} />;
        }

        if (block.type === 'list') {
          const Tag = block.ordered ? 'ol' : 'ul';
          return (
            <Tag
              key={idx}
              className={`space-y-1.5 ps-5 ${block.ordered ? 'list-decimal' : 'list-disc'}`}
            >
              {block.items.map((item, j) => (
                <li key={j} className="leading-7">
                  {renderInline(item)}
                </li>
              ))}
            </Tag>
          );
        }

        if (block.type === 'table') {
          return (
            <div
              key={idx}
              className="my-3 overflow-x-auto rounded-lg border-2 border-[var(--edge)] bg-[var(--surface)]"
            >
              <table className="w-full text-xs sm:text-[13px] text-right border-collapse">
                <thead>
                  <tr className="bg-[var(--paper-2)] border-b-2 border-[var(--edge)]">
                    {block.headers.map((h, hi) => (
                      <th key={hi} className="px-3 py-2 font-black text-[var(--ink)] whitespace-nowrap">
                        {renderInline(h)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line-soft)]">
                  {block.rows.map((row, ri) => (
                    <tr key={ri} className="hover:bg-[var(--paper-2)]/60">
                      {row.map((cell, ci) => (
                        <td key={ci} className="px-3 py-2 align-top text-[var(--ink-2)]">
                          {renderInline(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        return null;
      })}
    </div>
  );
};
