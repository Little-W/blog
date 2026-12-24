import React, {useRef, useState} from 'react';
import Link from '@docusaurus/Link';
import {articleUrl} from '@site/src/utils/article-routes.mjs';
import type {ArticleSummary} from '@site/src/components/StudyNavigation/ArticleIndex';
import styles from './styles.module.css';

function showPreview(dialog: HTMLDialogElement | null) {
  dialog?.showModal();
}

function closePreview(event: React.MouseEvent<HTMLElement>) {
  event.currentTarget.closest('dialog')?.close();
}

export default function ArticlePreview({article}: {article: ArticleSummary}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const {title, path, excerpt, tags} = article;
  if (!excerpt) return null;

  return (
    <>
      <button ref={trigger} type="button" className={styles.trigger} aria-haspopup="dialog"
        aria-label={`预览《${title}》`} onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        预览
      </button>
      {open && (
        <dialog ref={showPreview} className={styles.dialog} aria-label={title}
          onClick={(event) => {
            if (event.target === event.currentTarget) event.currentTarget.close();
          }}
          onClose={() => {
            setOpen(false);
            trigger.current?.focus({preventScroll: true});
          }}>
          <div className={styles.panel}>
            <header className={styles.header}>
              <h2>{title}</h2>
              <button type="button" className={styles.close} aria-label="关闭预览" onClick={closePreview}>
                <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="m6 6 12 12m0-12L6 18" />
                </svg>
              </button>
            </header>
            <div className={styles.body} tabIndex={0}>
              {excerpt.split('\n\n').map((paragraph, index) => <p key={index}>{paragraph}</p>)}
              {tags.length > 0 && <div className={styles.tags}>{[...new Set(tags)].map((tag) => <span key={tag}>#{tag}</span>)}</div>}
            </div>
            <div className={styles.footer}>
              <Link className={styles.read} to={articleUrl(path)} onClick={closePreview}>
                阅读全文 <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
