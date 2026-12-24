import React, {useMemo, useRef, useState, useEffect} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import {useLocation} from '@docusaurus/router';

import {STUDY_ROOT, STUDY_TAGS_URL, articleTags, inSection, notesUrl, studyCategories} from '@site/src/utils/article-catalog.mjs';
import {useArticleIndex} from './ArticleIndex';
import styles from './styles.module.css';

type Props = {label?: string; mobile?: boolean; onClick?: () => void};

export default function StudyNotesNavbarItem({label = '学习笔记', mobile = false, onClick}: Props) {
  const location = useLocation();
  const root = useRef<HTMLElement | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const open = pinned || hovered;
  const panelId = mobile ? 'study-menu-mobile' : 'study-menu-desktop';
  const index = useArticleIndex(open);
  const categories = useMemo(() => studyCategories(index.articles || [], index.categories), [index.articles, index.categories]);
  const tags = useMemo(() => articleTags((index.articles || []).filter(({path}) => inSection(path, STUDY_ROOT))), [index.articles]);
  const query = new URLSearchParams(location.search);
  const onNotesPage = /^\/notes\/?$/.test(location.pathname);
  const currentSection = onNotesPage ? query.get('section') : null;
  const currentPath = onNotesPage ? query.get('path') : null;
  const currentTag = onNotesPage ? query.get('tag') : null;
  const activeStudy = [currentSection, currentPath].some((path) => path && (path === STUDY_ROOT || inSection(path, STUDY_ROOT))) ||
    (/^\/docs\/tags\/?$/.test(location.pathname) && query.get('scope') === 'notes');
  const categoryClass = clsx(styles.categoryLink, mobile ? 'menu__link' : 'dropdown__link');

  const close = () => {
    setPinned(false);
    setHovered(false);
  };

  useEffect(close, [location.pathname, location.search]);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close();
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);

  const follow = () => {
    close();
    onClick?.();
  };

  const Wrapper = mobile ? 'li' : 'div';
  return (
    <Wrapper
      ref={(element) => {root.current = element;}}
      className={mobile ? 'menu__list-item' : clsx('navbar__item dropdown dropdown--right dropdown--nocaret', styles.desktopMenu, {'dropdown--show': open})}
      onPointerEnter={(event) => {
        if (!mobile && event.pointerType === 'mouse') setHovered(true);
      }}
      onPointerLeave={() => {
        if (!root.current?.contains(document.activeElement)) setHovered(false);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) close();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !open) return;
        event.preventDefault();
        event.stopPropagation();
        close();
        trigger.current?.focus();
      }}>
      <button
        type="button"
        ref={trigger}
        className={clsx(styles.trigger, mobile ? 'menu__link' : 'navbar__link', {
          [mobile ? 'menu__link--active' : 'navbar__link--active']: activeStudy,
        })}
        aria-expanded={open}
        aria-controls={panelId}
        aria-current={activeStudy ? 'location' : undefined}
        onClick={() => {
          if (pinned) close();
          else setPinned(true);
        }}>
        {label}<span className={styles.chevron} aria-hidden="true" />
      </button>
      <div
        id={panelId}
        className={mobile ? clsx(styles.mobilePanel, 'site-reveal') : clsx('dropdown__menu', styles.panel)}
        hidden={mobile && !open}
        aria-hidden={!open}
        ref={(element) => {if (element) element.inert = !open;}}>
        <ul className={mobile ? 'menu__list' : styles.categoryList} aria-label="学习笔记栏目">
          <li>
            <Link className={categoryClass} to={notesUrl({section: STUDY_ROOT})} onClick={follow}>
              全部学习笔记
            </Link>
          </li>
          {categories.map((category) => {
            const active = currentPath ? inSection(currentPath, category.section) : currentSection === category.section;
            return (
              <li key={category.section}>
                <Link
                  className={categoryClass}
                  to={notesUrl({section: category.section, path: category.path})}
                  aria-current={active ? 'location' : undefined}
                  onClick={follow}>
                  <span>{category.label}</span>
                  <span className={styles.count}>{category.count} 篇</span>
                </Link>
              </li>
            );
          })}
        </ul>
        {!index.articles && (
          <div className={styles.menuStatus} role="status">
            {index.error ? <button type="button" onClick={() => void index.refresh()}>加载失败，重试</button> : '正在加载分类…'}
          </div>
        )}
        <div className={styles.tagSection}>
          <div className={styles.menuHeading}>
            <strong>标签</strong>
            <Link to={STUDY_TAGS_URL} onClick={follow}>查看全部</Link>
          </div>
          {tags.length > 0 && (
            <div className={styles.chips}>
              {tags.slice(0, 6).map(({tag}) => (
                <Link
                  key={tag}
                  className={styles.tagChip}
                  to={notesUrl({section: STUDY_ROOT, tag})}
                  aria-current={currentTag === tag ? 'location' : undefined}
                  onClick={follow}>{tag}</Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </Wrapper>
  );
}
