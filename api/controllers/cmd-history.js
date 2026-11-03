const DEFAULT_LIMIT = 10;

// GET /api/v1/cmd-history?projectId=&limit=&skip=
// The run history beyond the few entries get-conf embeds per project.
module.exports = async function cmdHistory(req, res) {
  const projectId = req.query.projectId;
  if (typeof projectId !== 'string' || projectId === '') {
    return res.badRequest('projectId is required');
  }
  const limit = parseInt(req.query.limit, 10);
  const skip = parseInt(req.query.skip, 10);
  const page = await sails.helpers.cmdHistoryPage.with({
    projectId,
    limit: Number.isNaN(limit) ? DEFAULT_LIMIT : limit,
    skip: Number.isNaN(skip) ? 0 : skip,
  });
  return res.json(page);
};
