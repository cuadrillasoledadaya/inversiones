/**
 * Fund lookup types shared between server route and client wrapper.
 */

/** The four error codes the proxy can return on a 200 response. */
export type FundLookupErrorCode = 'truncated' | 'no_json' | 'bad_json' | 'api_error';

/** Successful fund lookup result. */
export interface FundLookupSuccess {
  encontrado: boolean;
  nombre_oficial: string;
  anio_inicio_datos: string | null;
  rentabilidad_media_anual: number | null;
  fuente: string;
  nota: string;
}

/** Error response from the proxy (HTTP 200 with ok: false). */
export interface FundLookupError {
  ok: false;
  code: FundLookupErrorCode;
  message: string;
}

/** Success response from the proxy (HTTP 200 with ok: true). */
export interface FundLookupOk {
  ok: true;
  data: FundLookupSuccess;
}

/** Union type for the proxy response. */
export type FundLookupResult = FundLookupOk | FundLookupError;

/** Response shape when ANTHROPIC_API_KEY is missing (HTTP 503). */
export interface FundLookupNotConfigured {
  code: 'api_error';
  message: string;
}

/** The prompt sent to Anthropic for fund lookup. */
export const FUND_LOOKUP_PROMPT = (fundName: string): string =>
  `Busca el fondo de inversión llamado "${fundName}". Devuelve SOLO un objeto JSON con esta estructura exacta:
{
  "encontrado": boolean,
  "nombre_oficial": string,
  "anio_inicio_datos": string | null,
  "rentabilidad_media_anual": number | null,
  "fuente": string,
  "nota": string
}
Si no lo encuentras, pon encontrado=false y explica por qué en nota.`;
