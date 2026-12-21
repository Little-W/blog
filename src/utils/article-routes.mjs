// Runtime articles are identified by their repository path, not by a route
// generated when Docusaurus last built the site.
export function articleUrl(path, suffix = '') {
  const extra = suffix.startsWith('?') ? `&${suffix.slice(1)}` : suffix;
  return `/notes/?path=${encodeURIComponent(path)}${extra}`;
}

export function resolveRequestedPath(articles, requested) {
  const path = String(requested || '').replace(/^\/+|\/+$/g, '');
  if (!path) return '';
  const candidates = [path];
  if (!/\.(?:md|mdx)$/i.test(path)) {
    candidates.push(`${path}.md`, `${path}.mdx`, `${path}/index.md`, `${path}/index.mdx`);
  }
  return candidates.find((candidate) => articles.some((article) => article.path === candidate)) || '';
}
