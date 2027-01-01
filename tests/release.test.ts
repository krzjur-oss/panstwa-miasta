import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { LEGAL_DOC_LINKS, LEGAL_META } from '../src/config/legalMeta.ts';
import { APP_VERSION } from '../src/config/version.ts';

const ROOT = path.resolve(import.meta.dirname, '..');

describe('Spójność wydania 0.9.0', () => {
  it('synchronizuje numer wersji we wszystkich plikach projektu', () => {
    const pkg = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')
    ) as { version: string };
    const metadata = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'metadata.json'), 'utf8')
    ) as { version?: string; name?: string };
    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
    const changelog = fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8');

    const metaVersionMatch = /<meta\s+name="version"\s+content="([^"]+)"\s*\/?>/.exec(
      indexHtml
    );

    assert.equal(pkg.version, '0.9.0');
    assert.equal(APP_VERSION, pkg.version);
    assert.equal(metadata.version, pkg.version);
    assert.equal(metaVersionMatch?.[1], pkg.version);
    assert.ok(readme.includes(`**Wersja:** ${pkg.version}`));
    assert.ok(changelog.includes(`## [${pkg.version}] — 2027-01-01`));
  });

  it('synchronizuje metadane prawne i hosting GitHub Pages w dokumentach', () => {
    assert.equal(LEGAL_META.author.includes('['), false);
    assert.equal(LEGAL_META.contact.includes('['), false);

    for (const meta of Object.values(LEGAL_DOC_LINKS)) {
      const content = fs.readFileSync(path.join(ROOT, meta.repoPath), 'utf8');
      assert.ok(content.includes(LEGAL_META.effectiveDate), `${meta.repoPath}: brak daty`);
      assert.ok(content.includes(LEGAL_META.publicUrl), `${meta.repoPath}: brak adresu publicznego`);
      assert.ok(content.includes(LEGAL_META.author), `${meta.repoPath}: rozbieżny autor`);
      assert.ok(content.includes(LEGAL_META.contact), `${meta.repoPath}: rozbieżny kontakt`);
      assert.equal(content.includes('[AUTOR / LICENCJODAWCA]'), false, `${meta.repoPath}: pozostał placeholder autora`);
      assert.equal(content.includes('[ADRES KONTAKTOWY]'), false, `${meta.repoPath}: pozostał placeholder kontaktu`);
    }

    const privacy = fs.readFileSync(path.join(ROOT, 'POLITYKA-PRYWATNOSCI.md'), 'utf8');
    assert.ok(privacy.includes('GitHub Pages'));
    assert.ok(privacy.includes(LEGAL_META.githubPrivacyUrl));
  });

  it('zawiera wymagane dokumenty wydania', () => {
    const requiredFiles = [
      'README.md',
      'CHANGELOG.md',
      'LICENSE.md',
      'REGULAMIN.md',
      'POLITYKA-PRYWATNOSCI.md',
      'THIRD-PARTY-LICENSES.md',
      'docs/polityka-slownika.md',
      'bun.lock',
    ];
    for (const rel of requiredFiles) {
      const full = path.join(ROOT, rel);
      assert.equal(fs.existsSync(full), true, `Brakuje pliku: ${rel}`);
      assert.ok(fs.statSync(full).size > 0, `Plik jest pusty: ${rel}`);
    }
  });
});
