import { processAssistantRequest } from '../../server/assistantService.ts';

interface ServerlessRequest {
  method?: string;
  body?: unknown;
}

interface ServerlessResponse {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => ServerlessResponse;
  json: (payload: unknown) => void;
}

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({
      code: 'METHOD_NOT_ALLOWED',
      error: 'Only POST requests are supported on /api/assistant.',
    });
    return;
  }

  const result = await processAssistantRequest(req.body);
  res.status(result.statusCode).json(result.body);
}
