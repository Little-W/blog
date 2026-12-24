import React, {useEffect, useMemo} from 'react';
import Link from '@docusaurus/Link';
import {Icon} from '@iconify/react';
import {articleUrl} from '@site/src/utils/article-routes.mjs';

import {useArticleIndex} from '@site/src/components/StudyNavigation/ArticleIndex';
import {recommendedArticles, namedSection, sectionTitles} from '@site/src/utils/article-catalog.mjs';
import styles from './styles.module.css';

export default function HomeArticleRecommendations(): JSX.Element {
  const {articles, categories, refresh, error} = useArticleIndex();
  const labels = useMemo(() => sectionTitles(articles || [], categories), [articles, categories]);
  const loading = !articles && !error;

  useEffect(() => {
    const refreshOnFocus = () => void refresh();
    window.addEventListener('focus', refreshOnFocus);
    return () => window.removeEventListener('focus', refreshOnFocus);
  }, [refresh]);

  const cards = useMemo(() => recommendedArticles(articles), [articles]);

  if (!loading && !cards.length) return null;

  return (
    <section className={styles.section} aria-labelledby="home-article-recommendations">
      <header className={styles.heading}>
        <h2 id="home-article-recommendations">推荐阅读</h2>
        <a href="#home-article-list" className={styles.moreLink}>全部文章 <span aria-hidden="true">↓</span></a>
      </header>

      {loading ? (
        <div className={styles.loading} role="status"><Icon icon="lucide:loader-circle" />正在加载文章推荐…</div>
      ) : (
        <div className={styles.grid}>
          {cards.map((article) => (
            <article className={styles.card} key={article.path}>
              <span className={styles.sectionName}>{labels.get(namedSection(article.section, labels))}</span>
              <h3>
                <Link to={articleUrl(article.path)} className={styles.title}>{article.title}</Link>
              </h3>
              {article.excerpt && <p className={styles.excerpt}>{article.excerpt}</p>}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
