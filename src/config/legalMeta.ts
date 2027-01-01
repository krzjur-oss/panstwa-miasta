export const LEGAL_META = {
  author: 'Krzysztof Jureczek',
  contact: 'kjureczek@proton.me',
  effectiveDate: '2027-01-01',
  docVersion: '1.0',
  publicUrl: 'https://krzjur-oss.github.io/panstwa-miasta/',
  repoUrl: 'https://github.com/krzjur-oss/panstwa-miasta',
  githubPrivacyUrl:
    'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement',
  githubPagesDocsUrl:
    'https://docs.github.com/en/pages/getting-started-with-github-pages/about-github-pages#data-collection',
} as const;

export type LegalDocId = 'privacy' | 'terms' | 'license';

export const LEGAL_DOC_LINKS: Record<LegalDocId, { label: string; title: string; repoPath: string }> = {
  privacy: {
    label: 'Prywatność',
    title: 'Polityka prywatności',
    repoPath: 'POLITYKA-PRYWATNOSCI.md',
  },
  terms: {
    label: 'Regulamin',
    title: 'Regulamin korzystania z aplikacji',
    repoPath: 'REGULAMIN.md',
  },
  license: {
    label: 'Licencja',
    title: 'Licencja użytkownika',
    repoPath: 'LICENSE.md',
  },
};
