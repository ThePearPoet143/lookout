import { createServer, type Server } from 'node:http';
import type { PullRequest } from '@lookout/shared-types';

export function createApp(_prs: PullRequest[]): Server {
  return createServer((_req, res) => {
    res.writeHead(404).end();
  });
}
