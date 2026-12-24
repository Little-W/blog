import React, {useRef, useState} from 'react';
import Link from '@docusaurus/Link';
import type {ArticleSummary} from '@site/src/components/StudyNavigation/ArticleIndex';
import {articleUrl} from '@site/src/utils/article-routes.mjs';
import styles from './styles.module.css';

export default function ArticlePreview({article}: {article: ArticleSummary}) {
  const {title, path, excerpt} = article;
  const [expanded, setExpanded] = useState(false);
  const text = useRef<HTMLParagraphElement>(null);
  const id = 'excerpt-' + encodeURIComponent(path);

  function toggle() {
    setExpanded(!expanded);
    requestAnimationFrame(() => {
      text.current?.closest('article')?.scrollIntoView({block: 'nearest', behavior: 'instant'});
    });
  }

  return (
    <>
      {excerpt && (
        <p ref={text} id={id} className={styles.excerpt} data-expanded={expanded}>
          {expanded ? excerpt : excerpt.split('\n\n')[0]}
        </p>
      )}
      <div className={styles.actions}>
        {excerpt && (excerpt.includes('\n\n') || excerpt.length > 80) && (
          <button type="button" aria-expanded={expanded} aria-controls={id} onClick={toggle}
            aria-label={`${expanded ? '收起' : '展开'}《${title}》摘要`}>
            {expanded ? '收起摘要' : '展开摘要'}
            <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="m3 6 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
        <Link to={articleUrl(path)} aria-label={`阅读全文《${title}》`}>
          阅读全文 <span aria-hidden="true">→</span>
        </Link>
      </div>
    </>
  );
}
