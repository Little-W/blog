import React, {useRef, useState} from 'react';

import ArticleImagePreview from './ArticleImagePreview';
import styles from './ArticleTypography.module.css';

type Props = {
  src: string;
  alt: string;
  caption?: string;
  line?: number;
};

export default function ArticleFigure({src, alt, caption, line}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLAnchorElement>(null);
  const [open, setOpen] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  function viewImage(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !dialog.current?.showModal) return;
    event.preventDefault();
    dialog.current.showModal();
    setOpen(true);
  }

  return (
    <figure className={styles.figure} data-line={line}>
      {unavailable ? (
        <span className={styles.imageUnavailable}>{alt ? `${alt}（图片暂时无法加载）` : '图片暂时无法加载'}</span>
      ) : (
        <a
          ref={trigger}
          className={styles.imageLink}
          href={src}
          target="_blank"
          rel="noreferrer"
          aria-label={alt ? `查看图片 ${alt}` : '查看图片'}
          aria-haspopup="dialog"
          onClick={viewImage}>
          <img src={src} alt={alt} loading="lazy" decoding="async" onError={() => setUnavailable(true)} />
        </a>
      )}
      <dialog
        ref={dialog}
        className={styles.imageDialog}
        aria-label={alt || '查看图片'}
        onClose={() => {
          setOpen(false);
          trigger.current?.focus({preventScroll: true});
        }}>
        {open && <ArticleImagePreview src={src} alt={alt} onClose={() => dialog.current?.close()} />}
      </dialog>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
