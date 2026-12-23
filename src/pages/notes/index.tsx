import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import Layout from '@theme/Layout';
import {Icon} from '@iconify/react';
import {useHistory, useLocation} from '@docusaurus/router';
import {useScrollPosition} from '@docusaurus/theme-common/internal';
import {articleUrl, resolveRequestedPath} from '@site/src/utils/article-routes.mjs';

import MarkdownPreview, {splitFrontMatter} from '@site/src/components/admin/MarkdownPreview';
import articleStyles from '@site/src/components/ArticleTypography.module.css';
import styles from './styles.module.css';

type ArticleSummary = {
  path: string;
  title: string;
  tags: string[];
  section: string;
  updatedAt: string | null;
};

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
  const [articles, setArticles] = useState<ArticleSummary[]>([]);
  const [file, setFile] = useState<ArticleFile | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingArticle, setLoadingArticle] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const [listOpen, setListOpen] = useState(false);
  const previousArticle = useRef('');
  const requested = new URLSearchParams(location.search).get('path') || '';
  const selected = resolveRequestedPath(articles, requested) || (!requested ? articles[0]?.path : '') || '';
  const body = useMemo(() => file?.path === selected ? splitFrontMatter(file.content).body : null, [file, selected]);

  const loadList = useCallback(async () => {
    setLoadingList(true);
    setError('');
    try {
      const data = await fetchJson<{articles: ArticleSummary[]}>('/api/content/list');
      setArticles(data.articles);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '文章列表暂时无法读取。');
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void loadList();
  }, [loadList]);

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

  const openArticle = (path: string) => {
    setListOpen(false);
    history.replace(articleUrl(path));
  };

  const sections = useMemo(() => {
    const needle = filter.trim().toLocaleLowerCase();
    const visible = needle
      ? articles.filter((article) =>
          `${article.title} ${article.path} ${article.tags.join(' ')}`.toLocaleLowerCase().includes(needle))
      : articles;
    const map = new Map<string, ArticleSummary[]>();
    for (const article of visible) {
      const list = map.get(article.section) || [];
      list.push(article);
      map.set(article.section, list);
    }
    return [...map.entries()].sort((left, right) => left[0].localeCompare(right[0], 'zh-CN'));
  }, [articles, filter]);

  const current = articles.find((article) => article.path === selected) || null;
  const updated = current && formatDate(current.updatedAt);

  return (
    <Layout title={current?.title || '文章'} description="站内文章与技术笔记">
      <main className={styles.page}>
        {error ? (
          <div className={styles.errorBanner}>
            <Icon icon="lucide:circle-alert" />
            {error}
          </div>
        ) : null}

        <div className={styles.layout}>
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
              <button type="button" className={styles.refreshButton} onClick={() => void loadList()}>
                刷新
              </button>
            </div>
            {loadingList ? (
              <div className={styles.emptyState}><Icon icon="lucide:loader-circle" />正在加载文章…</div>
            ) : sections.length ? (
              <nav className={styles.sectionList} aria-label="文章目录">
                {sections.map(([section, items]) => (
                  <div key={section} className={styles.sectionGroup}>
                    <span className={styles.sectionName}>{section || '根目录'}</span>
                    {items.map((article) => (
                      <button
                        type="button"
                        key={article.path}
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
          </aside>

          <article className={styles.article}>
            {current ? (
              <>
                <header className={styles.articleHeader}>
                  <h1 className={articleStyles.title}>{current.title}</h1>
                  {updated || current.tags.length > 0 ? (
                    <div className={styles.articleMeta}>
                      {updated ? <span>更新于 {updated}</span> : null}
                      {current.tags.map((tag) => <span key={tag} className={styles.tag}>{tag}</span>)}
                    </div>
                  ) : null}
                </header>
                {loadingArticle || (body === null && !error) ? (
                  <div className={styles.emptyState} role="status"><Icon icon="lucide:loader-circle" />正在加载文章…</div>
                ) : body !== null ? (
                  <MarkdownPreview key={selected} source={body} sourcePath={selected} articleTitle={current.title} siteStyles />
                ) : null}
              </>
            ) : loadingList ? (
              <div className={styles.emptyState} role="status"><Icon icon="lucide:loader-circle" />正在加载文章…</div>
            ) : (
              <div className={styles.emptyState}>
                {requested ? '文章暂时无法读取。' : '请选择一篇文章。'}
              </div>
            )}
          </article>
        </div>
        <NotesBackToTop />
      </main>
    </Layout>
  );
}
