import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {articleUrl, resolveRequestedPath} from '../src/utils/article-routes.mjs';

test('recommendations use the runtime article route and preserve Unicode and anchors', () => {
  const path = 'docs/notes/形式验证/合订本.md';
  const url = new URL(articleUrl(path, '#chapter-1'), 'https://example.test');
  assert.equal(url.pathname, '/notes/');
  assert.equal(url.searchParams.get('path'), path);
  assert.equal(url.hash, '#chapter-1');
  const withQuery = new URL(articleUrl(path, '?mode=full#part'), 'https://example.test');
  assert.equal(withQuery.searchParams.get('mode'), 'full');
  assert.equal(withQuery.hash, '#part');
});

test('legacy extensionless links resolve to actual repository files', () => {
  const articles = [
    {path: 'docs/notes/digital-design/data-processing/im2col-for-convolution.md'},
    {path: 'docs/notes/Japanese/index.md'},
    {path: 'docs/notes/example.mdx'},
  ];
  assert.equal(resolveRequestedPath(articles, 'docs/notes/digital-design/data-processing/im2col-for-convolution'), articles[0].path);
  assert.equal(resolveRequestedPath(articles, '/docs/notes/Japanese/'), articles[1].path);
  assert.equal(resolveRequestedPath(articles, 'docs/notes/example'), articles[2].path);
  assert.equal(resolveRequestedPath(articles, 'docs/notes/missing'), '');
});

test('legacy paths redirect the browser to the runtime article page', async () => {
  const rules = await readFile(new URL('../static/_redirects', import.meta.url), 'utf8');
  assert.match(rules, /^\/docs\/notes\/\*\s+\/notes\/\?path=docs\/notes\/:splat\s+302!$/m);
  assert.match(rules, /^\/docs\/etc\/\*\s+\/notes\/\?path=docs\/etc\/:splat\s+302!$/m);
});
