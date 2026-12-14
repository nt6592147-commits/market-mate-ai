import { getAssistantHealthResult } from '../../server/assistantService.ts';

interface ServerlessRequest {
  method?: string;
}

interface ServerlessResponse {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => ServerlessResponse;
  json: (payload: unknown) => void;
}

export default function handler(req: ServerlessRequest, res: ServerlessResponse): void {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    res.status(405).json({
      code: 'METHOD_NOT_ALLOWED',
      error: 'Only GET requests are supported on /api/assistant/health.',
    });
    return;
  }

  const result = getAssistantHealthResult();
  res.status(result.statusCode).json(result.body);
}
