import * as React from 'react';
import { connect, Dispatch } from 'react-redux';
import { UploadField } from '@navjobs/upload';

import AkButton from '@atlaskit/button';
import AkFieldBase, { Label as AkLabel } from '@atlaskit/field-base';
import AkFieldText from '@atlaskit/field-text';
import { MultiSelectStateless as AkMultiSelect } from '@atlaskit/multi-select';
import AddIcon from '@atlaskit/icon/glyph/add';

import ChannelVersionList from './ChannelVersionList';
import HelpHeader from './HelpHeader';
import Highlight from './Highlight';
import PageLoader from './PageLoader';
import WebHookManagement from './WebHookManagement';

import { fetchApps, setApps } from '../actions/apps';

import * as styles from './AppPage.scss';

import 'highlight.js/styles/vs.css';

interface AppPageReduxProps {
  apps: AppsSubState;
  baseUpdateUrl: string;
  user: User;
  hasPendingMigration: boolean;
}
interface AppPageReduxDispatchProps {
  setApps: (apps: NucleusApp[]) => any;
}
interface AppPageComponentProps {}
interface AppPageState {
  loading: boolean;
  resetting: boolean;
  newChannelName: string;
  selectedChannelId: string | null;
  creatingChannel: boolean;
  isTeamListOpen: boolean;
  teamFilterValue: string;
  teamUpdating: boolean;
  multiDraw: number;
}

class AppPage extends React.PureComponent<AppPageReduxProps & AppPageReduxDispatchProps & AppPageComponentProps, AppPageState> {
  props: AppPageReduxProps & AppPageReduxDispatchProps & AppPageComponentProps & {
    routeParams: {
      appSlug: string;
    },
  };
  state = {
    loading: false,
    resetting: false,
    newChannelName: '',
    selectedChannelId: null as string | null,
    creatingChannel: false,
    isTeamListOpen: false,
    teamFilterValue: '',
    teamUpdating: false,
    multiDraw: 1,
  };

  componentDidMount() {
    if (!this.props.apps) {
      this.fetchApps();
    }
  }

  private handleOpenChange = ({ isOpen }) => {
    this.setState({
      isTeamListOpen: isOpen,
    });
  }

  private updateFilterValue = (teamFilterValue) => {
    this.setState({
      teamFilterValue,
    });
  }

  private donePersistingTeam = () => {
    this.setState({
      teamFilterValue: '',
      teamUpdating: false,
      multiDraw: this.state.multiDraw + 1,
    });
  }

  private persistTeam = async (tmpTeam) => {
    this.setState({
      isTeamListOpen: false,
      teamUpdating: true,
    });

    const response = await fetch(
      `/rest/app/${this.getApp().id}/team`,
      {
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({
          team: JSON.stringify(tmpTeam.filter((a, index) => tmpTeam.indexOf(a) === index)),
        }),
        headers: new Headers({
          'Content-Type': 'application/json',
        }),
      },
    );
    if (response.status !== 200) {
      this.props.setApps(this.props.apps.map(app => Object.assign({}, app)));
      this.donePersistingTeam();
      return;
    }
    const newApp = await response.json();
    this.props.setApps(this.props.apps.map((tApp) => {
      if (tApp.id !== newApp.id) return tApp;
      return newApp;
    }));
    this.donePersistingTeam();
  }

  private handleTeamAdd = async (item) => {
    const app = this.getApp();
    const tmpTeam = [].concat(app.team);
    tmpTeam.push(item.value);
    await this.persistTeam(tmpTeam);
  }

  private handleTeamRemove = async (item) => {
    const app = this.getApp();
    const tmpTeam = [].concat(app.team).filter(a => a !== item.content);
    await this.persistTeam(tmpTeam);
  }

  private saveChannelName = (e) => {
    this.setState({
      newChannelName: e.target.value,
    });
  }

  private fetchApps = async (showLoading = true) => {
    if (showLoading) {
      this.setState({
        loading: true,
      });
    }
    this.props.setApps(await fetchApps());
    this.setState({
      loading: false,
    });
  }

  createChannel = async () => {
    const app = this.getApp();
    const name = this.state.newChannelName.trim();
    if (!app || !name || this.state.loading || this.props.hasPendingMigration) return;
    this.setState({
      loading: true,
    });
    try {
      const response = await fetch(
        `/rest/app/${app.id}/channel`,
        {
          method: 'POST',
          credentials: 'include',
          body: JSON.stringify({ name }),
          headers: new Headers({
            'Content-Type': 'application/json',
          }),
        },
      );
      if (!response.ok) throw new Error('Failed to create the channel');
      const newChannel = await response.json();
      const newApp = Object.assign({}, app);
      newApp.channels.push(newChannel);
      this.props.setApps(this.props.apps.map((tApp) => {
        if (tApp.id !== newApp.id) return tApp;
        return newApp;
      }));
      this.setState({
        creatingChannel: false,
        newChannelName: '',
        selectedChannelId: newChannel.id,
      });
    } catch (err) {
      alert(err.message || 'Failed to create the channel');
    } finally {
      this.setState({
        loading: false,
      });
    }
  }

