// GitHub's REST API, called with fetch: no packages.
export type Api = (method: string, path: string, body?: unknown) => Promise<{ status: number; data: any }>;

// Calls GitHub's REST API with a token.
export function gitHubApi(token: string): Api {
  return async (method, path, body) => {
    const res = await fetch(`https://api.github.com${path}`, {
      method,
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${token}`,
        'x-github-api-version': '2022-11-28',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, data: text ? JSON.parse(text) : null };
  };
}
