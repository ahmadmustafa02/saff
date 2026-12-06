/**
 * Keeps Android builds within the build machine's memory.
 * - Architectures: SAFF_ARCHS (EAS profile env) or, by default, the two real-phone ABIs.
 *   x86/x86_64 are emulator-only and double the native (C++) compile.
 * - Gradle: more heap, fewer parallel workers, so Skia/TFLite C++ builds don't get OOM-killed.
 */
const { withGradleProperties } = require('expo/config-plugins');

function set(props, key, value) {
  const existing = props.find((p) => p.type === 'property' && p.key === key);
  if (existing) existing.value = value;
  else props.push({ type: 'property', key, value });
}

module.exports = function withBuildTuning(config) {
  return withGradleProperties(config, (cfg) => {
    const props = cfg.modResults;
    set(props, 'reactNativeArchitectures', process.env.SAFF_ARCHS || 'armeabi-v7a,arm64-v8a');
    // SAFF_GRADLE_HEAP lets heavier profiles (the dev client) use less heap so the build machine doesn't kill Gradle.
    const heap = process.env.SAFF_GRADLE_HEAP || '3g';
    set(props, 'org.gradle.jvmargs', `-Xmx${heap} -XX:MaxMetaspaceSize=768m -XX:+HeapDumpOnOutOfMemoryError -Dfile.encoding=UTF-8`);
    set(props, 'org.gradle.workers.max', '1');
    set(props, 'org.gradle.parallel', 'false');
    set(props, 'kotlin.daemon.jvmargs', process.env.SAFF_GRADLE_HEAP ? '-Xmx1g' : '-Xmx2g');
    return cfg;
  });
};
