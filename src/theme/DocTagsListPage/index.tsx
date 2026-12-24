import React, {useMemo, useState} from 'react';
import Link from '@docusaurus/Link';
import {useLocation} from '@docusaurus/router';
import Layout from '@theme/Layout';
import SearchMetadata from '@theme/SearchMetadata';

import ArticleBreadcrumbs from '@site/src/components/StudyNavigation/ArticleBreadcrumbs';
import {useArticleIndex} from '@site/src/components/StudyNavigation/ArticleIndex';
import styles from '@site/src/components/StudyNavigation/styles.module.css';
import {STUDY_ROOT, STUDY_TAGS_URL, articleTags, inSection, notesUrl} from '@site/src/utils/article-catalog.mjs';

export default function DocTagsListPage() {
  const onlyNotes = new URLSearchParams(useLocation().search).get('scope') === 'notes';
  const section = onlyNotes ? STUDY_ROOT : '';
  const {articles, error, refresh} = useArticleIndex();
  const [search, setSearch] = useState('');
  const tags = useMemo(() => articleTags((articles || []).filter(({path}) => inSection(path, section))), [articles, section]);
  const term = search.trim().toLocaleLowerCase();
  const visible = tags.filter(({tag}) => tag.toLocaleLowerCase().includes(term));
  const title = onlyNotes ? '学习笔记标签' : '文章标签';

  return (
    <Layout title={title}>
      <SearchMetadata tag="doc_tags_list" />
      <main className={styles.tagPage}>
        <ArticleBreadcrumbs items={onlyNotes
          ? [{label: '学习笔记', to: notesUrl({section})}, {label: '标签'}]
          : [{label: '标签'}]} />
        <h1>{title}</h1>
        <div className={styles.tagToolbar}>
          <nav className={styles.chips} aria-label="标签范围">
            <Link className={styles.tagChip} to="/docs/tags" aria-current={!onlyNotes ? 'page' : undefined}>全部文章</Link>
            <Link className={styles.tagChip} to={STUDY_TAGS_URL} aria-current={onlyNotes ? 'page' : undefined}>学习笔记</Link>
          </nav>
          <input className={styles.tagSearch} type="search" aria-label="搜索标签" placeholder="搜索标签" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        {!articles ? (
          <div className={styles.tagStatus} role="status">
            {error ? <><p>{error}</p><button type="button" onClick={() => void refresh()}>重试</button></> : '正在加载标签…'}
          </div>
        ) : visible.length ? (
          <ul className={styles.tagGrid}>
            {visible.map(({tag, count}) => (
              <li key={tag}>
                <Link className={styles.tagCard} to={notesUrl({section, tag})}>
                  <span className={styles.tagName}><span aria-hidden="true">#</span>{tag}</span>
                  <span className={styles.count}>{count} 篇</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className={styles.tagStatus}>{term ? '没有匹配的标签。' : '暂无标签。'}</p>}
      </main>
    </Layout>
  );
}
