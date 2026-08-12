/**
 * Extract the first complete JSON object from a text string using brace-matching.
 *
 * Strategy:
 * 1. Find the first `{` in the text.
 * 2. Walk forward, tracking brace depth.
 *    - Inside strings, braces are ignored (handle escaped quotes).
 * 3. When depth returns to 0, we have a complete object.
 * 4. If the text ends before depth reaches 0, return null (truncated).
 */
export function extractJsonObject(text: string): string | null {
  const start = text.indexOf('{');
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < text.length; i++) {
    const ch = text[i];

    if (escaped) {
      escaped = false;
      continue;
    }

    if (ch === '\\' && inString) {
      escaped = true;
      continue;
    }

    if (ch === '"') {
      inString = !inString;
      continue;
    }

    if (inString) continue;

    if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return text.slice(start, i + 1);
      }
    }
  }

  // Never closed — truncated
  return null;
}
