// The small subset of Markdown the versioned legal texts use (src/account/legal/*): "# " and
// "## " headings, paragraphs (lines joined until a blank line), "- " lists whose items may wrap
// on indented lines, and **bold**. The texts are ours and versioned, but they are still turned
// into data, never into HTML, so nothing in them can become markup.
export interface InlineSegment {
  text: string;
  strong: boolean;
}

export type LegalBlock =
  | { type: "h1" | "h2"; text: string }
  | { type: "p"; content: InlineSegment[] }
  | { type: "ul"; items: InlineSegment[][] };

export function parseInline(text: string): InlineSegment[] {
  const parts = text.split("**");
  // An odd number of markers: the last one has no pair and stays as text.
  if (parts.length % 2 === 0) {
    const tail = parts.pop() ?? "";
    parts[parts.length - 1] = `${parts[parts.length - 1]}**${tail}`;
  }
  return parts
    .map((part, index) => ({ text: part, strong: index % 2 === 1 }))
    .filter((segment) => segment.text.length > 0);
}

export function parseLegalMarkdown(source: string): LegalBlock[] {
  const blocks: LegalBlock[] = [];
  let paragraph: string[] = [];
  let list: string[] | null = null;

  const flushParagraph = () => {
    if (paragraph.length > 0) blocks.push({ type: "p", content: parseInline(paragraph.join(" ")) });
    paragraph = [];
  };
  const flushList = () => {
    if (list) blocks.push({ type: "ul", items: list.map(parseInline) });
    list = null;
  };

  for (const raw of source.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    if (line.trim().length === 0) {
      flushParagraph();
      flushList();
      continue;
    }
    const heading = /^(#{1,2}) (.+)$/.exec(line);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push({ type: heading[1] === "#" ? "h1" : "h2", text: heading[2]!.trim() });
      continue;
    }
    const item = /^- (.+)$/.exec(line);
    if (item) {
      flushParagraph();
      list ??= [];
      list.push(item[1]!.trim());
      continue;
    }
    if (list && /^\s+\S/.test(raw)) {
      list[list.length - 1] = `${list[list.length - 1]} ${line.trim()}`;
      continue;
    }
    flushList();
    paragraph.push(line.trim());
  }
  flushParagraph();
  flushList();
  return blocks;
}
