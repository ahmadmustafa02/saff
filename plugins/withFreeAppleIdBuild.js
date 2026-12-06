/**
 * Testing on an iPhone from a Mac with a free Apple ID: Apple doesn't allow push
 * notifications for free (personal) teams, so Xcode refuses to sign an app that asks for them.
 * Run with SAFF_FREE_APPLE_ID=1 to leave push out of that one test build. Local reminders
 * still work. Real builds (EAS, App Store) never set this and keep push.
 */
const { withEntitlementsPlist } = require('expo/config-plugins');

module.exports = function withFreeAppleIdBuild(config) {
  if (!process.env.SAFF_FREE_APPLE_ID) return config;
  return withEntitlementsPlist(config, (cfg) => {
    delete cfg.modResults['aps-environment'];
    return cfg;
  });
};
