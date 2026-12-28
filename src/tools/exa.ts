const exaKey = process.env.EXA_API_KEY;

export async function exa(name: string, args: object) {
  const response = await fetch('https://mcp.exa.ai/mcp', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      ...(exaKey && { 'x-api-key': exaKey }),
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Exa returned HTTP ${response.status}`);
  const body = await response.text();
  const { result, error } = JSON.parse(body.match(/^data: (.*)$/m)?.[1] ?? body);
  if (error) throw new Error(error.message);
  return result.content.map((part: { text?: string }) => part.text ?? '').join('\n').slice(0, 20_000);
}
