import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export type E2RootPrefix = "DEV" | "PRD";

export type E2Config = {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  signedUrlTtlSeconds: number;
  rootPrefix: E2RootPrefix;
  /** Account/plan storage limit in bytes (from E2_STORAGE_QUOTA_GB). */
  quotaBytes: number;
};

export type E2BucketUsage = {
  usedBytes: number;
  objectCount: number;
  rootPrefix: E2RootPrefix;
  bucket: string;
  quotaBytes: number;
  remainingBytes: number;
  /** iDrive e2 free egress policy ≈ 3× stored volume. */
  freeEgressAllowanceBytes: number;
};

function resolveRootPrefix(): E2RootPrefix {
  const raw = (process.env.E2_ROOT_PREFIX ?? "").trim().toUpperCase();
  if (raw === "DEV" || raw === "PRD") {
    return raw;
  }
  return process.env.NODE_ENV === "production" ? "PRD" : "DEV";
}

function resolveQuotaBytes() {
  const raw = (process.env.E2_STORAGE_QUOTA_GB ?? "10").trim();
  const gb = Number.parseFloat(raw);
  if (!Number.isFinite(gb) || gb <= 0) {
    return 10 * 1024 * 1024 * 1024;
  }
  return Math.round(gb * 1024 * 1024 * 1024);
}

export function isE2Configured() {
  return Boolean(
    (process.env.E2_ENDPOINT ?? "").trim() &&
      (process.env.E2_ACCESS_KEY_ID ?? "").trim() &&
      (process.env.E2_SECRET_ACCESS_KEY ?? "").trim() &&
      (process.env.E2_BUCKET ?? "andrew-platform").trim(),
  );
}

function readConfig(): E2Config {
  const endpoint = (process.env.E2_ENDPOINT ?? "").trim();
  const region = (process.env.E2_REGION ?? "ap-southeast-1").trim();
  const bucket = (process.env.E2_BUCKET ?? "andrew-platform").trim();
  const accessKeyId = (process.env.E2_ACCESS_KEY_ID ?? "").trim();
  const secretAccessKey = (process.env.E2_SECRET_ACCESS_KEY ?? "").trim();
  const ttlRaw = (process.env.E2_SIGNED_URL_TTL_SECONDS ?? "3600").trim();
  const signedUrlTtlSeconds = Number.parseInt(ttlRaw, 10);

  if (!endpoint || !accessKeyId || !secretAccessKey || !bucket) {
    throw new Error(
      "iDrive e2 is not configured. Set E2_ENDPOINT, E2_ACCESS_KEY_ID, E2_SECRET_ACCESS_KEY, and E2_BUCKET.",
    );
  }

  return {
    endpoint,
    region,
    bucket,
    accessKeyId,
    secretAccessKey,
    rootPrefix: resolveRootPrefix(),
    quotaBytes: resolveQuotaBytes(),
    signedUrlTtlSeconds:
      Number.isFinite(signedUrlTtlSeconds) && signedUrlTtlSeconds > 0
        ? signedUrlTtlSeconds
        : 3600,
  };
}

let cachedClient: S3Client | null = null;
let cachedBucket: string | null = null;
let cachedTtl: number | null = null;
let cachedRootPrefix: E2RootPrefix | null = null;

function getClient() {
  const config = readConfig();
  if (!cachedClient) {
    cachedClient = new S3Client({
      region: config.region,
      endpoint: config.endpoint,
      forcePathStyle: true,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }
  cachedBucket = config.bucket;
  cachedTtl = config.signedUrlTtlSeconds;
  cachedRootPrefix = config.rootPrefix;
  return {
    client: cachedClient,
    bucket: cachedBucket,
    signedUrlTtlSeconds: cachedTtl,
    rootPrefix: cachedRootPrefix,
  };
}

/** Prefix object keys with bucket root folder: DEV/... or PRD/... */
export function buildObjectKey(relativePath: string) {
  const { rootPrefix } = getClient();
  const cleaned = relativePath.replace(/^\/+/, "").replace(/\\/g, "/");
  return `${rootPrefix}/${cleaned}`;
}

export async function uploadPrivateObject(input: {
  key: string;
  body: Buffer;
  contentType: string;
}) {
  const { client, bucket } = getClient();
  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: input.key,
      Body: input.body,
      ContentType: input.contentType,
      ACL: undefined,
    }),
  );
}

export async function deletePrivateObject(key: string) {
  const { client, bucket } = getClient();
  await client.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
  );
}

export async function getPrivateObjectSignedUrl(key: string) {
  const { client, bucket, signedUrlTtlSeconds } = getClient();
  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
    { expiresIn: signedUrlTtlSeconds },
  );
}

/** Sum object sizes under the current DEV/PRD root prefix. */
export async function getBucketUsageForRootPrefix(): Promise<E2BucketUsage> {
  const { client, bucket, rootPrefix } = getClient();
  const quotaBytes = resolveQuotaBytes();
  let usedBytes = 0;
  let objectCount = 0;
  let continuationToken: string | undefined;

  do {
    const page = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: `${rootPrefix}/`,
        ContinuationToken: continuationToken,
      }),
    );
    for (const item of page.Contents ?? []) {
      usedBytes += item.Size ?? 0;
      objectCount += 1;
    }
    continuationToken = page.IsTruncated
      ? page.NextContinuationToken
      : undefined;
  } while (continuationToken);

  const remainingBytes = Math.max(0, quotaBytes - usedBytes);
  return {
    usedBytes,
    objectCount,
    rootPrefix,
    bucket,
    quotaBytes,
    remainingBytes,
    freeEgressAllowanceBytes: usedBytes * 3,
  };
}

export function formatByteSize(bytes: number) {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"] as const;
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  const digits = value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toFixed(digits)} ${units[unitIndex]}`;
}
