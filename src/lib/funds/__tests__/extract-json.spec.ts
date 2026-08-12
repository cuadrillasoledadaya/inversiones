import { describe, it, expect } from 'vitest';
import { extractJsonObject } from '../extract-json';

describe('extractJsonObject (Task 6.2)', () => {
  it('RED: extracts well-formed JSON from plain text', () => {
    const input = 'Here is the data: {"encontrado": true, "nombre_oficial": "Test Fund"}';
    const result = extractJsonObject(input);
    // Will fail until we implement
    expect(result).toBe('{"encontrado": true, "nombre_oficial": "Test Fund"}');
  });

  it('RED: returns null for truncated JSON (unterminated)', () => {
    const input = '{"encontrado": true, "nombre_oficial": "Test Fund"';
    const result = extractJsonObject(input);
    expect(result).toBeNull();
  });

  it('RED: extracts JSON from markdown-fenced block', () => {
    const input = '```json\n{"encontrado": true, "nombre_oficial": "Test Fund"}\n```';
    const result = extractJsonObject(input);
    expect(result).toBe('{"encontrado": true, "nombre_oficial": "Test Fund"}');
  });

  it('RED: extracts JSON with trailing garbage', () => {
    const input = '{"encontrado": true} Some trailing text here';
    const result = extractJsonObject(input);
    expect(result).toBe('{"encontrado": true}');
  });

  it('RED: handles nested objects correctly', () => {
    const input = '{"outer": {"inner": {"deep": 42}}, "found": true}';
    const result = extractJsonObject(input);
    expect(result).toBe('{"outer": {"inner": {"deep": 42}}, "found": true}');
  });

  it('RED: returns null when no JSON object exists', () => {
    const input = 'This is just plain text with no JSON';
    const result = extractJsonObject(input);
    expect(result).toBeNull();
  });

  it('RED: handles JSON with string containing braces', () => {
    const input = '{"nota": "Fund {name} is great", "found": true}';
    const result = extractJsonObject(input);
    expect(result).toBe('{"nota": "Fund {name} is great", "found": true}');
  });
});
