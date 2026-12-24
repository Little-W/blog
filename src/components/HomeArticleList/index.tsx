import React, {useEffect, useMemo, useRef, useState} from 'react';
import Link from '@docusaurus/Link';
import {useArticleIndex} from '@site/src/components/StudyNavigation/ArticleIndex';
import {namedSection, notesUrl, sectionTitles, STUDY_ROOT, inSection} from '@site/src/utils/article-catalog.mjs';
import {articleUrl} from '@site/src/utils/article-routes.mjs';
import styles from './styles.module.css';

const PAGE_SIZE = 10;
const dateFormatter = new Intl.DateTimeFormat('zh-CN', {dateStyle: 'medium', timeZone: 'Asia/Shanghai'});

export default function HomeArticleList() {
  const {articles, categories, error, refresh} = useArticleIndex();
  const [limit, setLimit] = useState(PAGE_SIZE);
  const sentinel = useRef<HTMLDivElement>(null);
  const items = useMemo(() => (articles || [])
    .filter(({path}) => !/^docs\/gallery(?:\/|$)/i.test(path) && !/(?:^|\/)(?:index|readme)\.mdx?$/i.test(path))
    .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')), [articles]);
  const labels = useMemo(() => sectionTitles(articles || [], categories), [articles, categories]);
  const hasMore = limit < items.length;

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
  }, [hasMore, limit]);

  return (
    <section className={styles.section} aria-labelledby="home-article-list">
      <h2 id="home-article-list">文章列表</h2>
      {!articles ? (
        <div role="status" className={styles.status}>
          {error ? <>{error} <button className={styles.more} type="button" onClick={() => void refresh()}>重试</button></> : '正在加载文章…'}
        </div>
      ) : items.length === 0 ? <p className={styles.status}>暂无文章。</p> : (
        <>
          <ul className={styles.list}>
            {items.slice(0, limit).map(({path, title, section, tags, updatedAt}) => {
              const category = labels.get(namedSection(section, labels));
              const date = updatedAt ? new Date(updatedAt) : null;
              return (
                <li className={`post__list-item site-card site-reveal ${styles.item}`} key={path}>
                  <Link className="post__list-title" to={articleUrl(path)}>{title}</Link>
                  {(category || tags.length > 0) && (
                    <div className={`post__list-tags ${styles.tags}`}>
                      {category && <span>{category}</span>}
                      {[...new Set(tags)].slice(0, 3).map((tag) => (
                        <Link className={styles.tag} key={tag}
                          to={notesUrl({tag, section: inSection(path, STUDY_ROOT) ? STUDY_ROOT : ''})}>{tag}</Link>
                      ))}
                    </div>
                  )}
                  {date && Number.isFinite(date.getTime()) && (
                    <time className="post__list-date" dateTime={updatedAt || undefined}>{dateFormatter.format(date)}</time>
                  )}
                </li>
              );
            })}
          </ul>
          <div ref={sentinel} className={styles.footer}>
            {hasMore ? (
              <button className={styles.more} type="button" onClick={() => setLimit((count) => count + PAGE_SIZE)}>加载更多文章</button>
            ) : <p role="status" className={styles.status}>已显示全部 {items.length} 篇文章</p>}
          </div>
        </>
      )}
    </section>
  );
}
