const { z } = require('zod');
const oid = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const str = (min, max) => z.string().trim().min(min).max(max);
const opt = (max = 5000) => z.string().trim().max(max).optional().or(z.literal(''));
const num = (min, max) => z.preprocess((v) => (v === '' || v == null ? undefined : v), z.coerce.number().min(min).max(max).optional());
const date = z.preprocess((v) => (v === '' || v == null ? undefined : v), z.coerce.date().optional());

const password = z.string().min(10, 'Password needs at least 10 characters').max(128)
  .regex(/[a-z]/, 'Password needs a lowercase letter')
  .regex(/[A-Z]/, 'Password needs an uppercase letter')
  .regex(/\d/, 'Password needs a digit');
const email = z.string().trim().toLowerCase().email('Enter a valid email').max(200);
const role = z.enum(['superadmin', 'architect', 'viewer']);

exports.login = z.object({ email, password: z.string().min(1).max(128) });
exports.requestAccess = z.object({ name: str(2, 100), email, password, organization: opt(200), message: opt(1000) });
exports.forgot = z.object({ email });
exports.reset = z.object({ token: z.string().min(20).max(200), password });
exports.changePassword = z.object({ currentPassword: z.string().min(1).max(128), newPassword: password });
exports.createUser = z.object({ name: str(2, 100), email, password, role, organization: opt(200) });
exports.updateUser = z.object({
  name: str(2, 100).optional(), role: role.optional(), organization: opt(200),
  status: z.enum(['pending', 'active', 'revoked', 'rejected']).optional(),
});
exports.site = z.object({
  name: str(2, 200), address: str(2, 500),
  city: opt(120), state: opt(120), country: opt(120),
  latitude: num(-90, 90), longitude: num(-180, 180),
  history: opt(), architecturalStyle: opt(200), constructionPeriod: opt(200), buildingType: opt(200),
  condition: z.enum(['', 'Excellent', 'Good', 'Fair', 'Poor', 'Ruinous']).optional(),
  description: opt(), materials: opt(), significance: opt(),
  documentedOn: date, researcher: opt(200),
});
exports.grant = z.object({ user: oid, site: oid, level: z.enum(['view', 'edit']), expiresAt: date });
exports.uploadInit = z.object({
  kind: z.enum(['images', 'bim', 'arvr', 'documents']), siteId: oid,
  filename: str(1, 255), size: z.number().int().positive(), totalChunks: z.number().int().positive().max(100000),
});
exports.uploadComplete = z.object({ siteId: oid, parentId: oid.optional(), meta: z.record(z.any()).optional() });
exports.record = z.object({
  status: z.enum(['draft', 'submitted', 'approved', 'needs_revision']).optional(),
  notes: opt(), reviewNotes: opt(),
});
