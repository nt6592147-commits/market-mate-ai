import { processVisionIdentifyProduct } from '../../server/visionService.ts';

interface VercelLikeRequest {
  method?: string;
  body?: unknown;
}

interface VercelLikeResponse {
  status: (code: number) => VercelLikeResponse;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

export default async function handler(req: VercelLikeRequest, res: VercelLikeResponse): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({
      code: 'METHOD_NOT_ALLOWED',
      error: 'Only POST requests are supported on /api/vision/identify-product.',
    });
    return;
  }

  const result = await processVisionIdentifyProduct(req.body);
  res.status(result.statusCode).json(result.body);
}
