// The body of a legal text, from the parsed Markdown subset (src/account/legal/markdown.ts). Only
// React elements are built: nothing in the text can become markup.
import type { InlineSegment, LegalBlock } from "@/account/legal/markdown";

function Inline({ segments }: { segments: InlineSegment[] }) {
  return (
    <>
      {segments.map((segment, index) =>
        segment.strong ? (
          <strong key={index} className="font-semibold">
            {segment.text}
          </strong>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </>
  );
}

export function LegalText({
  blocks,
  headingLevel = 1,
}: {
  blocks: LegalBlock[];
  /** 2 inside a dialog, whose title is already the document's name. */
  headingLevel?: 1 | 2;
}) {
  return (
    <div className="flex flex-col gap-3 text-[15px] leading-[22px]" data-testid="legal-text">
      {blocks.map((block, index) => {
        switch (block.type) {
          case "h1":
            return headingLevel === 1 ? (
              <h1 key={index} className="font-display text-[32px] leading-[38px] font-semibold">
                {block.text}
              </h1>
            ) : null;
          case "h2":
            // Intent 261211 (FR6.3): on the public page each section has its anchor, so
            // /politica-de-privacidade#cookies opens at "Cookies". Not inside a dialog, where two
            // texts may share a page and repeat an anchor.
            return headingLevel === 1 ? (
              <h2
                key={index}
                id={block.id}
                className="scroll-mt-6 pt-3 text-lg leading-[26px] font-semibold"
              >
                {block.text}
              </h2>
            ) : (
              <h3 key={index} className="pt-3 text-base leading-[24px] font-semibold">
                {block.text}
              </h3>
            );
          case "p":
            return (
              <p key={index}>
                <Inline segments={block.content} />
              </p>
            );
          case "ul":
            return (
              <ul key={index} className="flex list-disc flex-col gap-2 pl-5">
                {block.items.map((item, itemIndex) => (
                  <li key={itemIndex}>
                    <Inline segments={item} />
                  </li>
                ))}
              </ul>
            );
        }
      })}
    </div>
  );
}
