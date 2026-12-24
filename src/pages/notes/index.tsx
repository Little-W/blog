import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import TOC from '@theme/TOC';
import {Icon} from '@iconify/react';
import {useHistory, useLocation} from '@docusaurus/router';
import {useScrollPosition} from '@docusaurus/theme-common/internal';
import {resolveRequestedPath} from '@site/src/utils/article-routes.mjs';

import {STUDY_ROOT, inSection, namedSection, notesUrl, sectionTitles} from '@site/src/utils/article-catalog.mjs';
import {useArticleIndex, type ArticleSummary} from '@site/src/components/StudyNavigation/ArticleIndex';
import navigationStyles from '@site/src/components/StudyNavigation/styles.module.css';

import MarkdownPreview, {splitFrontMatter} from '@site/src/components/admin/MarkdownPreview';
import articleStyles from '@site/src/components/ArticleTypography.module.css';
import styles from './styles.module.css';

const EMPTY_ARTICLES: ArticleSummary[] = [];
const SIDEBAR_WIDTH_KEY = 'notes-sidebar-width';
const MIN_SIDEBAR_WIDTH = 192;
const MAX_SIDEBAR_WIDTH = 384;

type OutlineItem = {id: string; value: string; level: number};

function headingLabel(text: string) {
  return text.replace(/\u200b/g, '').trim().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function clampWidth(width: number) {
  return Math.round(Math.max(MIN_SIDEBAR_WIDTH, Math.min(MAX_SIDEBAR_WIDTH, width)));
}

function SidebarResize({width, onResize}: {width: number; onResize: (width: number, save?: boolean) => void}) {
  const drag = useRef<{x: number; width: number; latest: number} | null>(null);

  function finish() {
    if (!drag.current) return;
    onResize(drag.current.latest, true);
    drag.current = null;
  }

  return (
    <div
      className={styles.sidebarResize}
      role="separator"
      aria-orientation="vertical"
      aria-label="调整文章列表宽度"
      aria-controls="notes-list"
      aria-valuemin={MIN_SIDEBAR_WIDTH}
      aria-valuemax={MAX_SIDEBAR_WIDTH}
      aria-valuenow={width}
      tabIndex={0}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.focus();
        const actual = event.currentTarget.parentElement?.clientWidth ?? width;
        drag.current = {x: event.clientX, width: actual, latest: actual};
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const current = drag.current;
        if (!current) return;
        current.latest = clampWidth(current.width + event.clientX - current.x);
        onResize(current.latest);
      }}
      onPointerUp={finish}
      onPointerCancel={finish}
      onLostPointerCapture={finish}
      onKeyDown={(event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        onResize(clampWidth(width + (event.key === 'ArrowLeft' ? -16 : 16)), true);
      }}
    />
  );
}

type ApiResult<T> = {success: boolean; data: T; message?: string};
type ArticleFile = {path: string; content: string};

async function fetchJson<T>(path: string): Promise<T> {
  const response = await fetch(path, {credentials: 'same-origin', cache: 'no-store', headers: {accept: 'application/json'}});
  const payload = (await response.json()) as ApiResult<T>;
  if (!response.ok || !payload.success) throw new Error(payload.message || `请求失败（${response.status}）`);
  return payload.data;
}

function formatDate(value: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('zh-CN', {year: 'numeric', month: '2-digit', day: '2-digit'});
}

function NotesBackToTop() {
  const [shown, setShown] = useState(false);
  useScrollPosition(({scrollY}) => setShown(scrollY > 360));
  if (!shown) return null;

  const scrollToTop = () => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({top: 0, behavior: reduceMotion ? 'instant' : 'smooth'});
  };

  return (
    <button type="button" className={styles.backToTop} aria-label="返回顶部" title="返回顶部" onClick={scrollToTop}>
      <span aria-hidden="true">↑</span>
    </button>
  );
}

