export const STUDY_ROOT = 'docs/notes';
export const STUDY_TAGS_URL = '/docs/tags?scope=notes';

const collator = new Intl.Collator('zh-CN', {numeric: true});

export function homeArticles(articles) {
  const timestamp = (article) => Date.parse(article.updatedAt) || 0;
  return (articles || [])
    .filter(({path}) => !/^docs\/gallery(?:\/|$)/i.test(path) && !/(?:^|\/)(?:index|readme)\.mdx?$/i.test(path))
    .sort((a, b) => timestamp(b) - timestamp(a));
}

export function inSection(path, section) {
  return !section || path.startsWith(section + '/');
}

export function isStudyLanding(path) {
  return /^\/?docs\/notes(?:\/index(?:\.mdx?)?)?\/?$/i.test(path);
}

export function notesUrl({path, section, tag} = {}) {
  const query = new URLSearchParams();
  if (path) query.set('path', path);
  if (section) query.set('section', section);
  if (tag) query.set('tag', tag);
  return query.size ? '/notes/?' + query.toString() : '/notes/';
}

export function sectionTitles(articles, categories) {
  return new Map([
    ...articles.filter(({path}) => /\/index\.mdx?$/i.test(path))
      .map(({path, title}) => [path.slice(0, path.lastIndexOf('/')), title]),
    ...categories.map(({section, label}) => [section, label]),
  ]);
}

export function namedSection(section, titles) {
  let current = section;
  while (current && !titles.has(current)) {
    current = current.slice(0, Math.max(0, current.lastIndexOf('/')));
  }
  return current;
}

export function studyCategories(articles, metadata) {
  const titles = sectionTitles(articles, metadata);
  const positions = new Map(metadata.map(({section, position}) => [section, position]));
  const categories = new Map();
  for (const article of articles) {
    if (!inSection(article.path, STUDY_ROOT)) continue;
    const parts = article.path.slice(STUDY_ROOT.length + 1).split('/');
    if (parts.length < 2) continue;
    const section = STUDY_ROOT + '/' + parts[0];
    if (!titles.has(section)) continue;
    const category = categories.get(section) || {section, label: titles.get(section), count: 0};
    if (parts.length === 2 && /^index\.mdx?$/i.test(parts[1])) {
      category.path = article.path;
    } else if (!/\/index\.mdx?$/i.test(article.path)) {
      category.count += 1;
    }
    categories.set(section, category);
  }
  return [...categories.values()].sort((a, b) => (positions.get(a.section) ?? Infinity) - (positions.get(b.section) ?? Infinity)
    || collator.compare(a.label, b.label));
}

export function articleTags(articles) {
  const counts = new Map();
  for (const article of articles) {
    for (const tag of new Set(article.tags)) {
      if (tag) counts.set(tag, (counts.get(tag) || 0) + 1);
    }
  }
  return [...counts].map(([tag, count]) => ({tag, count}))
    .sort((a, b) => b.count - a.count || collator.compare(a.tag, b.tag));
}

export function homeSections(articles, titles) {
  const sections = new Map();
  for (const article of articles) {
    const section = namedSection(article.section, titles);
    if (!section) continue;
    const entry = sections.get(section) || {section, label: titles.get(section), count: 0};
    entry.count++;
    sections.set(section, entry);
  }
  return [...sections.values()].sort((a, b) => b.count - a.count || collator.compare(a.label, b.label));
}

export function recommendedArticles(articles, limit = 6) {
  const available = homeArticles(articles).filter(({path}) => path.startsWith('docs/'));
  const pinned = available.filter(({tags}) => tags.some((tag) => /^(?:首页|推荐|精选)$/u.test(tag)));
  const sections = new Set(pinned.map(({section}) => section));
  const result = new Set(pinned);
  for (const article of available) {
    if (!sections.has(article.section)) {
      sections.add(article.section);
      result.add(article);
    }
  }
  return [...new Set([...result, ...available])].slice(0, limit);
}
