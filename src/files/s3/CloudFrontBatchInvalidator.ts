import {
  CloudFrontClient,
  CreateInvalidationCommand,
} from '@aws-sdk/client-cloudfront';
import debug = require('debug');

import S3Store from './S3Store';

const hat = require('hat');

const d = debug('nucleus:s3:cloudfront-invalidator');

const invalidators: {
  [id: string]: CloudFrontBatchInvalidator;
} = {};

const INVALIDATE_PER_ATTEMPT = 500;

export class CloudFrontBatchInvalidator {
  private lastAdd: number = 0;
  private queue: string[] = [];
  nextTimer: NodeJS.Timeout;

  static noopInvalidator = new CloudFrontBatchInvalidator(null);

  static get(store: S3Store) {
    if (!store.s3Config.cloudfront) {
      return CloudFrontBatchInvalidator.noopInvalidator;
    }
    if (!invalidators[store.s3Config.cloudfront.distributionId]) {
      invalidators[store.s3Config.cloudfront.distributionId] = new CloudFrontBatchInvalidator(store.s3Config.cloudfront);
    }
    return invalidators[store.s3Config.cloudfront.distributionId];
  }

  private constructor(private cloudfrontConfig: S3Options['cloudfront']) {
    if (cloudfrontConfig) {
      this.queueUp();
    }
  }

  public addToBatch = (key: string) => {
    if (!this.cloudfrontConfig) return;
    const sanitizedKey = encodeURI(`/${key}`);
    if (this.queue.some(item => item === sanitizedKey)) return;
    this.queue.push(sanitizedKey);
    this.lastAdd = Date.now();
  }

  private queueUp() {
    clearTimeout(this.nextTimer);
    this.nextTimer = setTimeout(() => this.runJob(), 30000);
  }

  async runJob() {
    if (this.queue.length === 0 || Date.now() - this.lastAdd <= 20000) {
      return this.queueUp();
    }
    d('running cloudfront batch invalidator');
    const itemsToUse = this.queue.slice(0, INVALIDATE_PER_ATTEMPT);
    this.queue = this.queue.slice(INVALIDATE_PER_ATTEMPT);

    try {
      await new CloudFrontClient({}).send(new CreateInvalidationCommand({
        DistributionId: this.cloudfrontConfig!.distributionId,
        InvalidationBatch: {
          CallerReference: hat(),
          Paths: {
            Quantity: itemsToUse.length,
            Items: itemsToUse,
          },
        },
      }));
      d('batch invalidation succeeded, moving along');
    } catch (err) {
      console.error(JSON.stringify({
        err,
        message: 'Failed to invalidate',
        keys: itemsToUse,
      }));
      this.queue.push(...itemsToUse);
    } finally {
      this.queueUp();
    }
  }
}
