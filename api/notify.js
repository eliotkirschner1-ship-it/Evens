'use strict';
const webpush = require('web-push');
const { makeHandler } = require('../lib/notify');

module.exports = makeHandler({ env: process.env, fetch, webpush });
