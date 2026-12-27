import type { UIMessage } from "ai";

// Deliberately strict: the whole message must be a plain yes.
const YES = /^\s*(yes|yeah|yep|y|ok|okay|confirm|go ahead|place (the )?order|haa?n( ji)?|ji haa?n|order (kar|laga) do)([, ]+(please|place (it|the order)|order it|go ahead|confirm|(order )?(kar|laga|bhej) do))*\s*[.!]*\s*$/i;

/**
 * True only if the latest user message is a yes AND it answers a reply in which this
 * confirmation id was shown. An id created during the current turn never passes.
 */
export function userApproved(messages: UIMessage[], confirmationId: string): boolean {
  const last = messages.at(-1);
  const before = messages.at(-2);
  if (last?.role !== "user" || before?.role !== "assistant") return false;
  const said = last.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
  if (!YES.test(said)) return false;
  return before.parts.some((p) => {
    if (p.type !== "dynamic-tool" || p.state !== "output-available") return false;
    if (p.toolName !== "preview_order" && p.toolName !== "place_order") return false;
    return (p.output as { confirmationId?: string }).confirmationId === confirmationId;
  });
}
