import * as express from 'express';

export const SESSION_STORE_UNAVAILABLE = 'SESSION_STORE_UNAVAILABLE';

const getRequestPath = (req: express.Request) => req.originalUrl || req.path || '/';

export const isSessionScreenRequest = (req: express.Request) => {
  const requestPath = getRequestPath(req);
  return requestPath === '/rest/config' ||
    requestPath.startsWith('/rest/auth/') ||
    !requestPath.startsWith('/rest/');
};

export const sessionStoreUnavailable = (req: express.Request, res: express.Response) => {
  const error = 'Nucleus cannot connect to Redis, which is required to keep your sign-in session.';
  const requestPath = getRequestPath(req);
  if (requestPath.startsWith('/rest/') && !requestPath.startsWith('/rest/auth/')) {
    return res.status(503).json({
      error,
      code: SESSION_STORE_UNAVAILABLE,
    });
  }

  return res.status(503).type('html').send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Sign-in unavailable · Nucleus</title>
    <style>
      body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #f4f5f7; color: #172b4d; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
      main { max-width: 34rem; margin: 2rem; padding: 2.5rem; border-radius: 8px; background: white; box-shadow: 0 4px 20px rgba(9, 30, 66, .12); }
      h1 { margin-top: 0; font-size: 1.75rem; }
      p { color: #42526e; line-height: 1.6; }
      a { display: inline-block; margin-top: .75rem; padding: .65rem 1rem; border-radius: 4px; background: #0052cc; color: white; text-decoration: none; }
    </style>
  </head>
  <body>
    <main>
      <h1>Sign-in temporarily unavailable</h1>
      <p>${error}</p>
      <p>Check that Redis is running and reachable from Nucleus, then try again.</p>
      <a href="/">Try again</a>
    </main>
  </body>
</html>`);
};
