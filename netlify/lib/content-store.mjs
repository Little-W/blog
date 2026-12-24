import {mkdir, readFile, readdir, rm, stat, writeFile} from 'node:fs/promises';
import path from 'node:path';

import {githubStore} from './github-store.mjs';

// 站点内容在生产环境存放于私有 GitHub 数据仓库。
// 本地开发使用文件目录，便于离线模拟读写。
export const CONTENT_STORE_NAME = 'site-content';
export const ARTICLE_PREFIX = 'content/';
export const CATEGORY_PREFIX = 'categories/';
export const ASSET_PREFIX = 'assets/';
export const MUSIC_PREFIX = 'music/';
export const ARTICLE_INDEX_KEY = `${ARTICLE_PREFIX}_index.json`;
export const MUSIC_REVISION_KEY = `${MUSIC_PREFIX}_revision.json`;

const LOCAL_DIR_FALLBACK = '.local-blobs';

function localDir() {
  return process.env.LOCAL_CONTENT_DIR || path.join(process.cwd(), LOCAL_DIR_FALLBACK);
}

function sanitizeKey(key) {
  const parts = String(key || '')
    .replace(/\\/g, '/')
    .split('/')
    .filter((part) => part && part !== '.');
  if (!parts.length || parts.some((part) => part === '..')) throw new Error(`非法的存储键：${key}`);
  return parts.join('/');
}

class LocalFsStore {
  constructor(dir) {
    this.dir = dir;
  }

  file(key) {
    return path.join(this.dir, sanitizeKey(key));
  }

  async get(key, {type = 'text'} = {}) {
    try {
      const value = await readFile(this.file(key));
      if (type === 'arrayBuffer') return value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength);
      if (type === 'json') return JSON.parse(value.toString('utf8'));
      return value.toString('utf8');
    } catch {
      return null;
    }
  }

  async set(key, value) {
    const file = this.file(key);
    await mkdir(path.dirname(file), {recursive: true});
    await writeFile(file, value instanceof ArrayBuffer ? Buffer.from(value) : value);
    return this.getMetadata(key);
  }

  async delete(key) {
    await rm(this.file(key), {force: true});
  }

  async getMetadata(key) {
    try {
      const info = await stat(this.file(key));
      return {etag: `${info.size}-${Math.floor(info.mtimeMs)}`, metadata: {}};
    } catch {
      return null;
    }
  }

  async list(prefix = '') {
    const keys = [];
    const walk = async (dir, relative) => {
      let entries;
      try {
        entries = await readdir(dir, {withFileTypes: true});
      } catch {
        return;
      }
      for (const entry of entries) {
        const next = relative ? `${relative}/${entry.name}` : entry.name;
        if (entry.isDirectory()) await walk(path.join(dir, entry.name), next);
        else if (next.startsWith(prefix)) keys.push(next);
      }
    };
    await walk(this.dir, '');
    return keys;
  }
}

let resolved = null;

function backend() {
  if (resolved) return resolved;
  resolved = process.env.BLOG_STATIC_DATA || process.env.NETLIFY === 'true' || process.env.CONTEXT === 'production'
    ? {kind: 'github', store: githubStore(CONTENT_STORE_NAME)}
    : {kind: 'local', store: new LocalFsStore(localDir())};
  return resolved;
}

export function contentBackend() {
  return backend().kind;
}

export async function contentArticleRevision() {
  const {kind, store} = backend();
  return kind === 'github' ? store.articleRevision() : null;
}

export async function contentMusicRevision() {
  const {kind, store} = backend();
  return kind === 'github' ? store.musicRevision() : null;
}

function isMissing(error) {
  if (!error) return false;
  if (error.status === 404) return true;
  return /not found|404/i.test(String(error.message || ''));
}

export async function readContent(key, {type = 'text'} = {}) {
  const {kind, store} = backend();
  // GitHubStore already returns null for a missing file. Repository/authentication
  // failures must not be mistaken for an empty store.
  if (kind === 'github') return store.get(key, {type});
  try {
    const raw = await store.get(key, {type});
    if (raw == null) return null;
    return raw;
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
}

export async function writeContent(key, value, {metadata} = {}) {
  const {kind, store} = backend();
  const normalized = value instanceof Uint8Array
    ? value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength)
    : value;
  if (kind === 'github') {
    const result = await store.set(key, normalized, metadata ? {metadata} : undefined);
    return result?.etag || null;
  }
  const result = await store.set(key, normalized);
  return result?.etag || null;
}

export async function deleteContent(key) {
  const {kind, store} = backend();
  if (kind === 'github') {
    await store.delete(key);
    return;
  }
  await store.delete(key);
}

export async function listContent(prefix = '') {
  const {kind, store} = backend();
  if (kind === 'github') {
    const {blobs} = await store.list({prefix});
    return blobs.map((blob) => blob.key);
  }
  return store.list(prefix);
}

export async function contentMetadata(key) {
  const {kind, store} = backend();
  if (kind === 'github') return store.getMetadata(key);
  try {
    return await store.getMetadata(key);
  } catch (error) {
    if (isMissing(error)) return null;
    throw error;
  }
}

export function revisionFromEtags(etags) {
  const values = (etags || []).filter(Boolean).map(String).sort();
  return values.length ? `blob-${values.join('-')}`.slice(0, 160) : null;
}
