import { expect } from 'chai';

import { compareVersions } from '../version';

describe('compareVersions', () => {
  it('should sort numeric portions of prerelease identifiers numerically', () => {
    const versions = [
      '1.2.3-alpha102',
      '1.2.3',
      '1.2.3-alpha10',
      '1.2.3-alpha2',
      '1.2.3-alpha9',
    ];

    expect(versions.sort(compareVersions)).to.deep.equal([
      '1.2.3-alpha2',
      '1.2.3-alpha9',
      '1.2.3-alpha10',
      '1.2.3-alpha102',
      '1.2.3',
    ]);
  });

  it('should support latest-first ordering with numeric prerelease identifiers', () => {
    const versions = [
      '1.2.3-alpha2',
      '1.2.3-alpha102',
      '1.2.3',
      '1.2.4-alpha1',
    ];

    expect(versions.sort((a, b) => compareVersions(b, a))).to.deep.equal([
      '1.2.4-alpha1',
      '1.2.3',
      '1.2.3-alpha102',
      '1.2.3-alpha2',
    ]);
  });

  it('should preserve standard semver prerelease precedence', () => {
    const versions = [
      '1.0.0',
      '1.0.0-rc.1',
      '1.0.0-beta.11',
      '1.0.0-beta.2',
      '1.0.0-beta',
      '1.0.0-alpha.beta',
      '1.0.0-alpha.1',
      '1.0.0-alpha',
    ];

    expect(versions.slice().sort(compareVersions)).to.deep.equal(versions.reverse());
  });

  it('should compare the release version before its prerelease identifiers', () => {
    expect(compareVersions('1.2.4-alpha1', '1.2.3-alpha102')).to.be.greaterThan(0);
    expect(compareVersions('1.2.3', '1.2.3-alpha102')).to.be.greaterThan(0);
  });

  it('should keep numeric prerelease identifiers below alphanumeric identifiers', () => {
    expect(compareVersions('1.0.0-2', '1.0.0-alpha')).to.be.lessThan(0);
  });
});