export default function NotesPage() {
  const location = useLocation();
  const history = useHistory();
  const index = useArticleIndex();
  const articles = index.articles || EMPTY_ARTICLES;
  const [file, setFile] = useState<ArticleFile | null>(null);
  const [loadingArticle, setLoadingArticle] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const [listOpen, setListOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(256);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [outline, setOutline] = useState<OutlineItem[]>([]);
  const articleBody = useRef<HTMLDivElement>(null);
  const previousArticle = useRef('');
  const params = new URLSearchParams(location.search);
  const requested = params.get('path') || '';
  const requestedArticle = resolveRequestedPath(articles, requested);
  const folder = requested.replace(/^\/+|\/+$/g, '');
  const requestedFolder = folder && !requestedArticle && articles.some(({path}) => inSection(path, folder)) ? folder : '';
  const section = params.get('section') || requestedFolder;
  const tag = params.get('tag') || '';
  const titles = useMemo(() => sectionTitles(articles, index.categories), [articles, index.categories]);
  const filtered = useMemo(() => articles.filter((article) => inSection(article.path, section) && (!tag || article.tags.includes(tag))), [articles, section, tag]);
  const sectionIndex = section && !tag
    ? filtered.find(({path}) => path === section + '/index.md' || path === section + '/index.mdx')
    : null;
  const selected = filtered.some(({path}) => path === requestedArticle)
    ? requestedArticle
    : (!requested || requestedFolder) ? sectionIndex?.path || filtered[0]?.path || '' : '';
  const body = useMemo(() => file?.path === selected ? splitFrontMatter(file.content).body : null, [file, selected]);
  const loadingList = !index.articles && !index.error;

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SIDEBAR_WIDTH_KEY);
      if (saved && Number.isFinite(Number(saved))) setSidebarWidth(clampWidth(Number(saved)));
    } catch {
      // The list can still be resized when storage is unavailable.
    }
  }, []);

  const resizeSidebar = (width: number, save = false) => {
    setSidebarWidth(width);
    if (!save) return;
    try {
      localStorage.setItem(SIDEBAR_WIDTH_KEY, String(width));
    } catch {
      // The width remains applied for this visit.
    }
  };

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    setLoadingArticle(true);
    setError('');
    fetchJson<ArticleFile>(
      `/api/content/file?path=${encodeURIComponent(selected)}`,
    )
      .then((data) => {
        if (cancelled) return;
        setFile(data);
      })
      .catch((caught) => {
        if (cancelled) return;
        setError(caught instanceof Error ? caught.message : '文章暂时无法读取。');
      })
      .finally(() => {
        if (!cancelled) setLoadingArticle(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selected, articles]);

  useEffect(() => {
    if (previousArticle.current && selected !== previousArticle.current && selected && !location.hash) {
      window.scrollTo({top: 0, behavior: 'instant'});
    }
    previousArticle.current = selected;
  }, [selected, location.hash]);

  useEffect(() => {
    if (body === null || loadingArticle || !location.hash) return;
    try {
      document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
    } catch {
      // Ignore malformed percent escapes in the fragment.
    }
  }, [body, loadingArticle, location.hash, selected]);

  useEffect(() => {
    if (loadingArticle || body === null) {
      setOutline([]);
      return;
    }
    const headings = articleBody.current?.querySelectorAll<HTMLElement>('h2[id], h3[id], h4[id]');
    setOutline(Array.from(headings || [], (heading) => ({
      id: heading.id,
      level: Number(heading.tagName[1]),
      value: headingLabel(heading.textContent || ''),
    })).filter((heading) => heading.value));
  }, [body, loadingArticle, selected]);

  useEffect(() => setOutlineOpen(false), [selected]);
  useEffect(() => setFilter(''), [section, tag]);

  const openArticle = (path: string) => {
    setListOpen(false);
    history.replace(notesUrl({path, section, tag}));
  };

  const sections = useMemo(() => {
    const needle = filter.trim().toLocaleLowerCase();
    const visible = needle
      ? filtered.filter((article) =>
          `${article.title} ${article.path} ${article.tags.join(' ')} ${titles.get(namedSection(article.section, titles)) || ''}`
            .toLocaleLowerCase().includes(needle))
      : filtered;
    const groups = new Map<string, ArticleSummary[]>();
    const positions = new Map(index.categories.map((category) => [category.section, category.position]));
    for (const article of visible) {
      const group = namedSection(article.section, titles);
      const list = groups.get(group) || [];
      list.push(article);
      groups.set(group, list);
    }
    return [...groups.entries()].sort(([left], [right]) => {
      if (left === section) return -1;
      if (right === section) return 1;
      return (positions.get(left) ?? Infinity) - (positions.get(right) ?? Infinity)
        || (titles.get(left) || '').localeCompare(titles.get(right) || '', 'zh-CN');
    });
  }, [filtered, filter, titles, index.categories, section]);

  const current = filtered.find((article) => article.path === selected) || null;
  const updated = current && formatDate(current.updatedAt);

  return (
    <Layout title={current?.title || '文章'} description="站内文章与技术笔记">
      <main className={styles.page}>
        {error || index.error ? (
          <div className={styles.errorBanner}>
            <Icon icon="lucide:circle-alert" />
            {error || index.error}
          </div>
        ) : null}

        <div className={`${styles.layout}${outline.length ? ` ${styles.layoutWithOutline}` : ''}`}
          style={{'--notes-sidebar-width': `${sidebarWidth}px`} as React.CSSProperties}>
          <button
            type="button"
            className={styles.listToggle}
            aria-controls="notes-list"
            aria-expanded={listOpen}
            onClick={() => setListOpen((open) => !open)}>
            <Icon icon="lucide:list" />
            文章目录
            <Icon icon={listOpen ? 'lucide:chevron-up' : 'lucide:chevron-down'} />
          </button>
          <aside id="notes-list" className={`${styles.sidebar}${listOpen ? ` ${styles.sidebarOpen}` : ''}`}>
            <div className={styles.searchRow}>
              <label className={styles.searchBox}>
                <Icon icon="lucide:search" />
                <input
                  type="search"
                  aria-label="搜索文章"
                  value={filter}
                  onChange={(event) => setFilter(event.target.value)}
                  placeholder="搜索文章"
                />
              </label>
              <button type="button" className={styles.refreshButton} onClick={() => void index.refresh()} disabled={index.loading}>
                刷新
              </button>
            </div>
            {(section || tag) && (
              <div className={navigationStyles.chips} aria-label="当前筛选">
                {section && <Link className={navigationStyles.tagChip} to={notesUrl({tag})} aria-label="清除栏目筛选">{titles.get(section) || '当前栏目'} <span aria-hidden="true">×</span></Link>}
                {tag && <Link className={navigationStyles.tagChip} to={notesUrl({section})} aria-label={`清除标签 ${tag}`}>{tag} <span aria-hidden="true">×</span></Link>}
              </div>
            )}
            {loadingList ? (
              <div className={styles.emptyState}><Icon icon="lucide:loader-circle" />正在加载文章…</div>
            ) : sections.length ? (
              <nav className={styles.sectionList} aria-label="文章目录">
                {sections.map(([group, items]) => (
                  <div key={group} className={styles.sectionGroup}>
                    <span className={styles.sectionName}>{titles.get(group) || '未分类'}</span>
                    {items.map((article) => (
                      <button
                        type="button"
                        key={article.path}
                        title={article.title}
                        className={article.path === selected ? styles.articleActive : styles.articleButton}
                        aria-current={article.path === selected ? 'page' : undefined}
                        onClick={() => openArticle(article.path)}>
                        <Icon icon="lucide:file-text" />
                        <span>{article.title}</span>
                      </button>
                    ))}
                  </div>
                ))}
              </nav>
            ) : (
              <div className={styles.emptyState}>暂无文章。</div>
            )}
            <SidebarResize width={sidebarWidth} onResize={resizeSidebar} />
          </aside>

          {outline.length > 0 && (
            <aside className={styles.outline} aria-label="本文目录">
              <h2 className={styles.outlineHeading}>本文目录</h2>
              <button
                type="button"
                className={styles.outlineToggle}
                aria-expanded={outlineOpen}
                aria-controls="notes-outline"
                onClick={() => setOutlineOpen((open) => !open)}>
                本文目录
                <Icon icon={outlineOpen ? 'lucide:chevron-up' : 'lucide:chevron-down'} aria-hidden="true" />
              </button>
              <nav id="notes-outline" aria-label="章节跳转" className={outlineOpen ? styles.outlineOpen : styles.outlineLinks}>
                <TOC key={selected} className={styles.outlineContent} toc={outline} minHeadingLevel={2} maxHeadingLevel={4} />
              </nav>
            </aside>
          )}

          <article className={styles.article}>
            {current ? (
              <>
                <header className={styles.articleHeader}>
                  <h1 className={articleStyles.title}>{current.title}</h1>
                  {updated || current.tags.length > 0 ? (
                    <div className={styles.articleMeta}>
                      {updated ? <span>更新于 {updated}</span> : null}
                      {[...new Set(current.tags)].map((name) => (
                        <Link key={name} className={navigationStyles.tagChip}
                          aria-current={tag === name ? 'location' : undefined}
                          to={notesUrl({section: section || (inSection(current.path, STUDY_ROOT) ? STUDY_ROOT : ''), tag: name})}>
                          {name}
                        </Link>
                      ))}
                    </div>
                  ) : null}
                </header>
                {loadingArticle || (body === null && !error) ? (
                  <div className={styles.emptyState} role="status"><Icon icon="lucide:loader-circle" />正在加载文章…</div>
                ) : body !== null ? (
                  <div ref={articleBody} className={styles.articleBody}>
                    <MarkdownPreview key={selected} source={body} sourcePath={selected} articleTitle={current.title} siteStyles />
                  </div>
                ) : null}
              </>
            ) : loadingList ? (
              <div className={styles.emptyState} role="status"><Icon icon="lucide:loader-circle" />正在加载文章…</div>
            ) : (
              <div className={styles.emptyState}>
                {requested ? '文章暂时无法读取。' : section || tag ? '没有符合筛选条件的文章。' : '请选择一篇文章。'}
              </div>
            )}
          </article>
        </div>
        <NotesBackToTop />
      </main>
    </Layout>
  );
}