  deleteChannel = async (channel: NucleusChannel) => {
    const app = this.getApp();
    if (!app) return;
    if (!confirm(`Are you sure you want to delete the "${channel.name}" channel? This will permanently delete all of its releases and files.`)) return;

    this.setState({
      loading: true,
    });
    try {
      const response = await fetch(`/rest/app/${app.id}/channel/${channel.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || 'Failed to delete the channel');
      }

      const newApp = Object.assign({}, app, {
        channels: app.channels.filter(existingChannel => existingChannel.id !== channel.id),
      });
      this.props.setApps(this.props.apps.map((tApp) => {
        if (tApp.id !== newApp.id) return tApp;
        return newApp;
      }));
      this.setState({
        creatingChannel: false,
        selectedChannelId: null,
      });
    } catch (err) {
      alert(err.message || 'Failed to delete the channel');
    } finally {
      this.setState({
        loading: false,
      });
    }
  }

  getApp() {
    if (!this.props.apps) return null;
    return this.props.apps.find(app => app.slug === this.props.routeParams.appSlug);
  }

  private selectChannel = (channelId: string) => () => {
    this.setState({
      creatingChannel: false,
      selectedChannelId: channelId,
    });
  }

  private showNewChannel = () => {
    this.setState({
      creatingChannel: true,
      selectedChannelId: null,
    });
  }

  private hideNewChannel = () => {
    this.setState({ creatingChannel: false });
  }

  private renderNewChannel(hasChannels: boolean) {
    return (
      <div className={styles.newChannel}>
        <div>
          <div className={styles.eyebrow}>New release channel</div>
          <h3>Create a channel</h3>
          <p>Separate release streams such as stable, beta, and nightly. Each channel has its own versions, files, and update URLs.</p>
        </div>
        <AkFieldText
          label="Channel name"
          placeholder="For example, Stable"
          shouldFitContainer
          required
          value={this.state.newChannelName}
          onChange={this.saveChannelName}
        />
        <div className={styles.newChannelActions}>
          <AkButton
            appearance="primary"
            onClick={this.createChannel}
            isDisabled={!this.state.newChannelName.trim() || this.props.hasPendingMigration}
          >
            Create channel
          </AkButton>
          {hasChannels ? <AkButton appearance="subtle" onClick={this.hideNewChannel}>Cancel</AkButton> : null}
        </div>
      </div>
    );
  }

  private renderChannel(app: NucleusApp, channel: NucleusChannel) {
    return (
      <div className={styles.channelView}>
        <div className={styles.channelContentHeader}>
          <div>
            <span className={styles.channelLabel}>Release channel</span>
            <h3>{channel.name}</h3>
          </div>
          <div className={styles.channelId}>
            <span>Channel ID</span>
            <code>{channel.id}</code>
          </div>
        </div>
        <div className={styles.versionsHeader}>
          <h3>Versions</h3>
          <p>Review released versions and publish uploaded drafts.</p>
        </div>
        <div className={styles.versionsCard}>
          <ChannelVersionList
            app={app}
            channel={channel}
            baseUpdateUrl={this.props.baseUpdateUrl}
            updateApps={this.fetchApps}
            hasPendingMigration={this.props.hasPendingMigration}
          />
        </div>
        <details className={styles.usageAccordion}>
          <summary className={styles.usageSummary}>Usage examples</summary>
          <div className={styles.usageContent}>
            <h5>Updater Usage</h5>
            <div className={styles.codeCard}>
              <Highlight className="javascript">
{`import { app, autoUpdater } from 'electron';

const DOMAIN = '${this.props.baseUpdateUrl}';
const suffix = process.platform === 'darwin' ? \`/RELEASES.json?method=JSON&version=$\{app.getVersion()\}\` : '';
autoUpdater.setFeedURL({
  url: \`$\{DOMAIN\}/${app.slug}/${channel.id}/$\{process.platform\}/$\{process.arch\}$\{suffix\}\`,
  serverType: 'json',
});`}
              </Highlight>
            </div>
            <h5>Publisher Usage (Electron Forge &gt;= 6)</h5>
            <div className={styles.codeCard}>
              <Highlight className="javascript">
{`const forgeConfig = {
  // More config
  publishers: [
    {
      name: '@electron-forge/publisher-nucleus',
      config: {
        host: '${window.location.protocol}//${window.location.host}',
        appId: '${app.id}',
        channelId: '${channel.id}',
        token: process.env.NUCLEUS_TOKEN // This should be set securely
      }
    }
  ]
  // More config
};`}
              </Highlight>
            </div>
            <h5>Latest Release Download</h5>
            <div className={styles.codeCard} style={{ fontSize: 14, fontFamily: '"SFMono-Medium", "SF Mono", "Segoe UI Mono", "Roboto Mono", "Ubuntu Mono", Menlo, Courier, monospace' }}>
              <p>The latest release in this channel which is set to 100% rollout will be available at:</p>
              <p>{`${this.props.baseUpdateUrl}/${app.slug}/${channel.id}/latest/{platform}/{arch}/${app.name}.{extension}`}</p>
              <br />
              <p>For example, your .EXE installer</p>
              <p>{`${this.props.baseUpdateUrl}/${app.slug}/${channel.id}/latest/win32/x64/${app.name}.exe`}</p>
            </div>
            <h5>Yum Repo Usage</h5>
            <div className={styles.codeCard}>
              <Highlight className="bash">
{`wget "${this.props.baseUpdateUrl}/${app.slug}/${channel.id}/linux/${app.slug}.repo"
sudo mv "${app.slug}.repo" "/etc/yum.repos.d/${app.slug}.repo"
rpm --import ${this.props.baseUpdateUrl}/public.key
yum install <package-name>`}
              </Highlight>
            </div>
            <h5>Apt Repo Usage</h5>
            <div className={styles.codeCard}>
              <Highlight className="bash">
{`sudo sh -c 'echo "deb \"${this.props.baseUpdateUrl}/${app.slug}/${channel.id}/linux/debian/\" binary/" > /etc/apt/sources.list.d/${app.slug}.list'
wget -O - ${this.props.baseUpdateUrl}/public.key | sudo apt-key add -
sudo apt-get update
sudo apt-get install <package-name>`}
              </Highlight>
            </div>
          </div>
        </details>
        <div className={styles.dangerZone}>
          <div>
            <h5>Danger zone</h5>
            <p>Deleting this channel will permanently delete all of its releases and files.</p>
          </div>
          <AkButton appearance="danger" onClick={() => this.deleteChannel(channel)} isDisabled={this.props.hasPendingMigration}>Delete channel</AkButton>
        </div>
      </div>
    );
  }

