// src/middleware/subscriptionMiddleware.js
// Checks if the logged-in student has an active subscription for a course.
// Used on course content routes (/student/courses/:courseId) to gate access.
// Passes subscription status to the next handler via req.isSubscribed.

const db = require('../config/db');

// requireSubscription: hard gate — redirect to catalog if not subscribed
// Used if you want to completely block the route (not used here, we prefer soft gate)
const requireSubscription = (courseIdParam = 'courseId') => async (req, res, next) => {
  const user     = req.session.user;
  const courseId = req.params[courseIdParam];

  // Admins and teachers bypass subscription checks
  if (user.role === 'admin' || user.role === 'teacher') {
    req.isSubscribed = true;
    return next();
  }

  const [[row]] = await db.query(`
    SELECT id FROM subscriptions
    WHERE  student_id = ? AND course_id = ?
    AND    status = 'active' AND expires_at > NOW()
    LIMIT  1
  `, [user.id, courseId]);

  req.isSubscribed = !!row;
  next();  // always continue — coursePage decides what to show based on req.isSubscribed
};

// attachSubscription: soft gate — always continues, just attaches the flag
// This is what we use so coursePage can render locked/unlocked content
const attachSubscription = (courseIdParam = 'courseId') => async (req, res, next) => {
  const user     = req.session.user;
  const courseId = req.params[courseIdParam];

  if (!user || !courseId) { req.isSubscribed = false; return next(); }

  if (user.role === 'admin' || user.role === 'teacher') {
    req.isSubscribed = true;
    return next();
  }

  const [[sub]] = await db.query(`
    SELECT id, expires_at FROM subscriptions
    WHERE  student_id = ? AND course_id = ?
    AND    status = 'active' AND expires_at > NOW()
    LIMIT  1
  `, [user.id, courseId]);

  req.isSubscribed   = !!sub;
  req.subscriptionExp = sub ? sub.expires_at : null;
  next();
};

module.exports = { requireSubscription, attachSubscription };