import * as React from 'react';
import * as semver from 'semver';

import AkBanner from '@atlaskit/banner';
import AkButton from '@atlaskit/button';
import AkModalDialog from '@atlaskit/modal-dialog';
import AkSpinner from '@atlaskit/spinner';
import ChevronRightIcon from '@atlaskit/icon/glyph/chevron-right';
import DownloadIcon from '@atlaskit/icon/glyph/download';
import WarningIcon from '@atlaskit/icon/glyph/warning';

import * as styles from './ChannelVersionList.scss';

export interface ChannelVersionListProps {
  app: NucleusApp;
  channel: NucleusChannel;
  baseUpdateUrl: string;
  updateApps: (showLoading: boolean) => Promise<void>;
  hasPendingMigration: boolean;
}

interface PossiblePreReleaseVersion {
  version: NucleusVersion;
  isPreRelease: boolean;
  preReleaseId: number | null;
  preReleaseDate: string | null;
}

type VersionTab = 'released' | 'draft';

interface ChannelVersionListState {
  loading: boolean;
  activeVersionTab: VersionTab;
  temporaryVersions: ITemporarySave[];
  modalVersion: PossiblePreReleaseVersion | null;
  actionRunning: boolean;
  modalOpen: boolean;
}

export default class ChannelVersionList extends React.PureComponent<ChannelVersionListProps, ChannelVersionListState> {
  state = {
    loading: true,
    activeVersionTab: 'released' as VersionTab,
    temporaryVersions: [],
    modalVersion: null as (PossiblePreReleaseVersion | null),
    modalOpen: false,
    actionRunning: false,
  };

  componentDidMount() {
    this.fetch();
  }

  componentDidUpdate(prevProps: ChannelVersionListProps) {
    if (prevProps.app.id !== this.props.app.id || prevProps.channel.id !== this.props.channel.id) {
      this.fetch();
    }
    if (this.state.modalVersion && !this.state.modalVersion.isPreRelease) {
      const foundVersion = this.props.channel.versions.find(version => version.name === this.state.modalVersion.version.name);
      if (!foundVersion) return;
      if (JSON.stringify(this.state.modalVersion.version) !== JSON.stringify(foundVersion)) {
        this.setState({
          modalVersion: Object.assign({}, this.state.modalVersion, {
            version: foundVersion,
          }),
        });
      }
    }
  }

  private fetch = async () => {
    this.setState({
      loading: true,
      temporaryVersions: [],
    });
    const resp = await fetch(`/rest/app/${this.props.app.id}/channel/${this.props.channel.id}/temporary_releases`, {
      credentials: 'include',
    });
    this.setState({
      loading: false,
      temporaryVersions: await resp.json(),
    });
  }

  showVersionModal = (version: NucleusVersion, isPreRelease = false, preReleaseId = null, preReleaseDate = null) => () => {
    this.setState({
      modalVersion: {
        version,
        isPreRelease,
        preReleaseId,
        preReleaseDate,
      },
      modalOpen: true,
    });
  }

  remapDraft(draftVersion: ITemporarySave) {
    const ret: NucleusVersion = {
      name: draftVersion.version,
      dead: false,
      rollout: 0,
      files: draftVersion.filenames.map(fileName => ({
        fileName,
        arch: draftVersion.arch,
        platform: draftVersion.platform,
        type: 'unknown' as FileType,
        sha1: '',
        sha256: '',
      })),
    };
    return ret;
  }

  showDraftVersionModal = (draftVersion: ITemporarySave) => {
    return this.showVersionModal(this.remapDraft(draftVersion), true, draftVersion.id, draftVersion.date);
  }

  closeModal = () => {
    if (this.state.actionRunning) return;
    this.setState({
      modalOpen: false,
    });
  }

  private selectVersionTab = (activeVersionTab: VersionTab) => () => {
    this.setState({ activeVersionTab });
  }

