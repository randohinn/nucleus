import semver = require('semver');

const NUMERIC_IDENTIFIER = /^\d+$/;

const compareNumericStrings = (a: string, b: string) => {
  const normalizedA = a.replace(/^0+(?=\d)/, '');
  const normalizedB = b.replace(/^0+(?=\d)/, '');
  if (normalizedA.length !== normalizedB.length) {
    return normalizedA.length - normalizedB.length;
  }
  if (normalizedA === normalizedB) return 0;
  return normalizedA < normalizedB ? -1 : 1;
};

const compareNaturalIdentifiers = (a: string, b: string) => {
  const aParts = a.split(/(\d+)/).filter(part => part.length > 0);
  const bParts = b.split(/(\d+)/).filter(part => part.length > 0);
  const partCount = Math.min(aParts.length, bParts.length);

  for (let i = 0; i < partCount; i += 1) {
    if (aParts[i] === bParts[i]) continue;
    if (NUMERIC_IDENTIFIER.test(aParts[i]) && NUMERIC_IDENTIFIER.test(bParts[i])) {
      const numericResult = compareNumericStrings(aParts[i], bParts[i]);
      if (numericResult !== 0) return numericResult;
    } else {
      return aParts[i] < bParts[i] ? -1 : 1;
    }
  }

  return aParts.length - bParts.length;
};

export const compareVersions = (a: string, b: string) => {
  const semverResult = semver.compare(a, b);
  if (semverResult === 0) return 0;

  const parsedA = semver.parse(a)!;
  const parsedB = semver.parse(b)!;
  if (
    parsedA.major !== parsedB.major ||
    parsedA.minor !== parsedB.minor ||
    parsedA.patch !== parsedB.patch ||
    parsedA.prerelease.length === 0 ||
    parsedB.prerelease.length === 0
  ) {
    return semverResult;
  }

  const identifierCount = Math.min(parsedA.prerelease.length, parsedB.prerelease.length);
  for (let i = 0; i < identifierCount; i += 1) {
    const identifierA = String(parsedA.prerelease[i]);
    const identifierB = String(parsedB.prerelease[i]);
    if (identifierA === identifierB) continue;

    const aIsNumeric = NUMERIC_IDENTIFIER.test(identifierA);
    const bIsNumeric = NUMERIC_IDENTIFIER.test(identifierB);
    if (aIsNumeric || bIsNumeric) {
      if (aIsNumeric && bIsNumeric) {
        const numericResult = compareNumericStrings(identifierA, identifierB);
        if (numericResult !== 0) return numericResult;
      } else {
        return aIsNumeric ? -1 : 1;
      }
    } else {
      const naturalResult = compareNaturalIdentifiers(identifierA, identifierB);
      if (naturalResult !== 0) return naturalResult;
    }
  }

  if (parsedA.prerelease.length !== parsedB.prerelease.length) {
    return parsedA.prerelease.length - parsedB.prerelease.length;
  }
  return semverResult;
};
