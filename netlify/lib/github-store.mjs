import {createHash} from 'node:crypto';

// Private GitHub-backed replacement for the small Netlify Blob stores.
// The token is used only on the server and is never returned to clients.
const ROOT = '/repos/Little-W/blog_data';
const BRANCH = 'main';

function filePath(namespace, key) {
  const value = String(key || '');
  if (!value || value.startsWith('/') || value.split('/').some((part) => !part || part === '.' || part === '..')) {
    throw new Error('Invalid storage key');
  }
  if (namespace === 'site-content') {
    if (value.startsWith('content/docs/') || value.startsWith('content/blog/')) return value.slice('content/'.length);
    if (/^categories\/(?:docs|blog)\/(?:.*\/)?_category_\.json$/.test(value)) return value.slice('categories/'.length);
    if (value.startsWith('assets/docs/') || value.startsWith('assets/blog/')) return value.slice('assets/'.length);
    if (/^music\/[^/]+\.0\.jsonl$/.test(value)) return `static/data/${value.slice(6)}`;
  }
  return `_state/${namespace}/${value}`;
}

function encodedPath(value) {
  return value.split('/').map(encodeURIComponent).join('/');
}

async function api(path, {method = 'GET', body} = {}) {
  const token = process.env.BLOG_STATIC_DATA?.trim();
  if (!token) throw new Error('Netlify 未设置 BLOG_STATIC_DATA。');
  const response = await fetch(`https://api.github.com${path}`, {
    method,
    headers: {
      accept: 'application/vnd.github+json',
      authorization: `Bearer ${token}`,
      'user-agent': 'yusen-blog-data',
      'x-github-api-version': '2022-11-28',
      ...(body ? {'content-type': 'application/json'} : {}),
    },
    ...(body ? {body: JSON.stringify(body)} : {}),
    signal: AbortSignal.timeout(25000),
  });
  let data;
  try {
    data = await response.json();
  } catch (error) {
    if (response.ok) throw new Error(`GitHub data response could not be read: ${error.message}`);
    data = {};
  }
  if (!response.ok) {
    const error = new Error(`GitHub data repository: ${response.status} ${data.message || 'request failed'}`);
    error.status = response.status;
    throw error;
  }
  return data;
}

let checkedRepository;
async function checkRepository() {
  if (!checkedRepository) {
    checkedRepository = api(ROOT).then((repo) => {
      if (!repo.private || repo.full_name?.toLowerCase() !== 'little-w/blog_data') {
        throw new Error('数据仓库必须是私有的 Little-W/blog_data。');
      }
    }).catch((error) => { checkedRepository = null; throw error; });
  }
  await checkedRepository;
}

export function githubStore(namespace = 'site-content') {
  async function entry(key) {
    await checkRepository();
    let file;
    try {
      file = await api(`${ROOT}/contents/${encodedPath(filePath(namespace, key))}?ref=${BRANCH}`);
    } catch (error) {
      if (error.status === 404) return null;
      throw error;
    }
    if (file.type !== 'file' || !file.sha) throw new Error(`GitHub storage path is not a file: ${filePath(namespace, key)}`);
    if (file.encoding !== 'base64') file = {...file, ...await api(`${ROOT}/git/blobs/${file.sha}`)};
    if (file.encoding !== 'base64') throw new Error('GitHub returned unsupported file encoding');
    return {bytes: Buffer.from(file.content.replace(/\s/g, ''), 'base64'), sha: file.sha};
  }
  function decode(bytes, type) {
    if (type === 'arrayBuffer') return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    const text = bytes.toString('utf8');
    return type === 'json' ? JSON.parse(text) : text;
  }
  async function set(key, value, options = {}, attempt = 0) {
    const bytes = value instanceof ArrayBuffer ? Buffer.from(value) : Buffer.from(value);
    const current = await entry(key);
    if ((options.onlyIfNew && current) || (options.onlyIfMatch && current?.sha !== options.onlyIfMatch)) return {modified: false};
    if (current?.bytes.equals(bytes)) return {modified: true, etag: current.sha};
    try {
      const result = await api(`${ROOT}/contents/${encodedPath(filePath(namespace, key))}`, {
        method: 'PUT', body: {message: `Update ${namespace} data`, branch: BRANCH, content: bytes.toString('base64'), ...(current ? {sha: current.sha} : {})},
      });
      return {modified: true, etag: result.content?.sha};
    } catch (error) {
      if ((error.status === 409 || error.status === 422) && (options.onlyIfNew || options.onlyIfMatch)) return {modified: false};
      if ((error.status === 409 || error.status === 422) && attempt < 3) return set(key, value, options, attempt + 1);
      throw error;
    }
  }
  return {
    async musicRevision() {
      await checkRepository();
      const tree = await api(`${ROOT}/git/trees/${BRANCH}?recursive=1`);
      if (tree.truncated) throw new Error('GitHub data repository tree is truncated');
      const entries = tree.tree
        .filter((item) => item.type === 'blob' && /^static\/data\/(?:music_(?:hq|sq|tag)|mv(?:_bilibili|_class|_out)?)\.0\.jsonl$/.test(item.path))
        .map((item) => `${item.path}:${item.sha}`).sort();
      return `github-${createHash('sha256').update(entries.join('\n')).digest('hex')}`;
    },
    async articleRevision() {
      await checkRepository();
      const tree = await api(`${ROOT}/git/trees/${BRANCH}`);
      if (tree.truncated) throw new Error('GitHub data repository tree is truncated');
      return ['docs', 'blog'].map((name) => tree.tree.find((item) => item.path === name && item.type === 'tree')?.sha || '-').join(':');
    },
    async get(key, {type = 'text'} = {}) { const item = await entry(key); return item ? decode(item.bytes, type) : null; },
    async getWithMetadata(key, {type = 'text'} = {}) { const item = await entry(key); return item ? {data: decode(item.bytes, type), etag: item.sha, metadata: {}} : null; },
    async getMetadata(key) { const item = await entry(key); return item ? {etag: item.sha, metadata: {repositoryBlobSha: item.sha}} : null; },
    set,
    setJSON(key, value, options) { return set(key, JSON.stringify(value), options); },
    async delete(key) {
      const item = await entry(key);
      if (item) await api(`${ROOT}/contents/${encodedPath(filePath(namespace, key))}`, {method: 'DELETE', body: {message: `Delete ${namespace} data`, branch: BRANCH, sha: item.sha}});
    },
    async list({prefix = ''} = {}) {
      await checkRepository();
      const tree = await api(`${ROOT}/git/trees/${BRANCH}?recursive=1`);
      if (tree.truncated) throw new Error('GitHub data repository tree is truncated');
      const statePrefix = `_state/${namespace}/`;
      const keys = tree.tree.filter((item) => item.type === 'blob').map((item) => {
        if (namespace === 'site-content' && /^(docs|blog)\/.*\.mdx?$/i.test(item.path)) return `content/${item.path}`;
        if (namespace === 'site-content' && /^(?:docs|blog)\/(?:.*\/)?_category_\.json$/.test(item.path)) return `categories/${item.path}`;
        if (namespace === 'site-content' && /^static\/data\/[^/]+\.0\.jsonl$/.test(item.path)) return `music/${item.path.slice('static/data/'.length)}`;
        return item.path.startsWith(statePrefix) ? item.path.slice(statePrefix.length) : null;
      }).filter((key) => key && key.startsWith(prefix));
      return {blobs: keys.map((key) => ({key}))};
    },
  };
}