  private renderReleasedVersions() {
    if (this.props.channel.versions.length === 0) {
      return (
        <div className={styles.emptyVersions}>
          <strong>No released versions</strong>
          <span>Published versions will appear here.</span>
        </div>
      );
    }
    return this.props.channel.versions.map(version => (
      <button
        type="button"
        key={version.name}
        className={`${styles.versionSelect} ${version.dead ? styles.deadVersion : ''}`}
        onClick={this.showVersionModal(version)}
      >
        <span className={styles.versionMain}>
          <span className={styles.versionName}>{version.name}</span>
          <span className={styles.versionSubline}>{version.files.length} {version.files.length === 1 ? 'file' : 'files'}</span>
        </span>
        <span className={styles.versionSide}>
          <span className={`${styles.versionRollout} ${version.rollout === 100 && !version.dead ? styles.fullRollout : ''}`}>
            {version.dead ? 'Dead' : `${version.rollout}% rollout`}
          </span>
          <ChevronRightIcon label={`View version ${version.name}`} size="small" />
        </span>
      </button>
    ));
  }

  private renderDraftVersions() {
    if (this.state.temporaryVersions.length === 0) {
      return (
        <div className={styles.emptyVersions}>
          <strong>No draft versions</strong>
          <span>Uploaded files that have not been published will appear here.</span>
        </div>
      );
    }
    return this.state.temporaryVersions.map(version => (
      <button type="button" key={version.id} className={styles.versionSelect} onClick={this.showDraftVersionModal(version)}>
        <span className={styles.versionMain}>
          <span className={styles.versionName}>{version.version}</span>
          <span className={styles.versionSubline}>
            {version.platform} · {version.arch} · {version.filenames.length} {version.filenames.length === 1 ? 'file' : 'files'}
          </span>
        </span>
        <span className={styles.versionSide}>
          <span className={styles.draftBadge}>Draft</span>
          <ChevronRightIcon label={`Review draft ${version.version}`} size="small" />
        </span>
      </button>
    ));
  }

  private fileExt(fileName) {
    const arr = fileName.split('.');
    return arr[arr.length - 1];
  }

  private download = file => () => {
    const version = this.state.modalVersion.version.name;

    let downloadURL = `${this.props.baseUpdateUrl}/${this.props.app.slug}/${this.props.channel.id}/_index/${version}/${file.platform}/${file.arch}/${file.fileName}`;

    if (this.state.modalVersion && this.state.modalVersion.isPreRelease) {
      downloadURL = `/rest/app/${this.props.app.id}/channel/${this.props.channel.id}/temporary_releases/${this.state.modalVersion.preReleaseId}/${file.fileName}`;
    }
    const aTag = document.createElement('a');
    aTag.href = downloadURL;
    aTag.download = 'true';
    aTag.click();
  }

  private release = async () => {
    if (this.state.modalVersion && this.state.modalVersion.isPreRelease) {
      if (!confirm('Are you sure you want to release this pre-release?')) return;
      this.setState({
        actionRunning: true,
      });
      const response = await fetch(`/rest/app/${this.props.app.id}/channel/${this.props.channel.id}/temporary_releases/${this.state.modalVersion.preReleaseId}/release`, {
        credentials: 'include',
        method: 'POST',
      });
      if (response.status === 409) {
        alert('A release is already in progress, please wait a while and try again');
        this.setState({
          actionRunning: false,
        });
        return;
      }
      await this.fetch();
      await this.props.updateApps(false);
      this.setState({
        actionRunning: false,
        activeVersionTab: 'released',
        modalOpen: false,
      });
    }
  }

  private delete = async () => {
    if (this.state.modalVersion && this.state.modalVersion.isPreRelease) {
      if (!confirm('Are you sure you want to delete this pre-release?')) return;
      this.setState({
        actionRunning: true,
      });
      const response = await fetch(`/rest/app/${this.props.app.id}/channel/${this.props.channel.id}/temporary_releases/${this.state.modalVersion.preReleaseId}/delete`, {
        credentials: 'include',
        method: 'POST',
      });
      await this.fetch();
      this.setState({
        actionRunning: false,
        modalOpen: false,
      });
    }
  }

