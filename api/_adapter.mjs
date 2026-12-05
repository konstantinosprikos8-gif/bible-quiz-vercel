// Adapts the existing Netlify-style handlers to Vercel's Node.js request/response API.
export function adaptNetlifyHandler(handler) {
  return async function vercelHandler(req, res) {
    const requestBody = req.body;
    const body = requestBody === undefined
      ? ''
      : (typeof requestBody === 'string' ? requestBody : JSON.stringify(requestBody));
    const event = {
      httpMethod: req.method,
      headers: req.headers || {},
      body,
      queryStringParameters: req.query || {},
    };

    try {
      const result = await handler(event);
      const status = Number(result?.statusCode) || 200;
      for (const [key, value] of Object.entries(result?.headers || {})) {
        if (value !== undefined) res.setHeader(key, value);
      }
      if (status === 204) return res.status(204).end();
      const payload = result?.body ?? '';
      return res.status(status).send(payload);
    } catch (error) {
      // Do not leak internal errors or secrets to callers.
      return res.status(500).json({ error: 'Internal server error' });
    }
  };
}
