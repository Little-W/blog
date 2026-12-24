import React, {useEffect, useMemo} from 'react';
import Link from '@docusaurus/Link';
import {Icon} from '@iconify/react';
import {articleUrl} from '@site/src/utils/article-routes.mjs';

import ArticlePreview from '@site/src/components/ArticlePreview';
import {useArticleIndex} from '@site/src/components/StudyNavigation/ArticleIndex';
import {homeArticles, namedSection, sectionTitles} from '@site/src/utils/article-catalog.mjs';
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

  const cards = useMemo(() => {
    const available = homeArticles(articles).filter(({path}) => path.startsWith('docs/'));
    const curated = available.filter((article) => article.tags.some((tag) => /^(?:首页|推荐|精选)$/u.test(tag)));
    return [...curated, ...available.filter((article) => !curated.includes(article))].slice(0, 6);
  }, [articles]);

  if (!loading && !cards.length) return null;

  return (
    <section className={styles.section} aria-labelledby="home-article-recommendations">
      <header className={styles.heading}>
        <div>
          <h2 id="home-article-recommendations">推荐阅读</h2>
        </div>
        <Link to="/notes/" className={styles.moreLink}>浏览文章库 <Icon icon="lucide:arrow-up-right" /></Link>
      </header>

      {loading ? (
        <div className={styles.loading} role="status"><Icon icon="lucide:loader-circle" />正在加载文章推荐…</div>
      ) : (
        <div className={styles.grid}>
          {cards.map((article) => (
            <article className={styles.card} key={article.path}>
              <div className={styles.cardTop}>
                <span className={styles.sectionName}>{labels.get(namedSection(article.section, labels))}</span>
              </div>
              <Link to={articleUrl(article.path)} className={styles.title}>{article.title}</Link>
              {article.excerpt && <p className={styles.excerpt}>{article.excerpt}</p>}
              <div className={styles.cardFooter}>
                <div className={styles.tags}>
                  {article.tags.slice(0, 2).map((tag) => <span key={tag}>{tag}</span>)}
                </div>
                <ArticlePreview article={article} />
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