  private toggleVersionDeath = async () => {
    if (this.state.modalVersion && !this.state.modalVersion.isPreRelease) {
      if (!confirm(`Are you sure you want to ${this.state.modalVersion.version.dead ? 'bring this version back to life?' : 'mark this version as dead?'}`)) return;
      this.setState({
        actionRunning: true,
      });
      const headers = new Headers();
      headers.append('Content-Type', 'application/json');
      const response = await fetch(`/rest/app/${this.props.app.id}/channel/${this.props.channel.id}/dead`, {
        headers,
        credentials: 'include',
        method: 'POST',
        body: JSON.stringify({
          version: this.state.modalVersion.version.name,
          dead: !this.state.modalVersion.version.dead,
        }),
      });
      await this.props.updateApps(false);
      this.setState({
        actionRunning: false,
      });
    }
  }

  private modifyRollout = async () => {
    if (this.state.modalVersion && !this.state.modalVersion.isPreRelease) {
      const rawValue = prompt('Please enter a new rollout percentage (between 0 and 100)');
      if (typeof rawValue !== 'string') return;
      const newRollout = parseInt(rawValue, 10);
      if (isNaN(newRollout) || newRollout < 0 || newRollout > 100) return alert('Invalid rollout percentage entered, expected a number between 0 and 100');
      this.setState({
        actionRunning: true,
      });
      const headers = new Headers();
      headers.append('Content-Type', 'application/json');
      await fetch(`/rest/app/${this.props.app.id}/channel/${this.props.channel.id}/rollout`, {
        headers,
        credentials: 'include',
        method: 'POST',
        body: JSON.stringify({
          version: this.state.modalVersion.version.name,
          rollout: newRollout,
        }),
      });
      await this.props.updateApps(false);
      this.setState({
        actionRunning: false,
      });
    }
  }

  get killButton() {
    if (!this.state.modalVersion) return null;
    let appearance = 'danger';
    let text = 'Mark as Dead';
    if (this.state.modalVersion.version.dead) {
      appearance = 'help';
      text = 'Revive';
    }
    return (
      <AkButton
        appearance={appearance as any}
        onClick={this.toggleVersionDeath}
        isDisabled={this.state.actionRunning || this.props.hasPendingMigration}
      >
        {text}
      </AkButton>
    );
  }

