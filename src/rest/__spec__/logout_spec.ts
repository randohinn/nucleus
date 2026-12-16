import * as chai from 'chai';
import * as express from 'express';

import { authenticateRouter, setupApp } from '../auth';

const chaiHttp = require('chai-http');

chai.use(chaiHttp);
const { expect } = chai;

describe('logout', () => {
  it('should destroy the session and show a signed-out screen', async () => {
    const app = express();
    setupApp(app);
    app.get('/test-login', (req, res, next) => {
      req.logIn({ id: 'test-user', displayName: 'Test User', isAdmin: false, photos: [] }, (loginErr) => {
        if (loginErr) return next(loginErr);
        return res.sendStatus(200);
      });
    });
    app.use('/rest/auth', authenticateRouter);
    app.get('/rest/config', (req, res) => res.json({ user: req.user || null }));

    const agent = chai.request.agent(app);
    try {
      await agent.get('/test-login');
      const signedInConfig = await agent.get('/rest/config');
      expect(signedInConfig.body.user.id).to.equal('test-user');

      const logoutResponse = await agent.get('/rest/auth/logout');
      expect(logoutResponse.status).to.equal(200);
      expect(logoutResponse.header['cache-control']).to.equal('no-store');
      expect(logoutResponse.text).to.contain('<h1>Signed out</h1>');
      expect(logoutResponse.text).to.contain('href="/rest/auth/login"');
      expect(logoutResponse.header['set-cookie'].join(';')).to.contain('connect.sid=;');

      const signedOutConfig = await agent.get('/rest/config');
      expect(signedOutConfig.body.user).to.equal(null);
    } finally {
      agent.close();
    }
  });
});
