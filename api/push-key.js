'use strict';
// The public half of the notification key. Safe to share; the browser needs it to subscribe.
module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ key: process.env.VAPID_PUBLIC_KEY || null });
};
