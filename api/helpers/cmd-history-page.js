const MAX_LIMIT = 100;

module.exports = {
  friendlyName: 'Cmd history page',

  description:
    'One page of a project command history, newest first. Each entry carries ' +
    'its cmd and a date, as populate-project gives them. Read-only: an entry ' +
    'without a cmd is returned with cmd null, never destroyed.',

  inputs: {
    projectId: {
      type: 'string',
      required: true,
    },
    limit: {
      type: 'number',
      defaultsTo: 10,
    },
    skip: {
      type: 'number',
      defaultsTo: 0,
    },
  },

  exits: {
    success: {
      description: 'All done.',
    },
  },

  fn: async function ({ projectId, limit, skip }) {
    const size = Math.min(Math.max(Math.trunc(limit), 1), MAX_LIMIT);
    const offset = Math.max(Math.trunc(skip), 0);
    const where = { projectId };

    const [total, entries] = await Promise.all([
      CmdHistoryEntry.count(where),
      CmdHistoryEntry.find(where)
        .sort([{ createdAt: 'DESC' }, { id: 'DESC' }])
        .skip(offset)
        .limit(size),
    ]);

    // One query for the whole page, not one per entry.
    const ids = entries.map((e) => e.id);
    const cmds = ids.length > 0 ? await Cmd.find({ cmdHistoryEntryId: ids }) : [];
    const cmdByEntry = new Map(cmds.map((c) => [String(c.cmdHistoryEntryId), c]));

    return {
      entries: entries.map((e) => ({
        ...e,
        cmd: cmdByEntry.get(String(e.id)) || null,
        date: e.createdAt,
      })),
      total,
    };
  },
};
