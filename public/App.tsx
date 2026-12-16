import * as React from 'react';
import { Router, Route, Redirect, browserHistory } from 'react-router';
import { connect } from 'react-redux';

import { setBaseUpdateUrl } from './actions/base';
import { setMigrations } from './actions/migrations';
import { setUser } from './actions/user';
import PageWrapper from './components/PageWrapper';
import AppList from './components/AppList';
import AppPage from './components/AppPage';
import MigrationList from './components/MigrationList';

import AkSpinner from '@atlaskit/spinner';

import * as styles from './App.scss';

const AUTH_ATTEMPT_KEY = 'nucleus:authAttemptAt';
const AUTH_RETRY_WINDOW_MS = 2 * 60 * 1000;

const readAuthAttempt = (): number => {
  try {
    return Number(window.sessionStorage.getItem(AUTH_ATTEMPT_KEY)) || 0;
  } catch (err) {
    return 0;
  }
};

const clearAuthAttempt = () => {
  try {
    window.sessionStorage.removeItem(AUTH_ATTEMPT_KEY);
  } catch (err) {
    return;
  }
};

const beginAuthAttempt = (): boolean => {
  try {
    if (Date.now() - readAuthAttempt() < AUTH_RETRY_WINDOW_MS) {
      return false;
    }
    window.sessionStorage.setItem(AUTH_ATTEMPT_KEY, String(Date.now()));
    return true;
  } catch (err) {
    return true;
  }
};

class App extends React.PureComponent<{
  user: {
    user: User,
    signedIn: boolean,
  },
  setUser: typeof setUser,
  setBaseUpdateUrl: typeof setBaseUpdateUrl,
  setMigrations: typeof setMigrations,
}, {
  error: string | null,
}> {
  state = {
    error: null,
  };

  async componentDidMount() {
    let config: { user: User, app: Application, baseUpdateUrl: string, migrations: NucleusMigration[] };
    try {
      const response = await fetch('/rest/config', { credentials: 'include' });
      if (!response.ok) {
        let errorBody: any = null;
        try {
          errorBody = await response.json();
        } catch (err) {
          // The server may return an HTML error page instead of JSON.
        }
        if (response.status === 503 && errorBody && errorBody.code === 'SESSION_STORE_UNAVAILABLE') {
          this.setState({ error: 'Sign-in is unavailable because Nucleus cannot connect to Redis. Check that Redis is running and reachable, then try again.' });
          return;
        }
        throw new Error(`Unexpected response ${response.status}`);
      }
      config = await response.json();
    } catch (err) {
      this.setState({ error: 'Unable to reach the Nucleus server. Please refresh to try again.' });
      return;
    }

    this.props.setBaseUpdateUrl(config.baseUpdateUrl);
    this.props.setMigrations(config.migrations);
    this.props.setUser(config.user);

    if (config.user) {
      clearAuthAttempt();
      return;
    }

    if (!beginAuthAttempt()) {
      this.setState({ error: 'Sign in did not complete. Please check the server logs and try again.' });
      return;
    }

    window.location.href = '/rest/auth/login';
  }

  render() {
    if (this.state.error) {
      return (
        <div className={styles.loader}>
          <div className={styles.errorCard} role="alert">
            <span className={styles.errorSymbol} aria-hidden="true">!</span>
            <h1>Nucleus is unavailable</h1>
            <p>{this.state.error}</p>
            <a className={styles.retryButton} href="/rest/auth/login">Try signing in again</a>
          </div>
        </div>
      );
    }

    if (!this.props.user || !this.props.user.signedIn) {
      return (
        <div className={styles.loader}>
          <AkSpinner size={160} />
        </div>
      );
    }

    return (
      <Router history={browserHistory}>
        <Redirect from="" to="/apps" />
        <Redirect from="/" to="/apps" />
        <Route path="/" component={PageWrapper}>
          <Route path="/apps" component={AppList} />
          <Route path="/apps/:appSlug" component={AppPage} />
          <Route path="/migrations" component={MigrationList} />
          {/* <Route path="*" component={NotFoundPage} /> */}
        </Route>
      </Router>
    );
  }
}

const mapStateToProps = (state: AppState) => ({
  user: state.user,
});

const mapDispatchToProps = dispatch => ({
  setUser: user => dispatch(setUser(user)),
  setBaseUpdateUrl: url => dispatch(setBaseUpdateUrl(url)),
  setMigrations: migrations => dispatch(setMigrations(migrations)),
});

export default connect(mapStateToProps, mapDispatchToProps)(App);
