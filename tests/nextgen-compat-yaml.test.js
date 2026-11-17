const test = require('ava');
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');
const semver = require('semver');

// Guards assets/nextgen-compat.yaml (data, not code). The toolkit fetches this file from
// GitHub master at RUNTIME to lint a project's service versions, so a typo here is not caught
// by any build: it either stops warning (a portal deploys a version its branding or its
// registry cannot serve) or warns with a `last-safe` that is itself inside the warned range,
// which sends the deployer in circles.

const compat = yaml.load(
  fs.readFileSync(path.join(__dirname, '../assets/nextgen-compat.yaml'), 'utf8')
)['nextgen-compat'];

const deps = yaml.load(
  fs.readFileSync(path.join(__dirname, '../assets/dependencies.yaml'), 'utf8')
);

// Same normalisation as dependencies-yaml.test.js: the frontend parses these with Dart's
// pub_semver, which accepts spaces after operators and two-part versions ('2.3'); node-semver
// needs neither space nor a missing patch level.
const toNodeRange = (constraint) =>
  constraint === 'any' ? '*' : constraint.replace(/([<>]=?|\^|~)\s+/g, '$1');
const toNodeVersion = (version) => semver.coerce(version).version;

// The reason keys the toolkit knows how to explain. Adding one here without teaching the
// toolkit about it shows the deployer an empty warning.
const KNOWN_REASONS = ['bootstrap5-branding', 'no-community-image'];

test('every entry is complete and parseable', (t) => {
  for (const [service, entry] of Object.entries(compat)) {
    t.truthy(entry.from, `${service}: missing 'from'`);
    t.truthy(entry['last-safe'], `${service}: missing 'last-safe'`);
    t.not(
      semver.validRange(toNodeRange(entry.from)),
      null,
      `${service}: 'from' is not a version range: ${entry.from}`
    );
    t.not(
      semver.coerce(entry['last-safe']),
      null,
      `${service}: 'last-safe' is not a version: ${entry['last-safe']}`
    );
    t.true(
      KNOWN_REASONS.includes(entry.reason),
      `${service}: reason '${entry.reason}' is not one the toolkit explains`
    );
  }
});

test('every service also exists in dependencies.yaml', (t) => {
  // The file says so itself: the names are the ones the toolkit looks services up by, and a
  // name that is in neither file is a warning nobody will ever see.
  for (const service of Object.keys(compat)) {
    t.true(service in deps, `${service}: not a service name in dependencies.yaml`);
  }
});

test('last-safe is outside its own \'from\' range', (t) => {
  for (const [service, entry] of Object.entries(compat)) {
    t.false(
      semver.satisfies(toNodeVersion(entry['last-safe']), toNodeRange(entry.from)),
      `${service}: last-safe ${entry['last-safe']} is inside ${entry.from}, so the version the warning recommends triggers the same warning`
    );
  }
});

test('dashboard: only the published community images (2.3+) pass', (t) => {
  const range = toNodeRange(compat.dashboard.from);
  for (const version of ['2.0', '2.1', '2.2']) {
    t.true(
      semver.satisfies(toNodeVersion(version), range),
      `dashboard ${version} has no published image and must be warned about`
    );
  }
  // Published on Docker Hub as livingatlases/dashboard.
  for (const version of ['2.3', '2.4', '2.5.0', '2.5.1', '2.6']) {
    t.false(
      semver.satisfies(toNodeVersion(version), range),
      `dashboard ${version} is published and must not be warned about`
    );
  }
});

test('dashboard: the recommended version needs the java its images ship', (t) => {
  // The published images are Temurin 11, so last-safe must land in dependencies.yaml's
  // java 11 bucket: recommending a version the matrix wants on another JDK would make the
  // toolkit contradict itself.
  const lastSafe = toNodeVersion(compat.dashboard['last-safe']);
  const javaFor = Object.entries(deps.dashboard)
    .filter(([constraint]) => semver.satisfies(lastSafe, toNodeRange(constraint)))
    .flatMap(([, reqs]) => reqs.map((req) => req.java))
    .filter(Boolean);
  t.deepEqual(javaFor, ['11'], `dashboard ${compat.dashboard['last-safe']} java buckets`);
});
