import { useMemo } from 'react';
import { Bot, User } from 'lucide-react';
import { parseAiResponse } from '../../utils/parseAiResponse';
import { ChatIngredientCard } from './ChatIngredientCard';
import type { ChatMessage as ChatMessageType } from '../../store/chatStore';

interface Props {
  message: ChatMessageType;
}

/** Lightweight markdown: **bold**, *italic*, `code`, ### headers, lists, paragraph breaks */
function renderMarkdown(text: string): (string | JSX.Element)[] {
  const parts: (string | JSX.Element)[] = [];
  let key = 0;

  // Split into paragraphs first (double newline), then lines
  const paragraphs = text.split(/\n{2,}/);
  for (let p = 0; p < paragraphs.length; p++) {
    if (p > 0) {
      parts.push(<span key={`pb-${key++}`} className="block h-3" />);
    }

    const lines = paragraphs[p].split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (i > 0) parts.push(<br key={`br-${key++}`} />);

      // Headings: ### text
      const headingMatch = line.match(/^(#{1,3})\s+(.+)/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const cls = level === 1
          ? 'text-[15px] font-bold mt-2 mb-1'
          : level === 2
            ? 'text-[14px] font-bold mt-1.5 mb-0.5'
            : 'text-[13px] font-semibold mt-1 mb-0.5';
        parts.push(
          <span key={`h-${key++}`} className={`block text-[var(--fg)] ${cls}`}>
            {renderInlineMarkdown(headingMatch[2], key)}
          </span>,
        );
        key++;
        continue;
      }

      // Horizontal rule
      if (/^[-*_]{3,}\s*$/.test(line)) {
        parts.push(<span key={`hr-${key++}`} className="block h-px bg-[var(--border-light)] my-2" />);
        key++;
        continue;
      }

      // List items (- or *)
      if (/^[-*]\s/.test(line)) {
        parts.push(
          <span key={`li-${key++}`} className="flex gap-1.5 ml-1">
            <span className="text-[var(--fg-dim)]">{'\u2022'}</span>
            <span>{renderInlineMarkdown(line.slice(2), key)}</span>
          </span>,
        );
        key++;
        continue;
      }

      // Numbered list items
      if (/^\d+\.\s/.test(line)) {
        const numMatch = line.match(/^(\d+)\.\s/);
        parts.push(
          <span key={`li-${key++}`} className="flex gap-1.5 ml-1">
            <span className="text-[var(--fg-dim)] tabular-nums">{numMatch?.[1]}.</span>
            <span>{renderInlineMarkdown(line.slice(numMatch![0].length), key)}</span>
          </span>,
        );
        key++;
        continue;
      }

      parts.push(...renderInlineMarkdown(line, key));
      key++;
    }
  }

  return parts;
}

function renderInlineMarkdown(text: string, baseKey: number): (string | JSX.Element)[] {
  const parts: (string | JSX.Element)[] = [];
  let key = baseKey * 100;

  // Match: **bold**, *italic*, `code` — order matters: ** before *
  const regex = /(\*\*(.+?)\*\*|\*(.+?)\*|`([^`]+)`)/g;
  let lastIdx = 0;
  for (const match of text.matchAll(regex)) {
    if (match.index! > lastIdx) {
      parts.push(text.slice(lastIdx, match.index!));
    }
    if (match[2]) {
      // **bold**
      parts.push(<strong key={`b-${key++}`} className="font-semibold">{match[2]}</strong>);
    } else if (match[3]) {
      // *italic*
      parts.push(<em key={`i-${key++}`}>{match[3]}</em>);
    } else if (match[4]) {
      // `code`
      parts.push(
        <code key={`c-${key++}`} className="px-1 py-0.5 rounded bg-[var(--hover-bg)] text-[var(--fg)] text-[12px] font-mono">
          {match[4]}
        </code>,
      );
    }
    lastIdx = match.index! + match[0].length;
  }
  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }

  return parts;
}

export function ChatMessage({ message }: Props) {
  const isUser = message.role === 'user';

  const rendered = useMemo(() => {
    if (isUser) return null;
    const segments = parseAiResponse(message.content);
    return segments.map((seg, i) => {
      if (seg.type === 'ingredient') {
        return <ChatIngredientCard key={i} ingredientId={seg.ingredientId} name={seg.name} />;
      }
      return <span key={i}>{renderMarkdown(seg.content)}</span>;
    });
  }, [message.content, isUser]);

  if (isUser) {
    return (
      <div className="flex justify-end gap-2">
        <div className="max-w-[85%] px-4 py-2.5 rounded-2xl rounded-br-md bg-[var(--fg)] text-white text-[13px] leading-relaxed">
          {message.content}
        </div>
        <div className="w-7 h-7 rounded-full bg-[var(--hover-bg)] border border-[var(--border-light)] flex items-center justify-center shrink-0 mt-0.5">
          <User size={13} className="text-[var(--fg-muted)]" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-2">
      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-50 to-indigo-100 border border-blue-200/50 flex items-center justify-center shrink-0 mt-0.5">
        <Bot size={13} className="text-blue-600" />
      </div>
      <div className="max-w-[85%] px-4 py-2.5 rounded-2xl rounded-bl-md bg-white border border-[var(--border-light)] text-[13px] text-[var(--fg)] leading-relaxed">
        {rendered}
        {message.isStreaming && (
          <span className="inline-block w-1.5 h-4 ml-0.5 bg-blue-500 rounded-sm animate-pulse align-middle" />
        )}
      </div>
    </div>
  );
}
