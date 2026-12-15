import { CloudFrontClient } from '@aws-sdk/client-cloudfront';
import { S3Client } from '@aws-sdk/client-s3';
import { expect } from 'chai';
import { SinonStub, stub } from 'sinon';

import { CloudFrontBatchInvalidator } from '../s3/CloudFrontBatchInvalidator';
import S3Store from '../s3/S3Store';

let distributionCounter = 0;

describe('S3Store', () => {
  let store: S3Store;
  let s3Config: S3Options;
  let s3Send: SinonStub;
  let cloudFrontSend: SinonStub;

  beforeEach(() => {
    s3Config = {
      bucketName: 'myBucket',
      cloudfront: null,
    };
    store = new S3Store(s3Config);
    s3Send = stub(S3Client.prototype as any, 'send');
    cloudFrontSend = stub(CloudFrontClient.prototype as any, 'send');
    s3Send.resolves({});
    cloudFrontSend.resolves({});
  });

  afterEach(() => {
    clearTimeout(CloudFrontBatchInvalidator.get(store).nextTimer);
    s3Send.restore();
    cloudFrontSend.restore();
  });

  const commandInput = (sendStub: SinonStub, call = 0) => {
    return sendStub.getCall(call).args[0].input;
  };

  const enableCloudFront = () => {
    distributionCounter += 1;
    s3Config.cloudfront = {
      distributionId: `test-distribution-${distributionCounter}`,
      publicUrl: 'https://this.is.custom/lel',
    };
  };

  const runInvalidation = async () => {
    const invalidator = CloudFrontBatchInvalidator.get(store);
    clearTimeout(invalidator.nextTimer);
    (invalidator as any).lastAdd = 0;
    await invalidator.runJob();
    clearTimeout(invalidator.nextTimer);
  };

  describe('getPublicBaseUrl', () => {
    it('should return the calculated S3 URL', async () => {
      expect(await store.getPublicBaseUrl()).to.equal('https://myBucket.s3.amazonaws.com');
    });

    it('should return the cloudfront static URL if provided', async () => {
      enableCloudFront();
      expect(await store.getPublicBaseUrl()).to.equal('https://this.is.custom/lel');
      delete s3Config.cloudfront;
    });
  });

  describe('putFile', () => {
    it('should write files to the correct key', async () => {
      s3Send.onFirstCall().callsFake(async () => {
        throw { name: 'NotFound' };
      });
      expect(await store.putFile('myKey', Buffer.from('value'))).to.equal(true);
      expect(s3Send.callCount).to.equal(2);
      expect(commandInput(s3Send, 1)).to.deep.include({ Key: 'myKey' });
    });

    it('should not overwrite files by default', async () => {
      expect(await store.putFile('myKey', Buffer.from('value'))).to.equal(false);
      expect(s3Send.callCount).to.equal(1);
    });

    it('should overwrite files when overwrite = true', async () => {
      expect(await store.putFile('myKey', Buffer.from('value'), true)).to.equal(true);
      expect(s3Send.callCount).to.equal(1);
    });

    it('should put objects with appropriate read config', async () => {
      await store.putFile('myKey', Buffer.from('value'), true);
      expect(commandInput(s3Send)).to.deep.equal({
        Bucket: 'myBucket',
        Key: 'myKey',
        Body: Buffer.from('value'),
        ACL: 'public-read',
      });
    });

    it('should trigger a cloudFront invalidation if cloudFront settings are set', async () => {
      enableCloudFront();
      expect(await store.putFile('myKey', Buffer.from('value'), true)).to.equal(true);
      expect(cloudFrontSend.callCount).to.equal(0);
      await runInvalidation();
      expect(cloudFrontSend.callCount).to.equal(1);
      const invalidateOptions = commandInput(cloudFrontSend);
      expect(invalidateOptions).to.have.property('DistributionId', s3Config.cloudfront!.distributionId);
      expect(invalidateOptions.InvalidationBatch.Paths.Quantity).to.equal(1);
      expect(invalidateOptions.InvalidationBatch.Paths.Items).to.deep.equal(['/myKey']);
    });

    it('should batch cloudFront invalidations if cloudFront settings are set', async () => {
      enableCloudFront();
      await store.putFile('myKey', Buffer.from('value'), true);
      await store.putFile('myKey2', Buffer.from('value2'), true);
      expect(cloudFrontSend.callCount).to.equal(0);
      await runInvalidation();
      expect(cloudFrontSend.callCount).to.equal(1);
      const invalidateOptions = commandInput(cloudFrontSend);
      expect(invalidateOptions.InvalidationBatch.Paths.Quantity).to.equal(2);
      expect(invalidateOptions.InvalidationBatch.Paths.Items).to.deep.equal(['/myKey', '/myKey2']);
    });

    it('should stack cloudFront invalidations on failure', async () => {
      enableCloudFront();
      cloudFrontSend.onFirstCall().rejects(new Error('Error'));
      await store.putFile('myKey', Buffer.from('value'), true);
      await store.putFile('myKey2', Buffer.from('value2'), true);
      await runInvalidation();
      expect(cloudFrontSend.callCount).to.equal(1);
      expect(commandInput(cloudFrontSend).InvalidationBatch.Paths.Items).to.deep.equal(['/myKey', '/myKey2']);

      await store.putFile('myKey3', Buffer.from('value3'), true);
      await runInvalidation();
      expect(cloudFrontSend.callCount).to.equal(2);
      const invalidateOptions = commandInput(cloudFrontSend, 1);
      expect(invalidateOptions.InvalidationBatch.Paths.Quantity).to.equal(3);
      expect(invalidateOptions.InvalidationBatch.Paths.Items).to.deep.equal(['/myKey', '/myKey2', '/myKey3']);
    });
  });

  describe('getFile', () => {
    it('should default to empty string buffer', async () => {
      s3Send.rejects(new Error('Not found'));
      expect((await store.getFile('key')).toString()).to.equal('');
      expect(s3Send.callCount).to.equal(1);
      expect(commandInput(s3Send).Key).to.equal('key');
    });

    it('should load the file contents if it exists', async () => {
      s3Send.resolves({
        Body: {
          transformToByteArray: async () => Buffer.from('thisIsValue'),
        },
      });
      expect((await store.getFile('key')).toString()).to.equal('thisIsValue');
    });
  });

  describe('hasFile', () => {
    it('should return true when headObject resolves', async () => {
      expect(await store.hasFile('myKey')).to.equal(true);
      expect(s3Send.callCount).to.equal(1);
    });

    it('should return false when headObject calls back with an error', async () => {
      s3Send.callsFake(async () => {
        throw { name: 'NotFound' };
      });
      expect(await store.hasFile('myKey')).to.equal(false);
      expect(s3Send.callCount).to.equal(1);
    });
  });
});
