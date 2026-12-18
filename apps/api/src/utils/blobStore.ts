import { del, get, put } from '@vercel/blob';
import type { Config } from '../config';

/**
 * Where profile photos live when they are not in MongoDB. A port, so tests can swap in memory
 * and the provider can change without touching the photo rules.
 */
export interface BlobStore {
  /** Stores the bytes privately and returns the address to keep in the database. */
  put(folder: string, bytes: Buffer, contentType: string): Promise<string>;
  read(url: string): Promise<Buffer | null>;
  remove(url: string): Promise<void>;
}

/**
 * Vercel Blob in PRIVATE mode: the files can only be read with our server's token, so the stored
 * address is useless to anyone else and every view still goes through the family access check.
 */
export function createVercelBlobStore(config: Config): BlobStore | null {
  const token = config.BLOB_READ_WRITE_TOKEN;
  if (!token) return null;
  return {
    async put(folder, bytes, contentType) {
      const result = await put(`${folder}/photo`, bytes, {
        access: 'private',
        addRandomSuffix: true,
        contentType,
        token,
      });
      return result.url;
    },
    async read(url) {
      const found = await get(url, { access: 'private', token, useCache: false });
      if (!found || found.statusCode !== 200) return null;
      return Buffer.from(await new Response(found.stream).arrayBuffer());
    },
    async remove(url) {
      await del(url, { token });
    },
  };
}
