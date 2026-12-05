// The server's routes. It holds the data; the screens only ever see what it sends.
import { createServer, type Server } from 'node:http';
import type { PullRequestView } from '@lookout/shared-types';

export function createApp(prs: PullRequestView[]): Server {
  return createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/api/pull-requests') {
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(prs));
      return;
    }
    res.writeHead(404).end();
  });
}
