import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// We test the route handler by importing it directly and calling the exported methods.
// Anthropic fetch calls are mocked via vi.spyOn(globalThis, 'fetch').

describe('POST /api/funds/lookup (Task 6.1)', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
    delete process.env.ANTHROPIC_API_KEY;
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it('RED: returns 503 when ANTHROPIC_API_KEY is missing', async () => {
    // Ensure no key
    delete process.env.ANTHROPIC_API_KEY;

    const { POST } = await import('@/app/api/funds/lookup/route');
    const request = new Request('http://localhost/api/funds/lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Vanguard Global' }),
    });

    const response = await POST(request);
    expect(response.status).toBe(503);

    const body = await response.json();
    expect(body).toEqual({
      code: 'api_error',
      message: 'ANTHROPIC_API_KEY no configurada',
    });
  });

  it('RED: returns 200 with fund data on successful Anthropic response', async () => {
    process.env.ANTHROPIC_API_KEY = 'sk-test-key';

    const mockResponse = JSON.stringify({
      encontrado: true,
      nombre_oficial: 'Vanguard Global Stock Index Fund EUR Acc',
      anio_inicio_datos: '2010-01-01',
      rentabilidad_media_anual: 8.5,
      fuente: 'Morningstar',
      nota: '',
    });

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          content: [{ type: 'text', text: mockResponse }],
          stop_reason: 'end_turn',
        }),
        { status: 200 },
      ),
    );

    const { POST } = await import('@/app/api/funds/lookup/route');
    const request = new Request('http://localhost/api/funds/lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Vanguard Global' }),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body).toEqual({
      ok: true,
      data: {
        encontrado: true,
        nombre_oficial: 'Vanguard Global Stock Index Fund EUR Acc',
        anio_inicio_datos: '2010-01-01',
        rentabilidad_media_anual: 8.5,
        fuente: 'Morningstar',
        nota: '',
      },
    });

    // Verify the Anthropic API was called correctly
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.anthropic.com/v1/messages',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'x-api-key': 'sk-test-key',
          'anthropic-version': '2023-06-01',
        }),
      }),
    );
  });

  it('RED: returns truncated error when Anthropic hits max_tokens', async () => {
    process.env.ANTHROPIC_API_KEY = 'sk-test-key';

    // Truncated response — JSON never closes
    const truncatedText = '{"encontrado": true, "nombre_oficial": "Vanguard Gl';

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          content: [{ type: 'text', text: truncatedText }],
          stop_reason: 'max_tokens',
        }),
        { status: 200 },
      ),
    );

    const { POST } = await import('@/app/api/funds/lookup/route');
    const request = new Request('http://localhost/api/funds/lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Vanguard Global' }),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.ok).toBe(false);
    expect(body.code).toBe('truncated');
  });

  it('RED: returns no_json error when Anthropic returns no text content', async () => {
    process.env.ANTHROPIC_API_KEY = 'sk-test-key';

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          content: [],
          stop_reason: 'end_turn',
        }),
        { status: 200 },
      ),
    );

    const { POST } = await import('@/app/api/funds/lookup/route');
    const request = new Request('http://localhost/api/funds/lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Vanguard Global' }),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.ok).toBe(false);
    expect(body.code).toBe('no_json');
  });

  it('RED: returns bad_json error when JSON is malformed/unparseable', async () => {
    process.env.ANTHROPIC_API_KEY = 'sk-test-key';

    // Text that extractJsonObject finds but is not valid JSON
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          content: [{ type: 'text', text: '{"encontrado": true,}' }],
          stop_reason: 'end_turn',
        }),
        { status: 200 },
      ),
    );

    const { POST } = await import('@/app/api/funds/lookup/route');
    const request = new Request('http://localhost/api/funds/lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Vanguard Global' }),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.ok).toBe(false);
    expect(body.code).toBe('bad_json');
  });

  it('RED: returns api_error when Anthropic returns non-2xx', async () => {
    process.env.ANTHROPIC_API_KEY = 'sk-test-key';

    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('Internal Server Error', { status: 500 }),
    );

    const { POST } = await import('@/app/api/funds/lookup/route');
    const request = new Request('http://localhost/api/funds/lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Vanguard Global' }),
    });

    const response = await POST(request);
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.ok).toBe(false);
    expect(body.code).toBe('api_error');
  });

  it('RED: returns 400 when request body is invalid', async () => {
    process.env.ANTHROPIC_API_KEY = 'sk-test-key';

    const { POST } = await import('@/app/api/funds/lookup/route');
    const request = new Request('http://localhost/api/funds/lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}), // missing 'name'
    });

    const response = await POST(request);
    expect(response.status).toBe(400);

    const body = await response.json();
    expect(body.code).toBe('bad_request');
  });

  it('RED: truncates fund name to 200 chars before sending', async () => {
    process.env.ANTHROPIC_API_KEY = 'sk-test-key';

    const longName = 'A'.repeat(300);

    const mockResponse = JSON.stringify({
      encontrado: false,
      nombre_oficial: '',
      anio_inicio_datos: null,
      rentabilidad_media_anual: null,
      fuente: '',
      nota: 'Name too long',
    });

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          content: [{ type: 'text', text: mockResponse }],
          stop_reason: 'end_turn',
        }),
        { status: 200 },
      ),
    );

    const { POST } = await import('@/app/api/funds/lookup/route');
    const request = new Request('http://localhost/api/funds/lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: longName }),
    });

    await POST(request);

    // Verify the prompt in the body was truncated to 200 chars
    const callArgs = fetchMock.mock.calls[0];
    const bodyStr = callArgs[1]?.body as string;
    const body = JSON.parse(bodyStr);
    const promptContent = body.messages?.[0]?.content || '';
    // The prompt should contain the truncated name (200 chars)
    expect(promptContent).toContain('A'.repeat(200));
    expect(promptContent).not.toContain('A'.repeat(201));
  });
});
