// For legacy clients that support stdio but omit HTTP Authorization headers.
// Node 20+. Supply the endpoint as the first argument and keep the token in the environment.
import { createInterface } from 'node:readline';
import { readFileSync } from 'node:fs';

const endpoint = new URL(process.argv[2]);
if (
  endpoint.protocol !== 'https:' &&
  !(
    endpoint.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(endpoint.hostname)
  )
) {
  throw new Error('MCP requires HTTPS outside localhost.');
}
const token = process.env.COLLAB_MCP_TOKEN_FILE
  ? readFileSync(process.env.COLLAB_MCP_TOKEN_FILE, 'utf8').trim()
  : process.env.COLLAB_MCP_TOKEN;
if (!token) throw new Error('Set COLLAB_MCP_TOKEN before starting the client.');

for await (const line of createInterface({ input: process.stdin })) {
  let request;
  try {
    request = JSON.parse(line);
    const response = await fetch(endpoint, {
      method: 'POST',
      redirect: 'error',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        Authorization: 'Bearer ' + token,
      },
      signal: AbortSignal.timeout(60000),
      body: line,
    });
    if (!response.ok) throw new Error();
    if (request.id !== undefined) console.log(JSON.stringify(await response.json()));
  } catch {
    if (request?.id !== undefined)
      console.log(
        JSON.stringify({
          jsonrpc: '2.0',
          id: request.id,
          error: { code: -32603, message: 'Check the MCP URL, token and connection.' },
        })
      );
  }
}
