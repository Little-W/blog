import assert from 'node:assert/strict';
import test from 'node:test';
import {articleSummary} from '../netlify/lib/articles.mjs';
import {homeArticles, homeSections, recommendedArticles} from '../src/utils/article-catalog.mjs';

test('previews retain readable prose, inline code and ruby readings', () => {
  const {excerpt} = articleSummary('docs/notes/lesson.mdx', [
    '# 第一课',
    '![插图](./sample.png)',
    '',
    ':::info',
    '阅读 **[示例](./lesson)** 中的 `word`。',
    ':::',
    '',
    '```js',
    'const word = "example";',
    '```',
    '',
    '<ruby>本<rp>(</rp><rt>ほん</rt><rp>)</rp></ruby>。',
  ].join('\n'));
  assert.equal(excerpt, '阅读 示例 中的 word。\n\n本（ほん）。');
});

test('the author description appears once and long previews end at a sentence boundary', () => {
  const description = '文章简介。';
  const paragraph = '内容。'.repeat(100);
  const {excerpt} = articleSummary('blog/post.md',
    `---\ndescription: ${description}\n---\n${description}\n\n${paragraph}\n\n${'文'.repeat(500)}`);
  assert.equal(excerpt, description + '\n\n' + paragraph);
});

test('the home feed includes articles in date order and skips category pages and galleries', () => {
  const articles = [
    {path: 'docs/notes/study.md', updatedAt: null},
    {path: 'docs/notes/index.md'},
    {path: 'docs/gallery/design.md'},
    {path: 'blog/README.mdx'},
    {path: 'blog/latest.md', updatedAt: '2026-01-03'},
    {path: 'docs/etc/first.md', updatedAt: '2026-01-01'},
  ];
  assert.deepEqual(homeArticles(articles), [articles[4], articles[5], articles[0]]);
  assert.deepEqual(homeArticles(null), []);
});

test('category counts use the nearest configured topic and include only available articles', () => {
  const titles = new Map([['docs/set', '设计'], ['docs/set/test', '测试']]);
  const articles = [{section: 'docs/set'}, {section: 'docs/set/test'}, {section: 'docs/set/test/tools'}];
  assert.deepEqual(homeSections(articles, titles), [
    {section: 'docs/set/test', label: '测试', count: 2},
    {section: 'docs/set', label: '设计', count: 1},
  ]);
});

test('recommendations prioritize editorial tags and cover distinct topics before repeating a topic', () => {
  const article = (section, id, tags = []) => ({section, path: section + '/' + id + '.md', tags});
  const first = article('docs/a', 'one');
  const second = article('docs/a', 'two');
  const pinned = article('docs/b', 'pin', ['推荐']);
  const other = article('docs/c', 'other');
  const articles = [first, second, pinned, other, article('docs/d', 'index')];
  assert.deepEqual(recommendedArticles(articles, 3), [pinned, first, other]);
  assert.deepEqual(recommendedArticles(articles), [pinned, first, other, second]);
});
