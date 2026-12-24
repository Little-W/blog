import React, {useMemo, useState} from 'react';
import {Icon} from '@iconify/react';
import {inSection, namedSection} from '@site/src/utils/article-catalog.mjs';
import type {ArticleSummary} from '@site/src/components/StudyNavigation/ArticleIndex';
import styles from '../styles.module.css';

type Branch = {
  section: string;
  children: Branch[];
  articles: ArticleSummary[];
};

type Props = {
  articles: ArticleSummary[];
  titles: Map<string, string>;
  categories: {section: string; position: number | null}[];
  search: string;
  selected: string;
  openArticle: (path: string) => void;
};

function makeBranches(articles: ArticleSummary[], titles: Props['titles'], categories: Props['categories'], search: string) {
  const root: Branch = {section: '', children: [], articles: []};
  const branches = new Map<string, Branch>();
  const positions = new Map(categories.map(({section, position}) => [section, position]));
  const needle = search.trim().toLocaleLowerCase();

  function getBranch(section: string): Branch {
    const existing = branches.get(section);
    if (existing) return existing;
    const parentPath = section.slice(0, Math.max(section.lastIndexOf('/'), 0));
    const parent = parentPath ? getBranch(namedSection(parentPath, titles)) : root;
    const branch: Branch = {section, children: [], articles: []};
    parent.children.push(branch);
    branches.set(section, branch);
    return branch;
  }

  for (const article of articles) {
    const section = namedSection(article.section, titles);
    if (needle && !`${article.title} ${article.path} ${article.tags.join(' ')} ${titles.get(section) || ''}`.toLocaleLowerCase().includes(needle)) {
      continue;
    }
    getBranch(section).articles.push(article);
  }

  for (const branch of [root, ...branches.values()]) {
    branch.children.sort((left, right) =>
      (positions.get(left.section) ?? Infinity) - (positions.get(right.section) ?? Infinity)
      || (titles.get(left.section) || '未分类').localeCompare(titles.get(right.section) || '未分类', 'zh-CN'));
  }
  return root.children;
}

type BranchProps = Pick<Props, 'titles' | 'search' | 'selected' | 'openArticle'> & {branch: Branch; depth: number};

function ArticleBranch({branch, depth, titles, search, selected, openArticle}: BranchProps) {
  const {section, articles, children} = branch;
  const label = titles.get(section) || '未分类';
  const matched = section ? inSection(selected, section) : articles.some(({path}) => path === selected);
  const view = JSON.stringify([selected, search]);
  const [toggled, setToggled] = useState<{view: string; open: boolean}>();
  const open = toggled?.view === view ? toggled.open : depth === 0 || matched || Boolean(search.trim());
  const panelId = `notes-branch-${encodeURIComponent(section || 'uncategorized')}`;

  return (
    <li>
      <button
        type="button"
        className={styles.sectionButton}
        data-current-branch={matched || undefined}
        title={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setToggled({view, open: !open})}>
        <svg className={styles.branchChevron} viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <path d="m6 4 4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span>{label}</span>
      </button>
      <ul id={panelId} className={styles.branchList} hidden={!open}>
        {articles.map((article) => {
          const overview = article.title === label && /\/index\.mdx?$/i.test(article.path);
          return (
            <li key={article.path}>
              <button
                type="button"
                title={article.title}
                className={styles.articleButton}
                aria-current={article.path === selected ? 'page' : undefined}
                onClick={() => openArticle(article.path)}>
                <Icon icon="lucide:file-text" aria-hidden="true" />
                <span>{overview ? '专题导读' : article.title}</span>
              </button>
            </li>
          );
        })}
        {children.map((child) => (
          <ArticleBranch
            key={child.section}
            branch={child}
            depth={depth + 1}
            titles={titles}
            search={search}
            selected={selected}
            openArticle={openArticle}
          />
        ))}
      </ul>
    </li>
  );
}

export default function ArticleSidebar({articles, titles, categories, search, selected, openArticle}: Props) {
  const branches = useMemo(() => makeBranches(articles, titles, categories, search), [articles, titles, categories, search]);
  if (!branches.length) return <div className={styles.emptyState}>暂无匹配的文章。</div>;
  return (
    <nav className={styles.sectionList} aria-label="文章目录">
      <ul className={styles.branchRoot}>
        {branches.map((branch) => (
          <ArticleBranch
            key={branch.section}
            branch={branch}
            depth={0}
            titles={titles}
            search={search}
            selected={selected}
            openArticle={openArticle}
          />
        ))}
      </ul>
    </nav>
  );
}