  render() {
    if (this.state.loading) {
      return <div className={styles.loading}><AkSpinner size={40} /></div>;
    }
    let foundIndex = -1;
    this.props.channel.versions.forEach((version, index) => {
      if (this.state.modalVersion && version.name === this.state.modalVersion.version.name) {
        foundIndex = index;
      }
    });
    const hasFullRolloutAfter = this.state.modalVersion ? !!this.props.channel.versions.find((version) => {
      return !version.dead && version.rollout === 100 && semver.gt(version.name, this.state.modalVersion.version.name);
    }) : false;
    const latestDraft = this.state.temporaryVersions[this.state.temporaryVersions.length - 1];
    return (
      <div className={styles.versionsContainer}>
        {
          latestDraft
          ? (
            <div className={styles.publishBanner}>
              <WarningIcon label="Unpublished version" size="small" />
              <div className={styles.publishBannerContent}>
                <span>Version <strong>{latestDraft.version}</strong> is ready to be published.</span>
                <AkButton
                  appearance="primary"
                  onClick={this.showDraftVersionModal(latestDraft)}
                  isDisabled={this.state.actionRunning || this.props.hasPendingMigration}
                >
                  Review &amp; Publish
                </AkButton>
              </div>
            </div>
          )
          : null
        }
        <div className={styles.versionTabs} aria-label="Version status">
          <button
            type="button"
            className={`${styles.versionTab} ${this.state.activeVersionTab === 'released' ? styles.activeVersionTab : ''}`}
            onClick={this.selectVersionTab('released')}
            aria-pressed={this.state.activeVersionTab === 'released'}
          >
            <span>Released</span>
            <span className={styles.versionTabCount}>{this.props.channel.versions.length}</span>
          </button>
          <button
            type="button"
            className={`${styles.versionTab} ${this.state.activeVersionTab === 'draft' ? styles.activeVersionTab : ''}`}
            onClick={this.selectVersionTab('draft')}
            aria-pressed={this.state.activeVersionTab === 'draft'}
          >
            <span>Drafts</span>
            <span className={styles.versionTabCount}>{this.state.temporaryVersions.length}</span>
          </button>
        </div>
        <div className={styles.versionGrid}>
          {this.state.activeVersionTab === 'released' ? this.renderReleasedVersions() : this.renderDraftVersions()}
        </div>
        {
          this.state.modalVersion
          ? (
            <AkModalDialog
              header={<h4 className={styles.modalTitle}>Version: {this.state.modalVersion.version.name}</h4>}
              footer={<div className={styles.modalActions}>
                { !this.state.modalVersion.isPreRelease && hasFullRolloutAfter ? this.killButton : null }
                <AkButton appearance="primary" onClick={this.closeModal} isDisabled={this.state.actionRunning}>Done</AkButton>
                { this.state.modalVersion.isPreRelease ? <AkButton appearance="primary" onClick={this.release} isDisabled={this.state.actionRunning || this.props.hasPendingMigration}>Release</AkButton> : null }
                { this.state.modalVersion.isPreRelease ? <AkButton appearance="danger" onClick={this.delete} isDisabled={this.state.actionRunning || this.props.hasPendingMigration}>Delete</AkButton> : null }
              </div>}
              isOpen={this.state.modalOpen}
              onDialogDismissed={this.closeModal}
            >
              <div className={`${styles.versionModalSpinner} ${this.state.actionRunning ? styles.versionModalSpinning : ''}`}>
                <AkSpinner size={40} />
              </div>
              {
                this.state.modalVersion.isPreRelease
                ? (
                  <AkBanner icon={<WarningIcon label="Warning" />} isOpen>
                    This is a set of pre-release files, click Release to make them public
                  </AkBanner>
                ) : null
              }
              {
                this.state.modalVersion.version.dead
                ? (
                  <AkBanner icon={<WarningIcon label="Warning" />} isOpen>
                    This version has been marked as dead
                  </AkBanner>
                ) : null
              }
              {
                this.state.modalVersion.isPreRelease
                ? (
                  <p>
                    Uploaded: {this.state.modalVersion.preReleaseDate}
                  </p>
                ) : null
              }
              {
                this.state.modalVersion.isPreRelease
                ? null
                : (
                  <div style={{ marginTop: 4 }}>
                    <b>Current Rollout: </b>{this.state.modalVersion.version.rollout}%
                    {
                      this.state.modalVersion.version.rollout !== 100 && !this.state.modalVersion.version.dead
                      ? (
                        <button
                          type="button"
                          className={styles.editRollout}
                          disabled={this.props.hasPendingMigration}
                          onClick={this.modifyRollout}
                        >
                          Edit
                        </button>
                      ) : null
                    }
                  </div>
                )
              }
              <div className={styles.fileDownloadGrid}>
                {this.state.modalVersion.version.files.map(file => (
                  <button
                    type="button"
                    key={`${file.fileName}-${file.platform}-${file.arch}`}
                    className={styles.fileDownloadContainer}
                    onClick={this.download(file)}
                    aria-label={`Download ${file.fileName}`}
                  >
                    <div className={styles.fileDownload}>
                      <div className={styles.fileName}>
                        <DownloadIcon label="Download" />
                        <div>{file.fileName}</div>
                      </div>
                      <div className={styles.fileInfo}>
                        <span>Arch: {file.arch}</span>
                        <span>Platform: {file.platform}</span>
                        <span>Ext: {this.fileExt(file.fileName)}</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </AkModalDialog>
          )
          : null
        }
      </div>
    );
  }
}
