const express = require('express');
const { authenticate, authorize, WRITERS } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { loginLimiter, sensitiveLimiter } = require('../middleware/rateLimit');
const { validIdParam } = require('../utils/misc');
const V = require('../utils/validators');
const auth = require('../controllers/auth');
const users = require('../controllers/users');
const sites = require('../controllers/sites');
const files = require('../controllers/files');
const misc = require('../controllers/misc');

const admin = authorize('superadmin');

// ---- /api/auth ----
const authRouter = express.Router();
authRouter.post('/login', loginLimiter, validate(V.login), auth.login);
authRouter.post('/request-access', sensitiveLimiter, validate(V.requestAccess), auth.requestAccess);
authRouter.post('/forgot-password', sensitiveLimiter, validate(V.forgot), auth.forgot);
authRouter.post('/reset-password', sensitiveLimiter, validate(V.reset), auth.reset);
authRouter.post('/refresh', auth.refresh);
authRouter.post('/logout', auth.logout);
authRouter.get('/me', authenticate, auth.me);
authRouter.post('/change-password', authenticate, loginLimiter, validate(V.changePassword), auth.changePassword);

// ---- everything below requires login ----
const api = express.Router();
api.use('/auth', authRouter);
api.use(authenticate);

const usersRouter = express.Router();
usersRouter.param('id', validIdParam);
usersRouter.use(admin);
usersRouter.get('/', users.list);
usersRouter.post('/', validate(V.createUser), users.create);
usersRouter.patch('/:id', validate(V.updateUser), users.update);
usersRouter.delete('/:id', users.remove);
api.use('/users', usersRouter);

const permRouter = express.Router();
permRouter.param('id', validIdParam);
permRouter.use(admin);
permRouter.get('/', users.listPerms);
permRouter.post('/', validate(V.grant), users.grant);
permRouter.delete('/:id', users.revoke);
api.use('/permissions', permRouter);

const siteRouter = express.Router();
siteRouter.param('id', validIdParam);
siteRouter.get('/', sites.list);
siteRouter.post('/', authorize(...WRITERS), validate(V.site), sites.create);
siteRouter.get('/:id', sites.get);
siteRouter.patch('/:id', authorize(...WRITERS), validate(V.site.partial()), sites.update);
siteRouter.delete('/:id', admin, sites.remove);
api.use('/sites', siteRouter);

const fileRouter = express.Router({ mergeParams: true });
fileRouter.param('id', validIdParam);
fileRouter.get('/', files.list);
fileRouter.patch('/:id', authorize(...WRITERS), files.update);
fileRouter.delete('/:id', authorize(...WRITERS), files.remove);
fileRouter.get('/:id/download', files.download);
fileRouter.get('/:id/thumb', files.thumb);
fileRouter.get('/:id/versions', files.versions);
api.use('/files/:kind', files.resolveKind, fileRouter);

api.get('/stats', misc.stats);
api.get('/logs', admin, misc.logs);

const recRouter = express.Router();
recRouter.param('id', validIdParam);
recRouter.use(authorize(...WRITERS));
recRouter.get('/', misc.listRecords);
recRouter.patch('/:id', validate(V.record), misc.updateRecord);
api.use('/architect-records', recRouter);

const bkRouter = express.Router();
bkRouter.use(admin);
bkRouter.get('/', misc.listBackups);
bkRouter.post('/', sensitiveLimiter, misc.createBackup);
bkRouter.get('/:name', misc.downloadBackup);
api.use('/backups', bkRouter);

module.exports = api;
