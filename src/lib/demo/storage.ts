import "server-only";

// Demo mode keeps uploaded pictures (dish photos, kitchen logos) in server
// memory so they show on the pages, until the server restarts or the demo is
// reset. Private documents (ID, CAC) are still not kept.

/** Buckets whose files the real app serves publicly. */
export const DEMO_PUBLIC_BUCKETS = new Set(["menu-images"]);

type StoredFile = { bytes: Uint8Array; type: string };

const store = globalThis as typeof globalThis & {
  __buferDemoFiles?: Map<string, StoredFile>;
};

function files() {
  store.__buferDemoFiles ??= new Map();
  return store.__buferDemoFiles;
}

const key = (bucket: string, path: string) => `${bucket}/${path}`;

export async function saveDemoFile(
  bucket: string,
  path: string,
  body: unknown,
  contentType?: string,
) {
  if (!DEMO_PUBLIC_BUCKETS.has(bucket)) return;
  let bytes: Uint8Array | null = null;
  let type = contentType ?? "application/octet-stream";
  if (body instanceof Blob) {
    bytes = new Uint8Array(await body.arrayBuffer());
    type = contentType ?? (body.type || type);
  } else if (body instanceof ArrayBuffer) {
    bytes = new Uint8Array(body);
  } else if (ArrayBuffer.isView(body)) {
    bytes = new Uint8Array(body.buffer, body.byteOffset, body.byteLength);
  }
  if (bytes) files().set(key(bucket, path), { bytes, type });
}

export function readDemoFile(bucket: string, path: string) {
  return files().get(key(bucket, path)) ?? null;
}

export function removeDemoFiles(bucket: string, paths: string[]) {
  for (const path of paths) files().delete(key(bucket, path));
}

export function clearDemoFiles() {
  files().clear();
}

/** URL a stored demo file is served from, or "" when there's no such file. */
export function demoFileUrl(bucket: string, path: string) {
  return readDemoFile(bucket, path)
    ? `/api/demo/storage/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`
    : "";
}
