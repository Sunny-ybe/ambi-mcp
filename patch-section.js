// Replace the body of one markdown section, or append the section if it is missing.
// A section ends at the next heading of the same or a higher level.
// Lines inside ``` code fences are never treated as headings.
export function patchSection(markdown, section, content) {
  const heading = section.trim();
  const level = heading.match(/^#+/)?.[0].length;
  if (!level) throw new Error(`section must be a markdown heading, e.g. "## Decisions"`);

  const lines = markdown.split("\n");
  let inFence = false;
  let start = -1;
  let end = lines.length;

  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith("```")) inFence = !inFence;
    if (inFence) continue;
    if (start === -1) {
      if (lines[i].trimEnd() === heading) start = i;
    } else {
      const next = lines[i].match(/^(#+)\s/);
      if (next && next[1].length <= level) {
        end = i;
        break;
      }
    }
  }

  const body = [heading, content.trimEnd(), ""];
  if (start === -1) {
    const before = markdown.trimEnd();
    return (before ? before + "\n\n" : "") + body.join("\n");
  }
  return [...lines.slice(0, start), ...body, ...lines.slice(end)].join("\n");
}
