const { withMainActivity } = require('expo/config-plugins');

/** Preview privacy remains active even when the user allows screen capture. */
module.exports = function withAppPrivacy(config) {
  return withMainActivity(config, mod => {
    if (mod.modResults.language !== 'kt') throw new Error('App privacy requires Kotlin MainActivity.');
    const source = mod.modResults.contents;
    const marker = '// Finora recent-app privacy';
    if (source.includes(marker)) return mod;
    const onCreate = /(override fun onCreate\([^)]*\)\s*\{[\s\S]*?super\.onCreate\((?:null|savedInstanceState)\);?)/;
    if (!onCreate.test(source)) throw new Error('App privacy could not find MainActivity.onCreate parent call.');
    mod.modResults.contents = source.replace(onCreate, `$1
    ${marker}
    if (android.os.Build.VERSION.SDK_INT >= 33) {
      setRecentsScreenshotEnabled(false)
    }`);
    return mod;
  });
};
