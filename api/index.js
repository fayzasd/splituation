// Vercel entry point: serves the Expo web app's server routes (src/app/api) and pages.
const path = require('path');
const { createRequestHandler } = require('expo-server/adapter/vercel');

module.exports = createRequestHandler({ build: path.join(__dirname, '../dist/server') });