  resetToken = async () => {
    const app = this.getApp();
    if (!app) return;
    if (!confirm('Are you sure? Resetting the token will break any existing upload configs in builds!!')) return;
    this.setState({
      resetting: true,
    });
    const newApp = await (await fetch(`/rest/app/${app.id}/refresh_token`, {
      credentials: 'include',
      method: 'POST',
    })).json();
    this.props.setApps(this.props.apps.map((tApp) => {
      if (tApp.id !== newApp.id) return tApp;
      return newApp;
    }));
    this.setState({
      resetting: false,
    });
  }

  private onNewIcon = async (files: FileList) => {
    const app = this.getApp();
    if (app && files && files.length &&
        files[0] && files[0].type === 'image/png') {
      const form = new FormData();
      form.append('icon', files[0]);
      await fetch(`/rest/app/${app.id}/icon`, {
        credentials: 'include',
        method: 'POST',
        body: form,
      });
      (document.querySelector('#app-logo') as HTMLImageElement).src += '?bump';
      alert('Although the image has been uploaded, please be aware that on ' +
        'some Nucleus configuration the image may not update for 15-30 ' +
        'minutes due to the use of a CDN');
    }
    (document.querySelector(`.${styles.img} input[type="file"]`) as HTMLInputElement).value = '';
  }

