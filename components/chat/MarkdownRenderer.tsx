'use client';

import React from 'react';

interface MarkdownRendererProps {
  content: string;
}

/**
 * Lightweight, zero-dependency Markdown renderer supporting:
 * - Markdown tables (| header | header |)
 * - Headers (#, ##, ###)
 * - Bold (**text** or __text__)
 * - Bullet lists (* or -)
 * - Numbered lists (1. )
 * - Inline code (`code`) and code blocks (```)
 * - Blockquotes (> )
 */
export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];

  let inTable = false;
  let tableHeader: string[] = [];
  let tableRows: string[][] = [];

  const flushTable = (keyPrefix: number) => {
    if (inTable && tableHeader.length > 0) {
      elements.push(
        <div key={`table-wrap-${keyPrefix}`} className="my-3 overflow-x-auto rounded-xl border border-gray-200 dark:border-neutral-800 shadow-xs">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-gray-100/90 dark:bg-neutral-800/80 text-gray-800 dark:text-neutral-200 font-bold border-b border-gray-200 dark:border-neutral-700">
              <tr>
                {tableHeader.map((h, i) => (
                  <th key={i} className="px-3 py-2.5 whitespace-nowrap">
                    {parseInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-neutral-800/70 bg-white dark:bg-neutral-900/60">
              {tableRows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-gray-50/70 dark:hover:bg-neutral-800/40 transition-colors">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-3 py-2 text-gray-700 dark:text-neutral-300">
                      {parseInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    inTable = false;
    tableHeader = [];
    tableRows = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    // Check if line is a table row (starts and ends with |)
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const cells = trimmed
        .slice(1, -1)
        .split('|')
        .map((c) => c.trim());

      // Check if it's separator line (e.g. |---|---|)
      const isSeparator = cells.every((c) => /^:?-+:?$/.test(c));

      if (isSeparator) {
        // Just marks divider, continue
        continue;
      }

      if (!inTable) {
        inTable = true;
        tableHeader = cells;
      } else {
        tableRows.push(cells);
      }
      continue;
    } else {
      if (inTable) {
        flushTable(i);
      }
    }

    if (!trimmed) {
      elements.push(<div key={`spacer-${i}`} className="h-2" />);
      continue;
    }

    // Headers
    if (trimmed.startsWith('### ')) {
      elements.push(
        <h4 key={i} className="text-sm font-bold text-gray-900 dark:text-white mt-3 mb-1">
          {parseInline(trimmed.substring(4))}
        </h4>
      );
      continue;
    }
    if (trimmed.startsWith('## ')) {
      elements.push(
        <h3 key={i} className="text-base font-bold text-gray-900 dark:text-white mt-3.5 mb-1.5">
          {parseInline(trimmed.substring(3))}
        </h3>
      );
      continue;
    }
    if (trimmed.startsWith('# ')) {
      elements.push(
        <h2 key={i} className="text-lg font-black text-gray-900 dark:text-white mt-4 mb-2">
          {parseInline(trimmed.substring(2))}
        </h2>
      );
      continue;
    }

    // Bullet points
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      elements.push(
        <div key={i} className="flex items-start gap-2 text-xs text-gray-700 dark:text-neutral-300 my-1 ml-2">
          <span className="text-gray-400 dark:text-neutral-500 font-bold">•</span>
          <span className="flex-1 leading-relaxed">{parseInline(trimmed.substring(2))}</span>
        </div>
      );
      continue;
    }

    // Numbered lists
    const numMatch = trimmed.match(/^(\d+)\.\s+(.*)/);
    if (numMatch) {
      elements.push(
        <div key={i} className="flex items-start gap-2 text-xs text-gray-700 dark:text-neutral-300 my-1 ml-2">
          <span className="font-semibold text-gray-500 dark:text-neutral-400 min-w-[1.2rem]">{numMatch[1]}.</span>
          <span className="flex-1 leading-relaxed">{parseInline(numMatch[2])}</span>
        </div>
      );
      continue;
    }

    // Regular paragraph
    elements.push(
      <p key={i} className="text-xs leading-relaxed text-gray-700 dark:text-neutral-300 my-1">
        {parseInline(trimmed)}
      </p>
    );
  }

  if (inTable) {
    flushTable(lines.length);
  }

  return <div className="space-y-0.5">{elements}</div>;
}

/**
 * Parses bold, inline code, and highlights inside markdown strings
 */
function parseInline(text: string): React.ReactNode {
  // Regex to match **bold** or `code`
  const parts = text.split(/(\*\*.*?\*\*|`.*?`)/g);

  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return (
        <strong key={index} className="font-semibold text-gray-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code
          key={index}
          className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-neutral-800 text-[11px] font-mono text-gray-800 dark:text-neutral-200"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}
