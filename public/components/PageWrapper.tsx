import * as React from 'react';
import { connect } from 'react-redux';
import { RouteComponentProps, Link } from 'react-router';
import AkAvatar from '@atlaskit/avatar';
import AkBanner from '@atlaskit/banner';
import AddIcon from '@atlaskit/icon/glyph/add';

import CreateAppModal from './CreateAppModal';
import UserDropDown from './UserDropDown';
import * as favicon from '../favicon.png';

import * as styles from './PageWrapper.scss';

interface PageWrapperReduxProps {
  user: UserSubState;
  apps: AppsSubState;
  hasPendingMigration: boolean;
}
interface PageWrapperComponentProps {}

class PageWrapper extends React.PureComponent<PageWrapperReduxProps & PageWrapperComponentProps & RouteComponentProps<void, void>, {
  creatingApp: boolean,
}> {
  state = {
    creatingApp: false,
  };

  private toggleCreate = () => {
    this.setState({
      creatingApp: !this.state.creatingApp,
    });
  }

  private navLinkClass = (path: string) => {
    const isActive = this.props.location.pathname === path;
    return `${styles.navLink} ${isActive ? styles.activeNavLink : ''}`;
  }

  render() {
    const photoUrl = (this.props.user.user.photos && this.props.user.user.photos.length > 0) ? this.props.user.user.photos[0].value : '';
    const apps = this.props.apps || [];

    return (
      <div className={styles.pageWrapper}>
        <aside className={styles.sidebar}>
          <Link className={styles.brand} to="/apps" aria-label="Nucleus applications">
            <span className={styles.brandIcon}><img src={favicon} alt="" /></span>
            <span className={styles.brandText}>
              <strong>Nucleus</strong>
              <small>Release management</small>
            </span>
          </Link>
          <button type="button" className={styles.createButton} onClick={this.toggleCreate}>
            <AddIcon label="Add application" size="small" />
            <span>New application</span>
          </button>
          <nav className={styles.navigation} aria-label="Applications">
            <div className={styles.navLabel}>Applications</div>
            <Link className={this.navLinkClass('/apps')} to="/apps" aria-current={this.props.location.pathname === '/apps' ? 'page' : undefined}>
              <span>All applications</span>
              <span className={styles.navCount}>{apps.length}</span>
            </Link>
            <div className={styles.appLinks}>
              {apps.map(app => (
                <Link
                  key={app.id}
                  className={this.navLinkClass(`/apps/${app.slug}`)}
                  to={`/apps/${app.slug}`}
                  aria-current={this.props.location.pathname === `/apps/${app.slug}` ? 'page' : undefined}
                >
                  <span>{app.name}</span>
                </Link>
              ))}
            </div>
          </nav>
          <div className={styles.sidebarFooter}>
            <UserDropDown user={this.props.user.user} history={this.props.history} location={this.props.location} params={this.props.params}>
              <button type="button" className={styles.userButton} aria-label="Open user menu">
                <AkAvatar size="small" src={photoUrl} />
                <span className={styles.userDetails}>
                  <strong>{this.props.user.user.displayName}</strong>
                  <small>Account settings</small>
                </span>
                <span className={styles.userMenuIcon} aria-hidden="true">•••</span>
              </button>
            </UserDropDown>
          </div>
        </aside>
        <main className={styles.pageContainer}>
          <AkBanner appearance="error" isOpen={this.props.hasPendingMigration}>
            Your Nucleus instance has pending migrations and won't be able to create or modify releases until migrations have been run, admins can run migrations by visiting <Link to="/migrations">/migrations</Link>
          </AkBanner>
          <div style={{ display: this.props.hasPendingMigration ? 'block' : 'none', marginBottom: 16 }} />
          {this.props.children}
        </main>
        <CreateAppModal onDismiss={this.toggleCreate} isOpen={this.state.creatingApp} />
      </div>
    );
  }
}

const mapStateToProps = (state: AppState) => ({
  user: state.user,
  apps: state.apps,
  hasPendingMigration: state.migrations.hasPendingMigration,
});

export default connect<PageWrapperReduxProps, void, PageWrapperComponentProps>(mapStateToProps, null)(PageWrapper as any);
