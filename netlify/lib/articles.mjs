import {
  ARTICLE_INDEX_KEY,
  ARTICLE_PREFIX,
  CATEGORY_PREFIX,
  contentArticleRevision,
  contentBackend,
  contentMetadata,
  listContent,
  readContent,
  writeContent,
} from './content-store.mjs';

export function normalizeArticlePath(value) {
  const path = String(value || '').replace(/^@site\//, '').replace(/\\/g, '/');
  if (path.includes('..') || path.startsWith('/') || /[\0\r\n]/.test(path)) return null;
  if (!/^(?:docs|blog)\/.+\.(?:md|mdx)$/i.test(path)) return null;
  return path;
}

export function articleKey(path) {
  return `${ARTICLE_PREFIX}${path}`;
}

export function parseFrontMatter(content) {
  const text = String(content || '').replace(/^\uFEFF/, '');
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!match) return {data: {}, body: text};
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const entry = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(line.trim());
    if (!entry) continue;
    data[entry[1]] = entry[2].replace(/^["']|["']$/g, '').trim();
  }
  return {data, body: text.slice(match[0].length)};
}

export function parseTags(value) {
  const raw = String(value || '').trim();
  if (!raw) return [];
  const inner = raw.startsWith('[') && raw.endsWith(']') ? raw.slice(1, -1) : raw;
  return inner
    .split(/[,，]/)
    .map((item) => item.replace(/^["']|["']$/g, '').trim())
    .filter(Boolean);
}

function firstHeading(body) {
  const match = /^#{1,6}\s+(.+?)\s*$/m.exec(String(body || ''));
  return match ? match[1].trim() : '';
}

function previewText(text) {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\](?:\([^)]*\)|\[[^\]]*\])/g, '$1')
    .replace(/<rp>.*?<\/rp>/gi, '')
    .replace(/<rt>([^<]+)<\/rt>/gi, '（$1）')
    .replace(/<\/?[a-z][^>]*>|`([^`]+)`/gi, (_, code) => code || '')
    .replace(/(\*\*|__|~~)(.+?)\1/g, '$2')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function articleExcerpt(body, data) {
  const description = previewText(data.description || data.summary || '');
  const paragraphs = description ? [description] : [];
  let fence = '';
  let lines = [];
  let total = description.length;
  const source = body.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  for (const line of source.split(/\r?\n/).concat('')) {
    const trimmed = line.trim();
    if (fence) {
      if (trimmed.startsWith(fence)) fence = '';
      continue;
    }
    const marker = /^(`{3,}|~{3,}|\$\$)/.exec(trimmed)?.[0];
    if (marker && !trimmed.slice(marker.length).endsWith(marker)) fence = marker;
    if (!marker && trimmed && !/^(?:#{1,6}\s|:::|\||---+$|(?:import|export)\s|\[[^\]]+\]:\s)/.test(trimmed)) {
      lines.push(trimmed.replace(/^(?:>\s*|[-*+]\s+|\d+\.\s+)/, ''));
      continue;
    }
    const text = previewText(lines.join(' '));
    lines = [];
    if (!text || text === description || text === data.title) continue;
    paragraphs.push(text);
    total += text.length;
    if (total >= 420 || paragraphs.length >= 3) break;
  }
  const excerpt = paragraphs.join('\n\n');
  const prefix = Array.from(excerpt).slice(0, 420).join('');
  if (excerpt === prefix && !/[：:]$/.test(prefix)) return prefix;
  const sentence = prefix.match(/^[\s\S]*[。！？]/)?.[0];
  if (sentence && sentence.length >= Math.min(180, prefix.length / 2)) return sentence;
  return excerpt === prefix ? prefix : prefix.trimEnd() + '…';
}

export function articleSummary(path, content, updatedAt = null) {
  const {data, body} = parseFrontMatter(content);
  const fallback = path.split('/').pop().replace(/\.(md|mdx)$/i, '');
  return {
    path,
    title: data.title || firstHeading(body) || fallback,
    excerpt: articleExcerpt(body, data),
    tags: parseTags(data.tags),
    section: path.split('/').slice(0, -1).join('/'),
    updatedAt: updatedAt || null,
  };
}

