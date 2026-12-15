import { expect } from 'chai';

import {
  isSessionScreenRequest,
  SESSION_STORE_UNAVAILABLE,
  sessionStoreUnavailable,
} from '../session-store';

const request = (originalUrl: string) => (<any>{
  originalUrl,
  path: originalUrl,
});

const response = () => {
  const res: any = {
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    type(contentType: string) {
      this.contentType = contentType;
      return this;
    },
    send(body: string) {
      this.body = body;
      return this;
    },
    json(body: any) {
      this.body = body;
      return this;
    },
  };
  return res;
};

describe('session store unavailable handling', () => {
  it('should show a sign-in error screen for browser authentication requests', () => {
    const res = response();

    sessionStoreUnavailable(request('/rest/auth/login'), res);

    expect(res.statusCode).to.equal(503);
    expect(res.contentType).to.equal('html');
    expect(res.body).to.contain('Sign-in temporarily unavailable');
    expect(res.body).to.contain('Redis');
    expect(res.body).to.contain('Try again');
  });

  it('should return a machine-readable error for frontend config requests', () => {
    const res = response();

    sessionStoreUnavailable(request('/rest/config'), res);

    expect(res.statusCode).to.equal(503);
    expect(res.body.code).to.equal(SESSION_STORE_UNAVAILABLE);
    expect(res.body.error).to.contain('Redis');
  });

  it('should only preempt requests that need the login screen or session config', () => {
    expect(isSessionScreenRequest(request('/'))).to.equal(true);
    expect(isSessionScreenRequest(request('/apps'))).to.equal(true);
    expect(isSessionScreenRequest(request('/rest/auth/callback?code=test'))).to.equal(true);
    expect(isSessionScreenRequest(request('/rest/config'))).to.equal(true);
    expect(isSessionScreenRequest(request('/rest/healthcheck'))).to.equal(false);
    expect(isSessionScreenRequest(request('/rest/app'))).to.equal(false);
  });
});
