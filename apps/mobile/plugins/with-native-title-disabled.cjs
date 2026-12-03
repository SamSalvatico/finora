const { withMainActivity } = require('expo/config-plugins');

module.exports = function withNativeTitleDisabled(config) {
  return withMainActivity(config, mod => {
    const source = mod.modResults.contents;
    const hideTitle = 'actionBar?.hide()';
    if (source.includes(hideTitle)) return mod;
    const afterCreate = /(override fun onCreate\([^)]*\)\s*\{[\s\S]*?super\.onCreate\((?:null|savedInstanceState)\);?)/;
    if (mod.modResults.language !== 'kt' || !afterCreate.test(source)) {
      throw new Error('Disabling the native title requires the generated Kotlin MainActivity.onCreate.');
    }
    mod.modResults.contents = source.replace(afterCreate, `$1\n    ${hideTitle}`);
    return mod;
  });
};
