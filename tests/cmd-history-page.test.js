const test = require('ava');
const sails = require('sails');

// The paged run history: newest first, cmd and date attached, read-only, and
// scoped to one project.

test.before(() => {
  return new Promise((resolve, reject) => {
    sails.lift(
      {
        hooks: { grunt: false },
        log: { level: 'warn' },
        port: 13379,
        // Own directory: ava runs files in parallel and `migrate: 'drop'` on a
        // shared .tmp/localDiskDb races with the other lifts.
        datastores: { default: { adapter: 'sails-disk', dir: '.tmp/localDiskDb-cmd-history' } },
        models: { migrate: 'drop' },
      },
      (err) => (err ? reject(err) : resolve())
    );
  });
});

test.after.always(() => {
  return new Promise((resolve, reject) => {
    sails.lower((err) => (err ? reject(err) : resolve()));
  });
});

const projectBase = (shortName) => ({
  longName: `Project ${shortName}`,
  shortName,
  domain: `${shortName}.org`,
  theme: 'clean',
  mapBoundsFstPoint: { lat: 0, lng: 0 },
  mapBoundsSndPoint: { lat: 10, lng: 10 },
  additionalVariables: '',
  genConf: {},
});

const pause = () => new Promise((resolve) => setTimeout(resolve, 3));

// Creates `n` runs for the project, oldest first; every run but `bare` gets a cmd.
async function runsFor(projectId, n, bare = -1) {
  const ids = [];
  for (let i = 0; i < n; i++) {
    const entry = await CmdHistoryEntry.create({
      desc: `run ${i}`,
      logsPrefix: 'demo',
      logsSuffix: `2026-01-0${i + 1}_10:00:00`,
      invDir: '/tmp/inv',
      rawCmd: `./ansiblew all ${i}`,
      result: 'success',
      projectId,
    }).fetch();
    if (i !== bare) {
      await Cmd.create({ type: 'bash', properties: {}, cmdHistoryEntryId: entry.id });
    }
    ids.push(entry.id);
    await pause();
  }
  return ids;
}

test('pages newest first with the cmd and date attached', async (t) => {
  const project = await Project.create(projectBase('paged')).fetch();
  const ids = await runsFor(project.id, 7);

  const page = await sails.helpers.cmdHistoryPage.with({ projectId: project.id, limit: 3, skip: 3 });
  t.is(page.total, 7);
  t.deepEqual(
    page.entries.map((e) => e.id),
    [ids[3], ids[2], ids[1]],
    'the 4th to 6th newest'
  );
  const first = page.entries[0];
  t.is(first.desc, 'run 3');
  t.is(first.cmd.type, 'bash');
  t.is(first.date, first.createdAt);
  t.is(first.rawCmd, './ansiblew all 3', 'the entry fields are kept');
});

test('an entry without a cmd is listed with cmd null and not destroyed', async (t) => {
  const project = await Project.create(projectBase('bare')).fetch();
  const ids = await runsFor(project.id, 2, 0);

  const page = await sails.helpers.cmdHistoryPage.with({ projectId: project.id, limit: 10, skip: 0 });
  t.deepEqual(page.entries.map((e) => e.id), [ids[1], ids[0]]);
  t.is(page.entries[1].cmd, null);
  t.is(await CmdHistoryEntry.count({ id: ids[0] }), 1, 'still in the database');
});

test('only the runs of the asked project are listed', async (t) => {
  const mine = await Project.create(projectBase('mine')).fetch();
  const other = await Project.create(projectBase('other')).fetch();
  await runsFor(mine.id, 2);
  await runsFor(other.id, 4);

  const page = await sails.helpers.cmdHistoryPage.with({ projectId: mine.id, limit: 10, skip: 0 });
  t.is(page.total, 2);
  t.is(page.entries.length, 2);
  t.true(page.entries.every((e) => e.projectId === mine.id));
});

test('limit is clamped to at least one and at most 100', async (t) => {
  const project = await Project.create(projectBase('clamped')).fetch();
  await runsFor(project.id, 3);

  const none = await sails.helpers.cmdHistoryPage.with({ projectId: project.id, limit: 0, skip: 0 });
  t.is(none.entries.length, 1);
  const all = await sails.helpers.cmdHistoryPage.with({ projectId: project.id, limit: 1000, skip: 0 });
  t.is(all.entries.length, 3);
});
