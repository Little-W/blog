import React from 'react';
import Link from '@docusaurus/Link';

type Crumb = {label: string; to?: string};

export default function ArticleBreadcrumbs({items}: {items: Crumb[]}) {
  return (
    <nav className="site-breadcrumbs" aria-label="当前位置">
      <ol className="breadcrumbs">
        {[{label: '首页', to: '/'}, ...items].map(({label, to}) => (
          <li key={to || label} className="breadcrumbs__item">
            {to ? <Link className="breadcrumbs__link" to={to}>{label}</Link> : (
              <span className="breadcrumbs__link" aria-current="page">{label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
