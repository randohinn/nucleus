import * as React from 'react';
import * as semver from 'semver';

import AkButton from '@atlaskit/button';
import AkModalDialog from '@atlaskit/modal-dialog';
import AkSpinner from '@atlaskit/spinner';
import ChevronRightIcon from '@atlaskit/icon/glyph/chevron-right';
import CrossIcon from '@atlaskit/icon/glyph/cross';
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
    let text = 'Mark as dead';
    if (this.state.modalVersion.version.dead) {
      appearance = 'default';
      text = 'Revive version';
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
            <div className={styles.releaseModal}>
              <AkModalDialog
                width={680}
                header={
                  <div className={styles.modalHeader}>
                    <div className={styles.modalHeading}>
                      <span className={styles.modalEyebrow}>
                        {this.state.modalVersion.isPreRelease ? 'Release review' : 'Version details'}
                      </span>
                      <h4 className={styles.modalTitle}>{this.state.modalVersion.version.name}</h4>
                    </div>
                    <span className={`${styles.modalStatus} ${
                      this.state.modalVersion.isPreRelease ? styles.draftModalStatus :
                      this.state.modalVersion.version.dead ? styles.deadModalStatus :
                      this.state.modalVersion.version.rollout === 100 ? styles.fullModalStatus : ''
                    }`}>
                      {
                        this.state.modalVersion.isPreRelease ? 'Ready to publish' :
                        this.state.modalVersion.version.dead ? 'Dead' :
                        `${this.state.modalVersion.version.rollout}% rollout`
                      }
                    </span>
                    <button
                      type="button"
                      className={styles.modalClose}
                      onClick={this.closeModal}
                      disabled={this.state.actionRunning}
                      aria-label="Close release review"
                    >
                      <CrossIcon label="" size="small" />
                    </button>
                  </div>
                }
                footer={<div className={styles.modalActions}>
                  <div className={styles.modalSecondaryActions}>
                    { !this.state.modalVersion.isPreRelease && hasFullRolloutAfter ? this.killButton : null }
                    { this.state.modalVersion.isPreRelease ? <AkButton appearance="danger" onClick={this.delete} isDisabled={this.state.actionRunning || this.props.hasPendingMigration}>Delete draft</AkButton> : null }
                  </div>
                  <div className={styles.modalPrimaryActions}>
                    <AkButton onClick={this.closeModal} isDisabled={this.state.actionRunning}>{this.state.modalVersion.isPreRelease ? 'Cancel' : 'Done'}</AkButton>
                    { this.state.modalVersion.isPreRelease ? <AkButton appearance="primary" onClick={this.release} isDisabled={this.state.actionRunning || this.props.hasPendingMigration}>Publish release</AkButton> : null }
                  </div>
                </div>}
                isOpen={this.state.modalOpen}
                onDialogDismissed={this.closeModal}
              >
                <div className={`${styles.versionModalSpinner} ${this.state.actionRunning ? styles.versionModalSpinning : ''}`}>
                  <AkSpinner size={40} />
                </div>
                <div className={styles.releaseModalContent}>
                  {
                    this.state.modalVersion.isPreRelease
                    ? (
                      <div className={styles.modalNotice}>
                        <WarningIcon label="Draft release" size="small" />
                        <div>
                          <strong>Ready for review</strong>
                          <p>Review the files below, then publish this version to make it available in the {this.props.channel.name} channel.</p>
                        </div>
                      </div>
                    )
                    : null
                  }
                  {
                    this.state.modalVersion.version.dead
                    ? (
                      <div className={`${styles.modalNotice} ${styles.deadModalNotice}`}>
                        <WarningIcon label="Dead version" size="small" />
                        <div>
                          <strong>This version is unavailable</strong>
                          <p>It has been marked as dead and is not offered to clients.</p>
                        </div>
                      </div>
                    )
                    : null
                  }
                  {
                    this.state.modalVersion.isPreRelease
                    ? (
                      <div className={styles.releaseFacts}>
                        <div>
                          <span>Channel</span>
                          <strong>{this.props.channel.name}</strong>
                        </div>
                        <div>
                          <span>Uploaded</span>
                          <strong>{this.state.modalVersion.preReleaseDate}</strong>
                        </div>
                        <div>
                          <span>Files</span>
                          <strong>{this.state.modalVersion.version.files.length}</strong>
                        </div>
                      </div>
                    )
                    : (
                      <div className={styles.rolloutSummary}>
                        <div className={styles.rolloutHeader}>
                          <div>
                            <span>Current rollout</span>
                            <strong>{this.state.modalVersion.version.rollout}%</strong>
                          </div>
                          {
                            this.state.modalVersion.version.rollout !== 100 && !this.state.modalVersion.version.dead
                            ? (
                              <button
                                type="button"
                                className={styles.editRollout}
                                disabled={this.props.hasPendingMigration}
                                onClick={this.modifyRollout}
                              >
                                Edit rollout
                              </button>
                            )
                            : null
                          }
                        </div>
                        <div
                          className={styles.rolloutTrack}
                          role="progressbar"
                          aria-label="Current rollout"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={this.state.modalVersion.version.rollout}
                        >
                          <span style={{ width: `${this.state.modalVersion.version.rollout}%` }} />
                        </div>
                        <p>
                          {
                            this.state.modalVersion.version.dead ? 'Distribution is stopped for this version.' :
                            this.state.modalVersion.version.rollout === 100 ? 'Available to all clients in this channel.' :
                            `Currently available to ${this.state.modalVersion.version.rollout}% of clients in this channel.`
                          }
                        </p>
                      </div>
                    )
                  }
                  <div className={styles.filesSection}>
                    <div className={styles.filesHeader}>
                      <h5>Files</h5>
                      <span>{this.state.modalVersion.version.files.length} {this.state.modalVersion.version.files.length === 1 ? 'file' : 'files'}</span>
                    </div>
                    {
                      this.state.modalVersion.version.files.length > 0
                      ? (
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
                                <span className={styles.fileType}>{this.fileExt(file.fileName)}</span>
                                <div className={styles.fileDetails}>
                                  <div className={styles.fileName} title={file.fileName}>{file.fileName}</div>
                                  <div className={styles.fileInfo}>
                                    <span>{file.platform}</span>
                                    <span>{file.arch}</span>
                                  </div>
                                </div>
                                <span className={styles.fileDownloadAction}>
                                  <DownloadIcon label="" size="small" />
                                </span>
                              </div>
                            </button>
                          ))}
                        </div>
                      )
                      : <div className={styles.emptyFiles}>No files are attached to this version.</div>
                    }
                  </div>
                </div>
              </AkModalDialog>
            </div>
          )
          : null
        }
      </div>
    );
  }
}
