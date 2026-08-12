import { NextResponse } from 'next/server';
import { extractJsonObject } from '@/lib/funds/extract-json';
import { FUND_LOOKUP_PROMPT } from '@/lib/funds/types';
import type { FundLookupResult, FundLookupSuccess } from '@/lib/funds/types';

const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_API_VERSION = '2023-06-01';
const MAX_NAME_LENGTH = 200;

const ERROR_MESSAGES: Record<string, string> = {
  truncated:
    'La búsqueda necesitó más pasos de los que caben en una respuesta. Prueba con el nombre exacto del fondo (gestora + índice), suele encontrarlo a la primera.',
  no_json: 'No se ha podido interpretar la respuesta. Inténtalo de nuevo.',
  bad_json: 'La respuesta llegó incompleta. Inténtalo de nuevo en unos segundos.',
  api_error: 'No se pudo contactar con el servicio de análisis. Inténtalo de nuevo.',
};

function errorResponse(code: string, message?: string): NextResponse {
  return NextResponse.json(
    { ok: false, code, message: message ?? ERROR_MESSAGES[code] ?? 'Error desconocido' },
    { status: 200 },
  );
}

export async function POST(request: Request): Promise<NextResponse> {
  // 1. Check API key
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { code: 'api_error', message: 'ANTHROPIC_API_KEY no configurada' },
      { status: 503 },
    );
  }

  // 2. Parse and validate request body
  let body: { name?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { code: 'bad_request', message: 'Cuerpo de la petición inválido' },
      { status: 400 },
    );
  }

  if (!body.name || typeof body.name !== 'string' || body.name.trim().length === 0) {
    return NextResponse.json(
      { code: 'bad_request', message: 'El campo "name" es obligatorio y debe ser un string no vacío' },
      { status: 400 },
    );
  }

  // 3. Truncate name to max length
  const fundName = body.name.trim().slice(0, MAX_NAME_LENGTH);

  // 4. Call Anthropic API
  let anthropicResponse: Response;
  try {
    anthropicResponse = await fetch(ANTHROPIC_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': ANTHROPIC_API_VERSION,
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1024,
        messages: [
          {
            role: 'user',
            content: FUND_LOOKUP_PROMPT(fundName),
          },
        ],
        tools: [
          {
            name: 'web_search_20250305',
            description: 'Search the web for current information',
          },
        ],
      }),
    });
  } catch {
    return errorResponse('api_error');
  }

  // 5. Handle non-2xx responses
  if (!anthropicResponse.ok) {
    return errorResponse('api_error');
  }

  // 6. Parse Anthropic response
  let anthropicData: Record<string, unknown>;
  try {
    anthropicData = await anthropicResponse.json();
  } catch {
    return errorResponse('api_error');
  }

  // 7. Extract text content
  const content = anthropicData.content as Array<{ type: string; text?: string }> | undefined;
  if (!content || content.length === 0) {
    return errorResponse('no_json');
  }

  const textBlock = content.find((block) => block.type === 'text');
  if (!textBlock?.text) {
    return errorResponse('no_json');
  }

  // 8. Extract JSON object using brace-matching
  const jsonString = extractJsonObject(textBlock.text);
  if (!jsonString) {
    const stopReason = anthropicData.stop_reason as string | undefined;
    if (stopReason === 'max_tokens') {
      return errorResponse('truncated');
    }
    return errorResponse('no_json');
  }

  // 9. Parse the extracted JSON
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    return errorResponse('bad_json');
  }

  // 10. Validate the response shape
  const success = parsed as unknown as FundLookupSuccess;
  if (typeof success.encontrado !== 'boolean') {
    return errorResponse('bad_json');
  }

  // 11. Return success
  const result: FundLookupResult = {
    ok: true,
    data: {
      encontrado: success.encontrado,
      nombre_oficial: typeof success.nombre_oficial === 'string' ? success.nombre_oficial : '',
      anio_inicio_datos: typeof success.anio_inicio_datos === 'string' ? success.anio_inicio_datos : null,
      rentabilidad_media_anual: typeof success.rentabilidad_media_anual === 'number' ? success.rentabilidad_media_anual : null,
      fuente: typeof success.fuente === 'string' ? success.fuente : '',
      nota: typeof success.nota === 'string' ? success.nota : '',
    },
  };

  return NextResponse.json(result);
}
