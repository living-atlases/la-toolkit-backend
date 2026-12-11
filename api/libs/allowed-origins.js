// The browser origins that may call the API and open its socket: the
// toolkit's own address (TOOLKIT_PUBLIC_URL, behind a proxy) and
// localhost:2010 (a desktop, or an ssh tunnel to the toolkit), plus any in
// TOOLKIT_EXTRA_ORIGINS (comma separated). Any other web page the person has
// open gets nothing from the toolkit.
const allowedOrigins = (env = process.env) => {
  const scheme = env.TOOLKIT_HTTPS === 'true' ? 'https://' : 'http://';
  const origins = ['http://localhost:2010', 'http://127.0.0.1:2010'];
  if (env.TOOLKIT_PUBLIC_URL) {
    origins.unshift(`${scheme}${env.TOOLKIT_PUBLIC_URL.replace(/\/+$/, '')}`);
  }
  for (const o of (env.TOOLKIT_EXTRA_ORIGINS || '').split(',')) {
    if (o.trim() !== '') {
      origins.push(o.trim().replace(/\/+$/, ''));
    }
  }
  return [...new Set(origins)];
};

module.exports = {allowedOrigins};
