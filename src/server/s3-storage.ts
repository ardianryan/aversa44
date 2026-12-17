import crypto from 'node:crypto';

export interface S3UploadResult {
  key: string;
  url: string;
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function encodeS3Path(key: string): string {
  return key
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

function rfc3986Encode(str: string): string {
  return encodeURIComponent(str).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function getS3EnvConfig(forGallery = false) {
  const useGalleryVars =
    forGallery &&
    Boolean(
      process.env.GALLERY_S3_ENDPOINT?.trim() &&
        process.env.GALLERY_S3_BUCKET?.trim() &&
        process.env.GALLERY_S3_ACCESS_KEY_ID?.trim() &&
        process.env.GALLERY_S3_SECRET_ACCESS_KEY?.trim(),
    );

  const endpoint = ((useGalleryVars ? process.env.GALLERY_S3_ENDPOINT : process.env.S3_ENDPOINT) || '')
    .trim()
    .replace(/\/+$/, '');
  const bucket = ((useGalleryVars ? process.env.GALLERY_S3_BUCKET : process.env.S3_BUCKET) || '').trim();
  const accessKeyId = ((useGalleryVars ? process.env.GALLERY_S3_ACCESS_KEY_ID : process.env.S3_ACCESS_KEY_ID) || '').trim();
  const secretAccessKey = (
    (useGalleryVars ? process.env.GALLERY_S3_SECRET_ACCESS_KEY : process.env.S3_SECRET_ACCESS_KEY) || ''
  ).trim();
  const region = ((useGalleryVars ? process.env.GALLERY_S3_REGION : process.env.S3_REGION) || 'auto').trim();
  const pathStyleRaw = (useGalleryVars ? process.env.GALLERY_S3_PATH_STYLE : process.env.S3_PATH_STYLE) || 'true';
  const pathStyle = pathStyleRaw.trim().toLowerCase() !== 'false';
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
    throw new Error('Konfigurasi penyimpanan S3 belum lengkap.');
  }
  return { endpoint, endpointUrl: new URL(endpoint), bucket, accessKeyId, secretAccessKey, region, pathStyle };
}

export function isGalleryS3Configured(): boolean {
  const hasGallery = Boolean(
    process.env.GALLERY_S3_ENDPOINT?.trim() &&
      process.env.GALLERY_S3_BUCKET?.trim() &&
      process.env.GALLERY_S3_ACCESS_KEY_ID?.trim() &&
      process.env.GALLERY_S3_SECRET_ACCESS_KEY?.trim(),
  );
  return hasGallery || isS3Configured();
}

function computeSigV4Signature(secretAccessKey: string, dateStamp: string, region: string, stringToSign: string): string {
  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, 's3');
  const kSigning = hmacSha256(kService, 'aws4_request');
  return crypto.createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');
}

function buildCanonicalQueryString(params: Record<string, string>): string {
  return Object.keys(params)
    .sort()
    .map((k) => `${rfc3986Encode(k)}=${rfc3986Encode(params[k] ?? '')}`)
    .join('&');
}

export function isS3Configured(): boolean {
  return Boolean(
    process.env.S3_ENDPOINT?.trim() &&
      process.env.S3_BUCKET?.trim() &&
      process.env.S3_ACCESS_KEY_ID?.trim() &&
      process.env.S3_SECRET_ACCESS_KEY?.trim(),
  );
}

/**
 * Uploads a buffer to S3-compatible object storage using AWS Signature V4.
 * Zero external SDK dependencies.
 */
export async function uploadPaymentProofToS3(
  buffer: Buffer,
  filename: string,
  contentType: string,
): Promise<S3UploadResult> {
  return uploadBufferToS3Folder(buffer, 'payments', filename, contentType);
}

export async function uploadStudioOutputToS3(
  buffer: Buffer,
  filename: string,
  contentType: string,
): Promise<S3UploadResult> {
  return uploadBufferToS3Folder(buffer, 'studio-outputs', filename, contentType);
}

/**
 * Uploads a gallery photo to an explicit full object key with private ACL
 * so raw URLs never bypass the 6-hour donation token gate.
 */
export async function uploadGalleryPhotoToS3(
  buffer: Buffer,
  fullObjectKey: string,
  contentType: string,
): Promise<S3UploadResult> {
  const cleanKey = fullObjectKey.replace(/^\/+/, '');
  return putObjectToS3Key(buffer, cleanKey, contentType, 'private', true);
}

async function uploadBufferToS3Folder(
  buffer: Buffer,
  folder: string,
  filename: string,
  contentType: string,
): Promise<S3UploadResult> {
  const rawPrefix = (process.env.S3_PREFIX || 'aversa-media').trim().replace(/^\/+|\/+$/g, '');
  const basePrefix = rawPrefix.replace(/\/payments$/i, '');
  const objectKey = basePrefix ? `${basePrefix}/${folder}/${filename}` : `${folder}/${filename}`;
  return putObjectToS3Key(buffer, objectKey, contentType, 'public-read', false);
}

async function putObjectToS3Key(
  buffer: Buffer,
  objectKey: string,
  contentType: string,
  acl: 'public-read' | 'private',
  forGallery = false,
): Promise<S3UploadResult> {
  const { endpointUrl, bucket, accessKeyId, secretAccessKey, region, pathStyle } = getS3EnvConfig(forGallery);

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(buffer);

  const encodedKey = encodeS3Path(objectKey);
  const host = pathStyle ? endpointUrl.host : `${bucket}.${endpointUrl.host}`;
  const canonicalUri = pathStyle ? `/${encodeURIComponent(bucket)}/${encodedKey}` : `/${encodedKey}`;
  const requestUrl = `${endpointUrl.protocol}//${host}${canonicalUri}`;

  const includeAcl = !(forGallery && acl === 'private');
  const canonicalHeaders =
    `content-type:${contentType}\n` +
    `host:${host}\n` +
    (includeAcl ? `x-amz-acl:${acl}\n` : '') +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = includeAcl
    ? 'content-type;host;x-amz-acl;x-amz-content-sha256;x-amz-date'
    : 'content-type;host;x-amz-content-sha256;x-amz-date';

  const canonicalRequest = [
    'PUT',
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const signature = computeSigV4Signature(secretAccessKey, dateStamp, region, stringToSign);

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const headers: Record<string, string> = {
    'Content-Type': contentType,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
    Authorization: authorization,
  };
  if (includeAcl) headers['x-amz-acl'] = acl;

  const res = await fetch(requestUrl, {
    method: 'PUT',
    headers,
    body: new Uint8Array(buffer),
    signal: AbortSignal.timeout(20000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Upload S3 gagal (HTTP ${res.status}): ${errText.slice(0, 120)}`);
  }

  const publicBase = (process.env.S3_PUBLIC_URL || '').trim().replace(/\/+$/, '');
  let publicUrl: string;
  if (publicBase) {
    const pubHost = new URL(publicBase).host;
    publicUrl = pubHost === bucket || !pathStyle
      ? `${publicBase}/${encodedKey}`
      : `${publicBase}/${encodeURIComponent(bucket)}/${encodedKey}`;
  } else {
    publicUrl = requestUrl;
  }

  return { key: objectKey, url: publicUrl };
}

export async function deleteObjectFromS3(objectKey: string, forGallery = false): Promise<void> {
  if (!objectKey) return;
  let endpointUrl: URL, bucket: string, accessKeyId: string, secretAccessKey: string, region: string, pathStyle: boolean;
  try {
    ({ endpointUrl, bucket, accessKeyId, secretAccessKey, region, pathStyle } = getS3EnvConfig(forGallery));
  } catch {
    return;
  }
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex('');
  const encodedKey = encodeS3Path(objectKey);
  const host = pathStyle ? endpointUrl.host : `${bucket}.${endpointUrl.host}`;
  const canonicalUri = pathStyle ? `/${encodeURIComponent(bucket)}/${encodedKey}` : `/${encodedKey}`;
  const requestUrl = `${endpointUrl.protocol}//${host}${canonicalUri}`;

  const canonicalHeaders =
    `host:${host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';

  const canonicalRequest = ['DELETE', canonicalUri, '', canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, sha256Hex(canonicalRequest)].join('\n');

  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, 's3');
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  await fetch(requestUrl, {
    method: 'DELETE',
    headers: {
      Authorization: authorization,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
    },
  }).catch(() => {});
}

export interface ListedS3Object {
  key: string;
  size: number;
  lastModified: string;
}

/**
 * Lists all objects under a given S3 prefix using ListObjectsV2 pagination.
 */
export async function listS3ObjectsByPrefix(prefix: string): Promise<ListedS3Object[]> {
  const { endpointUrl, bucket, accessKeyId, secretAccessKey, region, pathStyle } = getS3EnvConfig(true);
  const normalizedPrefix = prefix.trim().replace(/^\/+/, '');
  const host = pathStyle ? endpointUrl.host : `${bucket}.${endpointUrl.host}`;
  const canonicalUri = pathStyle ? `/${encodeURIComponent(bucket)}` : '/';

  const results: ListedS3Object[] = [];
  let continuationToken: string | undefined;

  for (let page = 0; page < 50; page++) {
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const payloadHash = sha256Hex('');

    const queryParams: Record<string, string> = {
      'list-type': '2',
      'max-keys': '1000',
      prefix: normalizedPrefix,
    };
    if (continuationToken) {
      queryParams['continuation-token'] = continuationToken;
    }
    const canonicalQuery = buildCanonicalQueryString(queryParams);
    const canonicalHeaders =
      `host:${host}\n` +
      `x-amz-content-sha256:${payloadHash}\n` +
      `x-amz-date:${amzDate}\n`;
    const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';

    const canonicalRequest = ['GET', canonicalUri, canonicalQuery, canonicalHeaders, signedHeaders, payloadHash].join('\n');
    const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
    const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, sha256Hex(canonicalRequest)].join('\n');
    const signature = computeSigV4Signature(secretAccessKey, dateStamp, region, stringToSign);
    const authorization =
      `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, ` +
      `SignedHeaders=${signedHeaders}, Signature=${signature}`;

    const requestUrl = `${endpointUrl.protocol}//${host}${canonicalUri}?${canonicalQuery}`;
    const res = await fetch(requestUrl, {
      method: 'GET',
      headers: {
        Authorization: authorization,
        'x-amz-content-sha256': payloadHash,
        'x-amz-date': amzDate,
      },
      signal: AbortSignal.timeout(20000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Sync S3 ListObjectsV2 gagal (HTTP ${res.status}): ${errText.slice(0, 140)}`);
    }

    const xml = await res.text();
    const contentRegex = /<Contents>([\s\S]*?)<\/Contents>/g;
    let match: RegExpExecArray | null;
    while ((match = contentRegex.exec(xml)) !== null) {
      const block = match[1] || '';
      const keyMatch = /<Key>([\s\S]*?)<\/Key>/.exec(block);
      const sizeMatch = /<Size>(\d+)<\/Size>/.exec(block);
      const modMatch = /<LastModified>([\s\S]*?)<\/LastModified>/.exec(block);
      if (keyMatch && keyMatch[1]) {
        results.push({
          key: decodeXmlEntities(keyMatch[1]),
          size: sizeMatch ? Number(sizeMatch[1]) : 0,
          lastModified: modMatch?.[1] ? decodeXmlEntities(modMatch[1]) : '',
        });
      }
    }

    const truncatedMatch = /<IsTruncated>(true|false)<\/IsTruncated>/i.exec(xml);
    const nextTokenMatch = /<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/.exec(xml);
    if (truncatedMatch?.[1]?.toLowerCase() === 'true' && nextTokenMatch?.[1]) {
      continuationToken = decodeXmlEntities(nextTokenMatch[1]);
    } else {
      break;
    }
  }

  return results;
}

/**
 * Generates an AWS SigV4 Presigned GET URL that expires in `expiresInSec` seconds.
 */
export function createS3PresignedGetUrl(
  objectKey: string,
  expiresInSec = 600,
  downloadFilename?: string,
): string {
  const { endpointUrl, bucket, accessKeyId, secretAccessKey, region, pathStyle } = getS3EnvConfig(true);
  const cleanKey = objectKey.replace(/^\/+/, '');
  const encodedKey = encodeS3Path(cleanKey);
  const host = pathStyle ? endpointUrl.host : `${bucket}.${endpointUrl.host}`;
  const canonicalUri = pathStyle ? `/${encodeURIComponent(bucket)}/${encodedKey}` : `/${encodedKey}`;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const expires = String(Math.max(60, Math.min(3600, Math.round(expiresInSec))));

  const queryParams: Record<string, string> = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${accessKeyId}/${credentialScope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': expires,
    'X-Amz-SignedHeaders': 'host',
  };
  if (downloadFilename) {
    const safeName = downloadFilename.replace(/["\\\r\n]/g, '_');
    queryParams['response-content-disposition'] = `attachment; filename="${safeName}"`;
  }

  const canonicalQuery = buildCanonicalQueryString(queryParams);
  const canonicalHeaders = `host:${host}\n`;
  const canonicalRequest = ['GET', canonicalUri, canonicalQuery, canonicalHeaders, 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, sha256Hex(canonicalRequest)].join('\n');
  const signature = computeSigV4Signature(secretAccessKey, dateStamp, region, stringToSign);

  return `${endpointUrl.protocol}//${host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}
