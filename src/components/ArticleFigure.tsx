import React, {useRef, useState} from 'react';

import styles from './ArticleTypography.module.css';

type Props = {
  src: string;
  alt: string;
  caption?: string;
  line?: number;
};

export default function ArticleFigure({src, alt, caption, line}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [enlarged, setEnlarged] = useState(false);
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
          className={styles.imageLink}
          href={src}
          target="_blank"
          rel="noreferrer"
          aria-label={alt ? `查看图片 ${alt}` : '查看图片'}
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
          setEnlarged(false);
        }}>
        <header className={styles.imageActions}>
          <button type="button" onClick={() => setEnlarged((value) => !value)}>
            {enlarged ? '适合屏幕' : '放大'}
          </button>
          <a href={src} target="_blank" rel="noreferrer">查看原图</a>
          <button type="button" onClick={() => dialog.current?.close()}>关闭</button>
        </header>
        {open && (
          <div
            className={`${styles.imageViewport}${enlarged ? ` ${styles.imageEnlarged}` : ''}`}
            onClick={(event) => {
              if (event.target === event.currentTarget) dialog.current?.close();
            }}>
            <img src={src} alt={alt} />
          </div>
        )}
      </dialog>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
