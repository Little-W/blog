import React from 'react';
import ComponentTypes from '@theme-original/NavbarItem/ComponentTypes';
import DefaultNavbarItem from '@theme/NavbarItem/DefaultNavbarItem';
import StudyNotesNavbarItem from '@site/src/components/StudyNavigation/StudyNotesNavbarItem';
import {inSection} from '@site/src/utils/article-catalog.mjs';

function ArticleSectionNavbarItem({section, ...props}: React.ComponentProps<typeof DefaultNavbarItem> & {section: string}) {
  return (
    <DefaultNavbarItem
      {...props}
      isActive={(_match, location) => {
        if (!/^\/notes\/?$/.test(location.pathname)) return false;
        const query = new URLSearchParams(location.search);
        const path = query.get('path') || query.get('section') || '';
        return path === section || inSection(path, section);
      }}
    />
  );
}

export default {
  ...ComponentTypes,
  'custom-studyNotes': StudyNotesNavbarItem,
  'custom-articleSection': ArticleSectionNavbarItem,
};
