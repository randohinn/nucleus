import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import debug = require('debug');

import { CloudFrontBatchInvalidator } from './CloudFrontBatchInvalidator';
import * as config from '../../config';

const d = debug('nucleus:s3');

export default class S3Store implements IFileStore {
  constructor(public s3Config = config.s3) {}

  public async hasFile(key: string) {
    try {
      await this.getS3().send(new HeadObjectCommand({
        Bucket: this.s3Config.bucketName,
        Key: key,
      }));
      return true;
    } catch (err) {
      if (this.isNotFound(err)) return false;
      // Preserve the old conservative behavior: an unknown error must not cause
      // an existing object to be overwritten.
      return true;
    }
  }

  public async getFileSize(key: string) {
    try {
      const info = await this.getS3().send(new HeadObjectCommand({
        Bucket: this.s3Config.bucketName,
        Key: key,
      }));
      return info.ContentLength || 0;
    } catch (err) {
      if (this.isNotFound(err)) return 0;
      throw err;
    }
  }

  public async putFile(key: string, data: Buffer, overwrite = false) {
    d(`Putting file: '${key}', overwrite=${overwrite ? 'true' : 'false'}`);
    let wrote = false;
    if (overwrite || !await this.hasFile(key)) {
      d("Deciding to write file (either because overwrite is enabled or the key didn't exist)");
      await this.getS3().send(new PutObjectCommand({
        Bucket: this.s3Config.bucketName,
        Key: key,
        Body: data,
        ACL: 'public-read',
      }));
      wrote = true;
    }
    if (overwrite) {
      CloudFrontBatchInvalidator.get(this).addToBatch(key);
    }
    return wrote;
  }

  public async getFile(key: string) {
    d(`Fetching file: '${key}'`);
    try {
      const data = await this.getS3().send(new GetObjectCommand({
        Bucket: this.s3Config.bucketName,
        Key: key,
      }));
      if (!data.Body) return Buffer.alloc(0);
      return Buffer.from(await data.Body.transformToByteArray());
    } catch (err) {
      d('File not found, defaulting to empty buffer');
      return Buffer.alloc(0);
    }
  }

  public async deletePath(key: string) {
    d(`Deleting files under path: '${key}'`);
    const keys = await this.listFiles(key);
    d(`Found objects to delete: [${keys.join(', ')}]`);
    if (keys.length === 0) return;
    await this.getS3().send(new DeleteObjectsCommand({
      Bucket: this.s3Config.bucketName,
      Delete: {
        Objects: keys.map(objectKey => ({
          Key: objectKey,
        })),
      },
    }));
  }

  public async getPublicBaseUrl() {
    const { cloudfront, init } = this.s3Config;

    if (cloudfront) {
      return cloudfront.publicUrl;
    }

    if (init && init.endpoint) {
      return init.endpoint;
    }

    return `https://${this.s3Config.bucketName}.s3.amazonaws.com`;
  }

  public async listFiles(prefix: string) {
    d(`Listing files under path: '${prefix}'`);
    const objects = await this.getS3().send(new ListObjectsCommand({
      Bucket: this.s3Config.bucketName,
      Prefix: prefix,
    }));
    return (objects.Contents || [])
      .map(object => object.Key)
      .filter((key): key is string => !!key);
  }

  private isNotFound(err: any) {
    return err && (err.name === 'NotFound' || err.name === 'NoSuchKey' ||
      (err.$metadata && err.$metadata.httpStatusCode === 404));
  }

  private getS3() {
    if (this.s3Config.init) {
      const { endpoint, s3ForcePathStyle } = this.s3Config.init;
      return new S3Client({
        endpoint,
        forcePathStyle: s3ForcePathStyle,
        region: process.env.AWS_REGION || 'us-east-1',
      });
    }
    return new S3Client({});
  }
}
