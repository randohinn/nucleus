import * as express from 'express';
import * as passport from 'passport';
import * as session from 'express-session';
import { createClient } from 'redis';
import debug = require('debug');

import { initializeStrategy } from './auth-strategy';
import { isSessionScreenRequest, sessionStoreUnavailable } from './session-store';
import { sessionConfig, baseURL } from '../config';

const d = debug('nucleus:rest:auth');

const strategyName = initializeStrategy();

passport.serializeUser((user, cb) => cb(null, user as Express.User));
passport.deserializeUser((user, cb) => cb(null, user as Express.User));

const router = express();

router.get('/login', passport.authenticate(strategyName), (req, res) => {
  res.redirect('/');
});

router.get('/callback', (req, res, next) => {
  passport.authenticate(strategyName, (err: any, user: any, info: any) => {
    if (err) {
      d('GitHub authentication failed with an error', err);
      return res.redirect('/?authError=error');
    }
    if (!user) {
      d('GitHub authentication was rejected', info);
      return res.redirect('/?authError=denied');
    }
    req.logIn(user, (loginErr) => {
      if (loginErr) {
        d('Failed to establish a login session', loginErr);
        if (sessionConfig.type === 'redis') return sessionStoreUnavailable(req, res);
        return res.redirect('/?authError=session');
      }
      if (!req.session) {
        d('No session was available to persist after login');
        return res.redirect('/?authError=session');
      }
      req.session.save((saveErr) => {
        if (saveErr) {
          d('Failed to persist the login session', saveErr);
          if (sessionConfig.type === 'redis') return sessionStoreUnavailable(req, res);
          return res.redirect('/?authError=session');
        }
        return res.redirect('/');
      });
    });
  })(req, res, next);
});

const sendSignedOut = (res: express.Response) => {
  res.clearCookie('connect.sid', { path: '/' });
  return res.status(200).set('Cache-Control', 'no-store').type('html').send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Signed out · Nucleus</title>
    <style>
      body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #f6f8fb; color: #172b4d; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
      main { box-sizing: border-box; width: 100%; max-width: 30rem; margin: 2rem; padding: 2.5rem; border: 1px solid #e2e8f0; border-radius: 16px; background: white; box-shadow: 0 16px 40px rgba(9, 30, 66, .1); text-align: center; }
      h1 { margin-top: 0; font-size: 1.75rem; }
      p { color: #42526e; line-height: 1.6; }
      a { display: inline-block; margin-top: .75rem; padding: .65rem 1rem; border-radius: 6px; background: #0f4aa3; color: white; font-weight: 600; text-decoration: none; }
      a:hover { background: #0c3d86; }
      a:focus { outline: 3px solid rgba(15, 74, 163, .3); outline-offset: 3px; }
    </style>
  </head>
  <body>
    <main>
      <h1>Signed out</h1>
      <p>Your Nucleus session has ended. You can close this window or sign in again.</p>
      <a href="/rest/auth/login">Sign in again</a>
    </main>
  </body>
</html>`);
};

router.get('/logout', (req, res, next) => {
  req.logOut((logoutErr) => {
    if (logoutErr) return next(logoutErr);
    if (req.session) {
      return req.session.destroy((destroyErr) => {
        if (destroyErr) return next(destroyErr);
        return sendSignedOut(res);
      });
    }
    return sendSignedOut(res);
  });
});

// tslint:disable-next-line:variable-name
const { RedisStore } = require('connect-redis');

const secureCookies = /^https:/i.test(baseURL || '');
let redisUnavailable = false;

const sessionOpts: session.SessionOptions = {
  secret: sessionConfig.secret,
  resave: false,
  saveUninitialized: false,
  proxy: true,
  cookie: {
    httpOnly: true,
    path: '/',
    secure: 'auto' as any,
  },
};

switch (sessionConfig.type) {
  case 'redis':
    if (!sessionConfig.redis) {
      console.error('Expected sessionConfig.redis to exist when type=redis');
      process.exit(1);
    } else {
      const redisClient = createClient({
        socket: {
          host: sessionConfig.redis.host,
          port: sessionConfig.redis.port,
        },
        disableOfflineQueue: true,
      });
      redisUnavailable = true;
      redisClient.on('error', (err) => {
        redisUnavailable = true;
        d('Redis session client failed', err);
      });
      redisClient.on('end', () => {
        redisUnavailable = true;
      });
      redisClient.on('ready', () => {
        redisUnavailable = false;
      });
      redisClient.connect().catch((err) => {
        redisUnavailable = true;
        d('Failed to connect to the Redis session store', err);
      });
      sessionOpts.store = new RedisStore({
        client: redisClient,
      });
    }
    break;
}

export const authenticateRouter = router;
export const setupApp = (app: express.Application) => {
  if (secureCookies) {
    app.set('trust proxy', 1);
  }
  app.use((req, res, next) => {
    if (redisUnavailable && isSessionScreenRequest(req)) {
      return sessionStoreUnavailable(req, res);
    }
    next();
  });
  app.use(session(sessionOpts));
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (sessionConfig.type !== 'redis') return next(err);
    d('Redis session middleware failed', err);
    return sessionStoreUnavailable(req, res);
  });
  app.use(passport.initialize());
  app.use(passport.session());
};
