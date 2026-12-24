import React, {useEffect, useMemo, useRef, useState} from 'react';
import Link from '@docusaurus/Link';
import ArticlePreview from '@site/src/components/ArticlePreview';
import {useArticleIndex} from '@site/src/components/StudyNavigation/ArticleIndex';
import {articleTags, homeArticles, homeSections, namedSection, sectionTitles} from '@site/src/utils/article-catalog.mjs';
import {articleUrl} from '@site/src/utils/article-routes.mjs';
import styles from './styles.module.css';

const PAGE_SIZE = 10;
const dateFormatter = new Intl.DateTimeFormat('zh-CN', {dateStyle: 'medium', timeZone: 'Asia/Shanghai'});

export default function HomeArticleList() {
  const {articles, categories, error, refresh} = useArticleIndex();
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const tag = filter.startsWith('#') ? filter.slice(1) : '';
  const section = tag ? '' : filter;
  const feed = useRef<HTMLElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const labels = useMemo(() => sectionTitles(articles || [], categories), [articles, categories]);
  const catalog = useMemo(() => homeArticles(articles), [articles]);
  const keyword = query.trim().toLocaleLowerCase();
  const matches = useMemo(() => !keyword ? catalog : catalog.filter((article) =>
    [article.title, labels.get(namedSection(article.section, labels)), ...article.tags, article.excerpt]
      .some((text) => text?.toLocaleLowerCase().includes(keyword))
  ), [catalog, labels, keyword]);
  const sections = useMemo(() => [
    {section: '', label: '全部文章', count: matches.length},
    ...homeSections(matches, labels),
  ], [matches, labels]);
  const topics = useMemo(() => articleTags(matches).filter(({count}) => count > 1).slice(0, 8), [matches]);
  const items = matches.filter((article) =>
    (!section || namedSection(article.section, labels) === section) && (!tag || article.tags.includes(tag))
  );
  const hasMore = limit < items.length;
  const active = tag ? '#' + tag : labels.get(section);

  function changeQuery(value: string) {
    setQuery(value);
    setLimit(PAGE_SIZE);
  }

  function filterBy(value = '') {
    setFilter(value);
    setLimit(PAGE_SIZE);
    feed.current?.scrollIntoView({block: 'start', behavior: 'instant'});
  }

  useEffect(() => {
    const target = sentinel.current;
    if (!target || !hasMore || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      setLimit((count) => count + PAGE_SIZE);
    }, {rootMargin: '220px 0px'});
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, limit, keyword, filter]);

  return (
    <section ref={feed} className={styles.section} aria-labelledby="home-article-list">
      <div className={styles.feed}>
        <header className={styles.header}>
          <h2 id="home-article-list">文章列表</h2>
          {articles && <span className={styles.count} role="status">{items.length} 篇</span>}
          <label className={styles.search}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="7" />
              <path d="m16 16 5 5" strokeLinecap="round" />
            </svg>
            <input type="search" ref={search} value={query} onChange={(event) => changeQuery(event.target.value)}
              placeholder="搜索文章、分类或标签" aria-label="搜索文章、分类或标签" />
          </label>
          <select className={styles.select} aria-label="按分类或标签筛选" value={filter}
            onChange={(event) => filterBy(event.target.value)}>
            <option value="">全部文章</option>
            {active && !items.length && <option value={filter}>{active}（0）</option>}
            <optgroup label="文章分类">
              {sections.slice(1).map((entry) => (
                <option key={entry.section} value={entry.section}>{entry.label}（{entry.count}）</option>
              ))}
            </optgroup>
            {(topics.length > 0 || tag) && (
              <optgroup label="常用标签">
                {tag && items.length > 0 && !topics.some((topic) => topic.tag === tag) && (
                  <option value={filter}>{active}（{items.length}）</option>
                )}
                {topics.map(({tag: name, count}) => (
                  <option key={name} value={'#' + name}>#{name}（{count}）</option>
                ))}
              </optgroup>
            )}
          </select>
          {active && (
            <div className={styles.selection}>
              <button className="site-chip" type="button" onClick={() => filterBy()} aria-label={`清除筛选：${active}`}>
                {active} <span aria-hidden="true">×</span>
              </button>
            </div>
          )}
        </header>

        {!articles ? (
          <div role="status" className={styles.status}>
            {error ? <>{error} <button type="button" onClick={() => void refresh()}>重试</button></> : '正在加载文章…'}
          </div>
        ) : items.length === 0 ? (
          <div className={styles.status}>
            {keyword || active ? (
              <>
                没有匹配的文章。 <button type="button" onClick={() => {
                  changeQuery('');
                  filterBy();
                  search.current?.focus();
                }}>清除筛选</button>
              </>
            ) : '暂无文章。'}
          </div>
        ) : (
          <>
            <ul className={styles.list}>
              {items.slice(0, limit).map((article) => {
                const {path, title, tags, updatedAt} = article;
                const group = namedSection(article.section, labels);
                const category = labels.get(group);
                const date = updatedAt ? new Date(updatedAt) : null;
                const keywords = [...new Set<string>(tags)].filter((name) => !category?.includes(name)).slice(0, 3);
                return (
                  <li className="site-reveal" key={path}>
                    <article>
                      <div className={styles.meta}>
                        {category && <button type="button" className={styles.category} onClick={() => filterBy(group === section ? '' : group)}>{category}</button>}
                        {keywords.map((name) => (
                          <button type="button" key={name} onClick={() => filterBy(name === tag ? '' : '#' + name)}>#{name}</button>
                        ))}
                        {date && Number.isFinite(date.getTime()) && (
                          <time dateTime={updatedAt || undefined}>{dateFormatter.format(date)}</time>
                        )}
                      </div>
                      <h3><Link className={styles.title} to={articleUrl(path)}>{title}</Link></h3>
                      <ArticlePreview article={article} />
                    </article>
                  </li>
                );
              })}
            </ul>
            <div ref={sentinel} className={styles.footer}>
              {hasMore ? (
                <button className="site-control" type="button" onClick={() => setLimit((count) => count + PAGE_SIZE)}>加载更多文章</button>
              ) : items.length > PAGE_SIZE && <p role="status">已显示全部 {items.length} 篇文章</p>}
            </div>
          </>
        )}
      </div>
      {articles && (
        <aside className={styles.sidebar} aria-label="筛选文章">
          <h3>文章分类</h3>
          {sections.map((entry) => (
            <button type="button" key={entry.section} className="site-nav-row"
              aria-pressed={!tag && section === entry.section} onClick={() => filterBy(entry.section)}>
              {entry.label}<span>{entry.count}</span>
            </button>
          ))}
          {topics.length > 0 && (
            <>
              <h3>常用标签</h3>
              <div className={styles.tags}>
                {topics.map(({tag: name}) => (
                  <button key={name} type="button" className="site-control"
                    aria-pressed={tag === name} onClick={() => filterBy(name === tag ? '' : '#' + name)}>#{name}</button>
                ))}
              </div>
            </>
          )}
        </aside>
      )}
    </section>
  );
}
