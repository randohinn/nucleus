import * as React from 'react';
import { connect, Dispatch } from 'react-redux';

import AppCard from './AppCard';
import PageLoader from './PageLoader';

import { fetchApps, setApps } from '../actions/apps';

import * as styles from './AppList.scss';

interface AppListReduxProps {
  apps: AppsSubState;
}
interface AppListReduxDispatchProps {
  setApps: (apps: NucleusApp[]) => any;
}
interface AppListComponentProps {}

class AppList extends React.PureComponent<AppListComponentProps & AppListReduxProps & AppListReduxDispatchProps, { loading: boolean }> {
  state = { loading: false };

  componentDidMount() {
    if (!this.props.apps) {
      this.fetchApps();
    }
  }

  async fetchApps() {
    this.setState({
      loading: true,
    });
    this.props.setApps(await fetchApps());
    this.setState({
      loading: false,
    });
  }

  render() {
    const appCount = this.props.apps ? this.props.apps.length : 0;

    return (
      <div className={styles.appList}>
        <header className={styles.header}>
          <div>
            <div className={styles.eyebrow}>Nucleus Console</div>
            <h1>Applications</h1>
            <p>Select an application to manage its releases, channels, and integrations.</p>
          </div>
          {
            !this.state.loading && this.props.apps
            ? <span className={styles.count}>{appCount} {appCount === 1 ? 'application' : 'applications'}</span>
            : null
          }
        </header>
        <PageLoader visible={this.state.loading} />
        {
          !this.state.loading && this.props.apps
          ? (
            this.props.apps.length > 0
            ? (
              <div className={styles.appGrid}>
                {this.props.apps.map(app => <AppCard app={app} key={app.id} />)}
              </div>
            ) : (
              <div className={styles.noApps}>
                <h2>No applications available</h2>
                <p>Create one using the Add App button in the sidebar, or ask a teammate to give you access.</p>
              </div>
            )
          )
          : null
        }
      </div>
    );
  }
}

const mapStateToProps = (state: AppState) => ({
  apps: state.apps,
});

const mapDispatchToProps = (dispatch: Dispatch<void>) => ({
  setApps: (apps: NucleusApp[]) => dispatch(setApps(apps)),
});

export default connect<AppListReduxProps, AppListReduxDispatchProps, AppListComponentProps>(mapStateToProps, mapDispatchToProps)(AppList);
