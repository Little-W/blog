import React, {useEffect, useMemo, useRef, useState} from 'react';
import Link from '@docusaurus/Link';
import ArticlePreview from '@site/src/components/ArticlePreview';
import {useArticleIndex} from '@site/src/components/StudyNavigation/ArticleIndex';
import {homeArticles, namedSection, notesUrl, sectionTitles, STUDY_ROOT, inSection} from '@site/src/utils/article-catalog.mjs';
import {articleUrl} from '@site/src/utils/article-routes.mjs';
import styles from './styles.module.css';

const PAGE_SIZE = 10;
const dateFormatter = new Intl.DateTimeFormat('zh-CN', {dateStyle: 'medium', timeZone: 'Asia/Shanghai'});

export default function HomeArticleList() {
  const {articles, categories, error, refresh} = useArticleIndex();
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [query, setQuery] = useState('');
  const sentinel = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const labels = useMemo(() => sectionTitles(articles || [], categories), [articles, categories]);
  const catalog = useMemo(() => homeArticles(articles).map((article) => {
    const section = namedSection(article.section, labels);
    return {article, section, category: labels.get(section)};
  }), [articles, labels]);
  const keyword = query.trim().toLocaleLowerCase();
  const items = useMemo(() => keyword ? catalog.filter(({article, category}) =>
    [article.title, category, ...article.tags, article.excerpt].some((text) => text?.toLocaleLowerCase().includes(keyword))
  ) : catalog, [catalog, keyword]);
  const hasMore = limit < items.length;

  function changeQuery(value: string) {
    setQuery(value);
    setLimit(PAGE_SIZE);
  }

  function clearSearch() {
    changeQuery('');
    search.current?.focus();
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
  }, [hasMore, limit, keyword]);

  return (
    <section className={styles.section} aria-labelledby="home-article-list">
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
      </header>
      {!articles ? (
        <div role="status" className={styles.status}>
          {error ? <>{error} <button className={styles.more} type="button" onClick={() => void refresh()}>重试</button></> : '正在加载文章…'}
        </div>
      ) : items.length === 0 ? (
        <div className={styles.status}>
          {keyword ? (
            <>
              没有匹配的文章。 <button className={styles.more} type="button" onClick={clearSearch}>清除搜索</button>
            </>
          ) : '暂无文章。'}
        </div>
      ) : (
        <>
          <ul className={styles.list}>
            {items.slice(0, limit).map(({article, section, category}) => {
              const {path, title, excerpt, tags, updatedAt} = article;
              const date = updatedAt ? new Date(updatedAt) : null;
              return (
                <li className={`site-card site-reveal ${styles.item}`} key={path}>
                  <article>
                    <div className={styles.heading}>
                      <h3><Link className={styles.title} to={articleUrl(path)}>{title}</Link></h3>
                      {date && Number.isFinite(date.getTime()) && (
                        <time dateTime={updatedAt || undefined}>{dateFormatter.format(date)}</time>
                      )}
                    </div>
                    {excerpt && <p className={styles.excerpt}>{excerpt.split('\n\n')[0]}</p>}
                    <div className={styles.bottom}>
                      <div className={styles.meta}>
                        {category && <Link className={styles.category} to={notesUrl({section})}>{category}</Link>}
                        {[...new Set(tags)].slice(0, 3).map((tag) => (
                          <Link className={styles.tag} key={tag}
                            to={notesUrl({tag, section: inSection(path, STUDY_ROOT) ? STUDY_ROOT : ''})}>#{tag}</Link>
                        ))}
                      </div>
                      <div className={styles.actions}>
                        <ArticlePreview article={article} />
                        <Link className={styles.read} to={articleUrl(path)}>阅读全文 <span aria-hidden="true">→</span></Link>
                      </div>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
          <div ref={sentinel} className={styles.footer}>
            {hasMore ? (
              <button className={styles.more} type="button" onClick={() => setLimit((count) => count + PAGE_SIZE)}>加载更多文章</button>
            ) : items.length > PAGE_SIZE && <p role="status" className={styles.status}>已显示全部 {items.length} 篇文章</p>}
          </div>
        </>
      )}
    </section>
  );
}
