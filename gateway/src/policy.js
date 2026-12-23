const { rejectUnauthenticated } = require('./auth');

const READ = ['GET'];
const WRITE = ['POST', 'PUT', 'PATCH', 'DELETE'];
const ALL = [...READ, ...WRITE];

// Kebijakan akses dibaca dari atas ke bawah, aturan pertama yang cocok
// dipakai. access: public = siapa saja, login = harus punya JWT sah.
const rules = [
  { methods: READ, path: /^\/api\/health$/, access: 'public' },
  { methods: READ, path: /^\/api\/locations\/search$/, access: 'public' },
  { methods: READ, path: /^\/api\/weather\/current$/, access: 'public' },
  { methods: ['POST'], path: /^\/api\/auth\/(register|login)$/, access: 'public' },
  { methods: ['GET', 'PATCH'], path: /^\/api\/auth\/me$/, access: 'login' },
  { methods: ['POST'], path: /^\/api\/auth\/logout$/, access: 'login' },
  { methods: ['PATCH'], path: /^\/api\/auth\/password$/, access: 'login' },
  { methods: ['GET', 'PUT'], path: /^\/api\/preferences\/location$/, access: 'login' },
  { methods: READ, path: /^\/api\/favorites\/weather$/, access: 'login' },
  { methods: ALL, path: /^\/api\/favorites(\/\d+(\/subscription)?)?$/, access: 'login' },
  { methods: ALL, path: /^\/api\/notifications(\/read-all|\/\d+\/read)?$/, access: 'login' },
  { methods: READ, path: /^\/metrics$/, access: 'login' },
  { methods: READ, path: /^\/health\/circuits$/, access: 'login' },
];

function policy(req, res, next) {
  const rule = rules.find(
    (item) => item.methods.includes(req.method) && item.path.test(req.path)
  );
  if (!rule) {
    return res.status(404).json({ message: 'Route tidak ditemukan.' });
  }
  if (rule.access === 'login' && !req.user) {
    return rejectUnauthenticated(req, res);
  }
  return next();
}

module.exports = { policy, rules };