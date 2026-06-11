import React from 'react';
import { View, Text, StyleSheet, Linking } from 'react-native';

interface Props {
  content: string;
  isDreamMode?: boolean;
}

type InlineToken =
  | { type: 'text'; text: string }
  | { type: 'bold'; text: string }
  | { type: 'italic'; text: string }
  | { type: 'code'; text: string }
  | { type: 'link'; text: string; url: string };

type Block =
  | { type: 'h1'; tokens: InlineToken[] }
  | { type: 'h2'; tokens: InlineToken[] }
  | { type: 'h3'; tokens: InlineToken[] }
  | { type: 'paragraph'; tokens: InlineToken[] }
  | { type: 'codeBlock'; language: string; code: string }
  | { type: 'bulletList'; items: InlineToken[][] }
  | { type: 'orderedList'; items: InlineToken[][] }
  | { type: 'blockquote'; tokens: InlineToken[] }
  | { type: 'hr' };

function parseInline(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let remaining = text;

  while (remaining.length > 0) {
    // Bold **text**
    const boldMatch = remaining.match(/^\*\*(.+?)\*\*/);
    if (boldMatch) {
      tokens.push({ type: 'bold', text: boldMatch[1] });
      remaining = remaining.slice(boldMatch[0].length);
      continue;
    }
    // Inline code `text`
    const codeMatch = remaining.match(/^`(.+?)`/);
    if (codeMatch) {
      tokens.push({ type: 'code', text: codeMatch[1] });
      remaining = remaining.slice(codeMatch[0].length);
      continue;
    }
    // Italic *text* (must not match **)
    const italicMatch = remaining.match(/^\*(.+?)\*/);
    if (italicMatch) {
      tokens.push({ type: 'italic', text: italicMatch[1] });
      remaining = remaining.slice(italicMatch[0].length);
      continue;
    }
    // Link [text](url)
    const linkMatch = remaining.match(/^\[(.+?)\]\((.+?)\)/);
    if (linkMatch) {
      tokens.push({ type: 'link', text: linkMatch[1], url: linkMatch[2] });
      remaining = remaining.slice(linkMatch[0].length);
      continue;
    }
    // Plain text until next special char
    const nextSpecial = remaining.search(/[*`\[]/);
    if (nextSpecial === -1) {
      tokens.push({ type: 'text', text: remaining });
      break;
    }
    if (nextSpecial > 0) {
      tokens.push({ type: 'text', text: remaining.slice(0, nextSpecial) });
    }
    remaining = remaining.slice(nextSpecial);
  }

  return tokens;
}

function parseBlocks(content: string): Block[] {
  const rawLines = content.split('\n');
  const blocks: Block[] = [];
  let i = 0;

  while (i < rawLines.length) {
    const line = rawLines[i];

    // Blank line
    if (line.trim() === '') {
      i++;
      continue;
    }

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const language = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < rawLines.length && !rawLines[i].trim().startsWith('```')) {
        codeLines.push(rawLines[i]);
        i++;
      }
      blocks.push({ type: 'codeBlock', language, code: codeLines.join('\n') });
      i++;
      continue;
    }

    // HR
    if (/^[-*_]{3,}\s*$/.test(line.trim())) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    // Headers
    const h1Match = line.match(/^# (.+)/);
    if (h1Match) {
      blocks.push({ type: 'h1', tokens: parseInline(h1Match[1]) });
      i++;
      continue;
    }
    const h2Match = line.match(/^## (.+)/);
    if (h2Match) {
      blocks.push({ type: 'h2', tokens: parseInline(h2Match[1]) });
      i++;
      continue;
    }
    const h3Match = line.match(/^### (.+)/);
    if (h3Match) {
      blocks.push({ type: 'h3', tokens: parseInline(h3Match[1]) });
      i++;
      continue;
    }

    // Blockquote
    if (line.startsWith('> ')) {
      blocks.push({ type: 'blockquote', tokens: parseInline(line.slice(2)) });
      i++;
      continue;
    }

    // Unordered list
    const ulMatch = line.match(/^[-*] (.+)/);
    if (ulMatch) {
      const items: InlineToken[][] = [];
      while (i < rawLines.length && rawLines[i].match(/^[-*] (.+)/)) {
        items.push(parseInline(rawLines[i].replace(/^[-*] /, '')));
        i++;
      }
      blocks.push({ type: 'bulletList', items });
      continue;
    }

    // Ordered list
    const olMatch = line.match(/^\d+\. (.+)/);
    if (olMatch) {
      const items: InlineToken[][] = [];
      while (i < rawLines.length && rawLines[i].match(/^\d+\. (.+)/)) {
        items.push(parseInline(rawLines[i].replace(/^\d+\. /, '')));
        i++;
      }
      blocks.push({ type: 'orderedList', items });
      continue;
    }

    // Regular paragraph (collect lines until blank)
    const paraLines: string[] = [];
    while (i < rawLines.length && rawLines[i].trim() !== '') {
      paraLines.push(rawLines[i]);
      i++;
    }
    blocks.push({ type: 'paragraph', tokens: parseInline(paraLines.join('\n')) });
  }

  return blocks;
}

export function MarkdownRenderer({ content, isDreamMode }: Props) {
  const blocks = parseBlocks(content);

  return (
    <View>
      {blocks.map((block, idx) => renderBlock(block, idx, isDreamMode))}
    </View>
  );
}

function renderBlock(block: Block, key: number, dream?: boolean) {
  switch (block.type) {
    case 'h1':
      return (
        <Text key={key} style={[styles.h1, dream && styles.textDream]}>
          {renderTokens(block.tokens, dream)}
        </Text>
      );
    case 'h2':
      return (
        <Text key={key} style={[styles.h2, dream && styles.textDream]}>
          {renderTokens(block.tokens, dream)}
        </Text>
      );
    case 'h3':
      return (
        <Text key={key} style={[styles.h3, dream && styles.textDream]}>
          {renderTokens(block.tokens, dream)}
        </Text>
      );
    case 'paragraph':
      return (
        <Text key={key} style={styles.paragraph}>
          {renderTokens(block.tokens, dream)}
        </Text>
      );
    case 'codeBlock':
      return (
        <View key={key} style={[styles.codeBlock, dream && styles.codeBlockDream]}>
          <Text style={[styles.codeText, dream && styles.textDream]}>
            {block.code}
          </Text>
        </View>
      );
    case 'bulletList':
      return (
        <View key={key} style={styles.list}>
          {block.items.map((item, i) => (
            <Text key={i} style={styles.listItem}>
              {'  •  '}
              {renderTokens(item, dream)}
            </Text>
          ))}
        </View>
      );
    case 'orderedList':
      return (
        <View key={key} style={styles.list}>
          {block.items.map((item, i) => (
            <Text key={i} style={styles.listItem}>
              {`  ${i + 1}.  `}
              {renderTokens(item, dream)}
            </Text>
          ))}
        </View>
      );
    case 'blockquote':
      return (
        <View key={key} style={[styles.blockquote, dream && styles.blockquoteDream]}>
          <Text style={[styles.blockquoteText, dream && styles.textDream]}>
            {renderTokens(block.tokens, dream)}
          </Text>
        </View>
      );
    case 'hr':
      return <View key={key} style={[styles.hr, dream && styles.hrDream]} />;
    default:
      return null;
  }
}

function renderTokens(tokens: InlineToken[], dream?: boolean) {
  return tokens.map((t, i) => {
    switch (t.type) {
      case 'text':
        return (
          <Text key={i} style={[styles.text, dream && styles.textDream]}>
            {t.text}
          </Text>
        );
      case 'bold':
        return (
          <Text key={i} style={[styles.text, styles.bold, dream && styles.textDream]}>
            {t.text}
          </Text>
        );
      case 'italic':
        return (
          <Text key={i} style={[styles.text, styles.italic, dream && styles.textDream]}>
            {t.text}
          </Text>
        );
      case 'code':
        return (
          <Text key={i} style={[styles.inlineCode, dream && styles.inlineCodeDream]}>
            {t.text}
          </Text>
        );
      case 'link':
        return (
          <Text
            key={i}
            style={[styles.text, styles.link, dream && styles.linkDream]}
            onPress={() => Linking.openURL(t.url)}
          >
            {t.text}
          </Text>
        );
      default:
        return null;
    }
  });
}

const styles = StyleSheet.create({
  text: {
    fontSize: 15,
    lineHeight: 23,
    color: '#1A1A1A',
  },
  textDream: {
    color: 'rgba(238,235,250,0.92)',
  },
  bold: {
    fontWeight: '700',
  },
  italic: {
    fontStyle: 'italic',
  },
  link: {
    color: '#4A90D9',
    textDecorationLine: 'underline',
  },
  linkDream: {
    color: 'rgba(160,170,240,0.9)',
  },
  inlineCode: {
    fontFamily: 'Courier',
    fontSize: 13,
    backgroundColor: 'rgba(0,0,0,0.06)',
    color: '#D63384',
    paddingHorizontal: 4,
    borderRadius: 4,
  },
  inlineCodeDream: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    color: 'rgba(220,190,240,0.9)',
  },
  codeBlock: {
    backgroundColor: '#F5F5F5',
    borderRadius: 8,
    padding: 12,
    marginVertical: 6,
  },
  codeBlockDream: {
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  codeText: {
    fontFamily: 'Courier',
    fontSize: 13,
    lineHeight: 20,
    color: '#1A1A1A',
  },
  h1: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
    marginTop: 12,
    color: '#1A1A1A',
  },
  h2: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
    marginTop: 10,
    color: '#1A1A1A',
  },
  h3: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
    marginTop: 8,
    color: '#1A1A1A',
  },
  paragraph: {
    marginBottom: 6,
  },
  list: {
    marginVertical: 4,
  },
  listItem: {
    flexDirection: 'row',
    marginBottom: 3,
    lineHeight: 23,
  },
  blockquote: {
    borderLeftWidth: 3,
    borderLeftColor: '#D0D0D0',
    paddingLeft: 10,
    marginVertical: 6,
  },
  blockquoteDream: {
    borderLeftColor: 'rgba(255,255,255,0.15)',
  },
  blockquoteText: {
    color: '#6B6B6B',
    fontSize: 15,
    lineHeight: 23,
  },
  hr: {
    height: 1,
    backgroundColor: '#E0E0E0',
    marginVertical: 12,
  },
  hrDream: {
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
});