export function ensureTitleFrontMatter(content, path) {
  const text = String(content || '').replace(/^\uFEFF/, '');
  const opening = /^---\r?\n/.exec(text);
  let body = text;
  if (opening) {
    const rest = text.slice(opening[0].length);
    const closing = /\r?\n---(?:\r?\n|$)/.exec(rest);
    if (closing) body = rest.slice(closing.index + closing[0].length);
  }
  const heading = /^#{1,6}\s+(.+?)\s*$/m.exec(body)?.[1]?.trim();
  const filename = String(path || '').split('/').pop().replace(/\.(?:md|mdx)$/i, '').replace(/[-_]+/g, ' ').trim();
  const title = JSON.stringify(heading || filename || '无标题');

  if (!opening) return `---\ntitle: ${title}\n---\n\n${text}`;
  const newline = opening[0].endsWith('\r\n') ? '\r\n' : '\n';
  const rest = text.slice(opening[0].length);
  const closing = /\r?\n---(?:\r?\n|$)/.exec(rest);
  if (!closing) return `---${newline}title: ${title}${newline}---${newline}${newline}${text}`;

  const header = rest.slice(0, closing.index);
  const existingTitle = /^[ \t]*title[ \t]*:[ \t]*(.*)$/im.exec(header);
  if (existingTitle) {
    const rawValue = existingTitle[1].trim();
    const value = rawValue.replace(/^(['"])(.*)\1$/, '$2').trim();
    if (value) return text;
    const nextHeader = header.replace(/^([ \t]*title[ \t]*:[ \t]*).*$/im, `$1${title}`);
    return `${opening[0]}${nextHeader}${rest.slice(closing.index)}`;
  }
  return `${opening[0]}title: ${title}${newline}${header}${rest.slice(closing.index)}`;
}

export async function readArticleIndex() {
  const stored = await readContent(ARTICLE_INDEX_KEY, {type: 'json'}).catch(() => null);
  if (stored && Array.isArray(stored.articles) && Array.isArray(stored.categories)
      && stored.articles.every((article) => typeof article.excerpt === 'string')) {
    const currentRevision = await contentArticleRevision();
    if (!currentRevision || currentRevision === stored.sourceRevision) return stored;
  }
  return null;
}

export async function writeArticleIndex(articles) {
  const sourceRevision = await contentArticleRevision();
  const keys = (await listContent(CATEGORY_PREFIX)).filter((key) => key.endsWith('/_category_.json'));
  const categories = (await Promise.all(keys.map(async (key) => {
    const config = await readContent(key, {type: 'json'}).catch((error) => {
      if (error instanceof SyntaxError) return null;
      throw error;
    });
    const label = typeof config?.label === 'string' ? config.label.trim() : '';
    if (!label) return null;
    return {
      section: key.slice(CATEGORY_PREFIX.length, -'/_category_.json'.length),
      label,
      position: Number.isFinite(config.position) ? config.position : null,
    };
  }))).filter(Boolean);
  const payload = {articles, categories, updatedAt: new Date().toISOString(), ...(sourceRevision ? {sourceRevision} : {})};
  await writeContent(ARTICLE_INDEX_KEY, JSON.stringify(payload, null, 2), {
    metadata: {updatedAt: payload.updatedAt},
  });
  return payload;
}

export async function buildArticleIndex() {
  const keys = (await listContent(ARTICLE_PREFIX))
    .filter((key) => normalizeArticlePath(key.slice(ARTICLE_PREFIX.length)));
  const results = new Array(keys.length);
  let next = 0;
  await Promise.all(Array.from({length: Math.min(4, keys.length)}, async () => {
    while (next < keys.length) {
      const index = next++;
      const key = keys[index];
      const [content, meta] = await Promise.all([
        readContent(key),
        contentBackend() === 'github' ? null : contentMetadata(key),
      ]);
      if (typeof content === 'string') {
        results[index] = articleSummary(key.slice(ARTICLE_PREFIX.length), content, meta?.metadata?.updatedAt || null);
      }
    }
  }));
  const articles = results.filter(Boolean);
  articles.sort((left, right) => left.path.localeCompare(right.path, 'zh-CN'));
  return writeArticleIndex(articles);
}

export async function ensureArticleIndex() {
  return (await readArticleIndex()) || (await buildArticleIndex());
}

export function sortArticles(articles) {
  return articles.slice().sort((left, right) => left.path.localeCompare(right.path, 'zh-CN'));
}

export async function upsertArticleEntry(summary) {
  const index = await ensureArticleIndex();
  const articles = index.articles.filter((article) => article.path !== summary.path);
  articles.push(summary);
  return writeArticleIndex(sortArticles(articles));
}

export async function removeArticleEntry(path) {
  const index = await ensureArticleIndex();
  return writeArticleIndex(index.articles.filter((article) => article.path !== path));
}