  render() {
    const app = this.getApp();
    const channels = app ? app.channels.slice().sort((a, b) => a.name.localeCompare(b.name)) : [];
    const selectedChannel = this.state.creatingChannel ? null : (
      channels.find(channel => channel.id === this.state.selectedChannelId) || channels[0] || null
    );

    return (
      <div>
        <PageLoader visible={this.state.loading} />
        {
          !this.state.loading && this.props.apps ?
          (
            app
            ? <div className={styles.appPage}>
              <header className={styles.appHeader}>
                <div>
                  <div className={styles.eyebrow}>Application</div>
                  <h1>{app.name}</h1>
                  <p>Manage release channels, application access, and integrations.</p>
                </div>
                <div className={styles.appMeta}>
                  <span>Application slug</span>
                  <code>{app.slug}</code>
                </div>
              </header>
              <div className={styles.settingsGrid}>
                <section className={styles.panel}>
                  <HelpHeader
                    title="API Token"
                    help={
                      <p>
                        This is the API token to use in the code examples provided in the Channel's
                        section.  Make sure you don't share with anyone or hard code this value
                        into Version Control.
                      </p>
                    }
                    position="right top"
                  />
                  <p className={styles.panelDescription}>Authenticate publishers and other Nucleus API clients.</p>
                  <div className={styles.tokenContainer}>
                    <AkFieldBase isLoading={this.state.resetting} isReadyOnly shouldFitContainer>
                      <input className={styles.token} type="text" value={app.token} readOnly aria-label="Application API token" />
                    </AkFieldBase>
                    <div className={styles.tokenActions}>
                      <AkButton appearance="danger" onClick={this.resetToken} isDisabled={this.props.hasPendingMigration}>Reset Token</AkButton>
                    </div>
                  </div>
                </section>
                <section className={`${styles.panel} ${styles.iconPanel}`}>
                  <div>
                    <h2>Application Icon</h2>
                    <p className={styles.panelDescription}>Upload a PNG icon to represent this application.</p>
                  </div>
                  <div className={styles.iconContainer}>
                    <UploadField
                      onFiles={this.onNewIcon}
                      containerProps={{
                        className: styles.img,
                      }}
                      uploadProps={{
                        accept: '.png',
                      }}
                    >
                      <img id="app-logo" src={`${this.props.baseUpdateUrl}/${app.slug}/icon.png`} alt={`${app.name} icon`} />
                      <div className={styles.after}>Change Icon</div>
                    </UploadField>
                  </div>
                </section>
              </div>
              <section className={`${styles.panel} ${styles.channelsPanel}`}>
                <div className={styles.sectionHeader}>
                  <div>
                    <h2>Channels</h2>
                    <p>Review releases, download files, and manage each release stream.</p>
                  </div>
                  <div className={styles.sectionActions}>
                    <span className={styles.count}>{channels.length} {channels.length === 1 ? 'channel' : 'channels'}</span>
                    <button
                      type="button"
                      className={styles.addChannelButton}
                      onClick={this.showNewChannel}
                      disabled={this.props.hasPendingMigration}
                    >
                      <AddIcon label="New channel" size="small" />
                      <span>New channel</span>
                    </button>
                  </div>
                </div>
                {
                  channels.length > 0
                  ? (
                    <div className={styles.channelTabs} aria-label="Release channels">
                      {channels.map(channel => (
                        <button
                          type="button"
                          key={channel.id}
                          className={`${styles.channelTab} ${selectedChannel && selectedChannel.id === channel.id ? styles.activeChannelTab : ''}`}
                          onClick={this.selectChannel(channel.id)}
                          aria-pressed={!!selectedChannel && selectedChannel.id === channel.id}
                        >
                          <span>{channel.name}</span>
                          <span className={styles.channelTabCount}>{channel.versions.length}</span>
                        </button>
                      ))}
                    </div>
                  )
                  : null
                }
                <div className={styles.channelContent} key={this.state.creatingChannel ? 'new-channel' : (selectedChannel && selectedChannel.id) || 'empty-channel'}>
                  {selectedChannel ? this.renderChannel(app, selectedChannel) : this.renderNewChannel(channels.length > 0)}
                </div>
              </section>
              <div className={styles.secondaryGrid}>
                <section className={styles.panel}>
                  <HelpHeader
                    title="Team"
                    help={
                      <div>
                        <p>This list should contain user identifiers for members of your team.</p>
                        <p>Anyone in this list will have permissions to view this app and make changes to its Nucleus configuration.</p>
                        <p>For reference your identifier is <b>"{this.props.user.id}"</b></p>
                      </div>
                    }
                  />
                  <p className={styles.panelDescription}>Control who can view and manage this application.</p>
                  <AkMultiSelect
                    key={this.state.multiDraw}
                    createNewItemLabel="Add Team Member"
                    selectedItems={app.team.map(member => ({
                      content: member,
                    })).sort()}
                    label="Team Members"
                    shouldFitContainer
                    shouldAllowCreateItem
                    filterValue={this.state.teamFilterValue}
                    isOpen={this.state.isTeamListOpen}
                    onFilterChange={this.updateFilterValue}
                    onOpenChange={this.handleOpenChange}
                    onNewItemCreated={this.handleTeamAdd}
                    onRemoved={this.handleTeamRemove}
                    isDisabled={this.state.teamUpdating || this.props.hasPendingMigration}
                  />
                </section>
                <WebHookManagement
                  app={app}
                  apps={this.props.apps}
                  setApps={this.props.setApps}
                  hasPendingMigration={this.props.hasPendingMigration}
                />
              </div>
            </div>
            : (
              <div className={styles.notFound}>
                <h1>404</h1>
                <h3>App Not Found</h3>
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
  baseUpdateUrl: state.base,
  user: state.user.user,
  hasPendingMigration: state.migrations.hasPendingMigration,
});

const mapDispatchToProps = (dispatch: Dispatch<void>) => ({
  setApps: (apps: NucleusApp[]) => dispatch(setApps(apps)),
});

export default connect<AppPageReduxProps, AppPageReduxDispatchProps, AppPageComponentProps>(mapStateToProps, mapDispatchToProps)(AppPage);
