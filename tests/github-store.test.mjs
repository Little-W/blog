import assert from 'node:assert/strict';
import test from 'node:test';
import {githubStore} from '../netlify/lib/github-store.mjs';

test('GitHub store reads, writes and detects concurrent modifications', async () => {
  const previousToken = process.env.BLOG_STATIC_DATA;
  const previousFetch = globalThis.fetch;
  process.env.BLOG_STATIC_DATA = 'test-token';
  let file = null;
  let version = 0;
  const json = (data, status = 200) => new Response(JSON.stringify(data), {status});
  globalThis.fetch = async (input, options = {}) => {
    const url = new URL(input);
    assert.equal(options.headers.authorization, 'Bearer test-token');
    if (url.pathname === '/repos/Little-W/blog_data') return json({private: true, full_name: 'Little-W/blog_data'});
    assert.equal(url.pathname, '/repos/Little-W/blog_data/contents/_state/waifu-agent-memory/owner/1/memory.json');
    if (!options.method || options.method === 'GET') {
      return file ? json({type: 'file', encoding: 'base64', sha: file.sha, content: file.content}) : json({message: 'Not Found'}, 404);
    }
    if (options.method === 'PUT') {
      const body = JSON.parse(options.body);
      if ((file && body.sha !== file.sha) || (!file && body.sha)) return json({message: 'Conflict'}, 409);
      file = {sha: `sha-${++version}`, content: body.content};
      return json({content: {sha: file.sha}});
    }
    if (options.method === 'DELETE') { file = null; return json({}); }
    throw new Error('Unexpected request');
  };
  try {
    const store = githubStore('waifu-agent-memory');
    const key = 'owner/1/memory.json';
    assert.equal(await store.get(key), null);
    const first = await store.setJSON(key, {message: 'hello'}, {onlyIfNew: true});
    assert.equal(first.modified, true);
    assert.deepEqual(await store.get(key, {type: 'json'}), {message: 'hello'});
    assert.equal((await store.setJSON(key, {}, {onlyIfNew: true})).modified, false);
    assert.equal((await store.setJSON(key, {}, {onlyIfMatch: 'stale'})).modified, false);
    assert.equal((await store.setJSON(key, {message: 'updated'}, {onlyIfMatch: first.etag})).modified, true);
    await store.delete(key);
    assert.equal(await store.get(key), null);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousToken === undefined) delete process.env.BLOG_STATIC_DATA; else process.env.BLOG_STATIC_DATA = previousToken;
  }
});
