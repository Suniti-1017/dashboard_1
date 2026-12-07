const { ActivityLog } = require('../models/Misc');

exports.log = async (req, action, { user, targetType, targetId, details } = {}) => {
  try {
    const u = user || req.user;
    await ActivityLog.create({
      user: u?._id, userName: u?.name || u?.email, action, targetType,
      targetId: targetId ? String(targetId) : undefined, details,
      ip: req.ip, userAgent: (req.get('user-agent') || '').slice(0, 300),
    });
  } catch (e) { console.error('audit log failed:', e.message); }
};
