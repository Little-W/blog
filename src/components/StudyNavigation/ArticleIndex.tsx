import React, {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState} from 'react';

export type ArticleSummary = {
  path: string;
  title: string;
  excerpt: string;
  tags: string[];
  section: string;
  updatedAt: string | null;
};

type Category = {section: string; label: string; position: number | null};
type Snapshot = {articles: ArticleSummary[] | null; categories: Category[]; revision: string | null; loading: boolean; error: string};
type ArticleIndex = Snapshot & {refresh: () => Promise<void>};

const IndexContext = createContext<ArticleIndex | null>(null);

export function ArticleIndexProvider({children}: {children: React.ReactNode}) {
  const [snapshot, setSnapshot] = useState<Snapshot>({articles: null, categories: [], revision: null, loading: false, error: ''});
  const pending = useRef<Promise<void> | null>(null);
  const refresh = useCallback(() => {
    if (pending.current) return pending.current;
    setSnapshot((current) => ({...current, loading: true, error: ''}));
    pending.current = fetch('/api/content/list', {
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {accept: 'application/json'},
    }).then(async (response) => {
      const payload = await response.json();
      if (!response.ok || !payload.success || !Array.isArray(payload.data?.articles)) {
        throw new Error(payload.message || '文章列表暂时无法读取。');
      }
      const {articles, categories, revision} = payload.data;
      setSnapshot((current) => ({
        articles: revision && current.revision === revision ? current.articles : articles,
        categories: Array.isArray(categories) ? categories : [],
        revision: revision || null,
        loading: false,
        error: '',
      }));
    }).catch((error: unknown) => {
      setSnapshot((current) => ({
        ...current,
        loading: false,
        error: error instanceof Error ? error.message : '文章列表暂时无法读取。',
      }));
    }).finally(() => {
      pending.current = null;
    });
    return pending.current;
  }, []);
  const value = useMemo(() => ({...snapshot, refresh}), [snapshot, refresh]);
  return <IndexContext.Provider value={value}>{children}</IndexContext.Provider>;
}

export function useArticleIndex(enabled = true) {
  const index = useContext(IndexContext);
  if (!index) throw new Error('Missing ArticleIndexProvider');
  const {refresh} = index;
  useEffect(() => {
    if (enabled) void refresh();
  }, [enabled, refresh]);
  return index;
}
