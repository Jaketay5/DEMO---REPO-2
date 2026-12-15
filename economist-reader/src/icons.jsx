const S = ({ children, size = 22, fill = 'none', ...p }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
    {children}
  </svg>
);

export const IconBack = (p) => (
  <S {...p}>
    <path d="M15 18l-6-6 6-6" />
  </S>
);
export const IconCheck = (p) => (
  <S {...p}>
    <path d="M20 6L9 17l-5-5" />
  </S>
);
export const IconBookmark = ({ on, ...p }) => (
  <S fill={on ? 'currentColor' : 'none'} {...p}>
    <path d="M6 3h12v18l-6-4-6 4z" />
  </S>
);
export const IconHeadphones = (p) => (
  <S {...p}>
    <path d="M4 15v-3a8 8 0 0116 0v3" />
    <rect x="3" y="14" width="4" height="7" rx="1.5" />
    <rect x="17" y="14" width="4" height="7" rx="1.5" />
  </S>
);
export const IconPause = (p) => (
  <S {...p}>
    <path d="M8 5v14M16 5v14" />
  </S>
);
export const IconSearch = (p) => (
  <S {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </S>
);
export const IconHome = (p) => (
  <S {...p}>
    <path d="M4 10l8-6 8 6v10H4z" />
    <path d="M10 20v-6h4v6" />
  </S>
);
export const IconLibrary = (p) => (
  <S {...p}>
    <rect x="4" y="4" width="6" height="16" rx="1" />
    <rect x="14" y="4" width="6" height="16" rx="1" />
  </S>
);
export const IconSaved = (p) => (
  <S {...p}>
    <path d="M12 4l2.4 5 5.6.7-4.1 3.9 1 5.5L12 16.5 7.1 19.1l1-5.5L4 9.7 9.6 9z" />
  </S>
);
export const IconSpark = (p) => (
  <S {...p}>
    <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6" />
  </S>
);
export const IconSettings = (p) => (
  <S {...p}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19 12a7 7 0 00-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 00-2-1.2L14 3h-4l-.5 2.6a7 7 0 00-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 005 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 002 1.2L10 21h4l.5-2.6a7 7 0 002-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z" />
  </S>
);
export const IconDownload = (p) => (
  <S {...p}>
    <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
  </S>
);
export const IconTrash = (p) => (
  <S {...p}>
    <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />
  </S>
);
