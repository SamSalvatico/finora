const { withMainActivity } = require('expo/config-plugins');

// AppState otherwise treats our own dialogs as a system interruption. Observe all
// process windows so notification shade blur still works when a dialog owns focus.
const windowPrivacy = `
  // Finora app-window privacy
  private val finoraWindows = mutableMapOf<android.view.View, android.view.ViewTreeObserver.OnWindowFocusChangeListener>()
  private var finoraFocusPending = false
  private var finoraLastFocus: Boolean? = null
  private var finoraContext: com.facebook.react.bridge.ReactContext? = null
  private val finoraExtraWindows = object : com.facebook.react.interfaces.ExtraWindowEventListener {
    override fun onExtraWindowCreate(window: android.view.Window) { finoraWindowPrivacy() }
    override fun onExtraWindowDestroy(window: android.view.Window) { finoraWindowPrivacy() }
  }
  private val finoraReactListener = object : com.facebook.react.ReactInstanceEventListener {
    override fun onReactContextInitialized(context: com.facebook.react.bridge.ReactContext) {
      finoraContext?.removeExtraWindowEventListener(finoraExtraWindows)
      finoraContext = context
      context.addExtraWindowEventListener(finoraExtraWindows)
      finoraWindowPrivacy()
    }
  }
  private val finoraFragments = object : androidx.fragment.app.FragmentManager.FragmentLifecycleCallbacks() {
    override fun onFragmentStarted(manager: androidx.fragment.app.FragmentManager, fragment: androidx.fragment.app.Fragment) {
      finoraWindowPrivacy()
    }
    override fun onFragmentStopped(manager: androidx.fragment.app.FragmentManager, fragment: androidx.fragment.app.Fragment) {
      finoraWindowPrivacy()
    }
  }

  private fun finoraRegisterWindows() {
    supportFragmentManager.registerFragmentLifecycleCallbacks(finoraFragments, true)
    reactHost?.addReactInstanceEventListener(finoraReactListener)
    reactHost?.currentReactContext?.let { finoraReactListener.onReactContextInitialized(it) }
  }

  private fun finoraPublishFocus() {
    if (isDestroyed) return
    val roots = android.view.inspector.WindowInspector.getGlobalWindowViews()
    val focused = roots.any { it.hasWindowFocus() }
    if (finoraLastFocus != focused) {
      finoraLastFocus = focused
      super.onWindowFocusChanged(focused)
    }
  }

  private fun finoraWindowPrivacy() {
    if (android.os.Build.VERSION.SDK_INT < 29 || isDestroyed) return
    val roots = android.view.inspector.WindowInspector.getGlobalWindowViews()
    val secure = window.attributes.flags and android.view.WindowManager.LayoutParams.FLAG_SECURE
    for (root in finoraWindows.keys.toList()) {
      if (root !in roots) {
        root.viewTreeObserver.removeOnWindowFocusChangeListener(finoraWindows.getValue(root))
        finoraWindows.remove(root)
      }
    }
    for (root in roots) {
      val params = root.layoutParams as? android.view.WindowManager.LayoutParams
      if (params != null && params.flags and android.view.WindowManager.LayoutParams.FLAG_SECURE != secure) {
        params.flags = (params.flags and android.view.WindowManager.LayoutParams.FLAG_SECURE.inv()) or secure
        windowManager.updateViewLayout(root, params)
      }
      if (root !in finoraWindows) {
        val listener = android.view.ViewTreeObserver.OnWindowFocusChangeListener { finoraWindowPrivacy() }
        finoraWindows[root] = listener
        root.viewTreeObserver.addOnWindowFocusChangeListener(listener)
      }
    }
    if (finoraFocusPending) return
    finoraFocusPending = true
    window.decorView.postOnAnimation {
      finoraFocusPending = false
      if (!isDestroyed) {
        val roots = android.view.inspector.WindowInspector.getGlobalWindowViews()
        // WindowManager can deliver the old window's blur before the new
        // dialog's focus. Recheck that short handoff before covering again.
        if (roots.any { it.hasWindowFocus() }) finoraPublishFocus()
        else window.decorView.postDelayed({ finoraPublishFocus() }, 50)
      }
    }
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    if (android.os.Build.VERSION.SDK_INT >= 29) finoraWindowPrivacy()
    else super.onWindowFocusChanged(hasFocus)
  }

  override fun onWindowAttributesChanged(params: android.view.WindowManager.LayoutParams) {
    super.onWindowAttributesChanged(params)
    finoraWindowPrivacy()
  }

  override fun onDestroy() {
    reactHost?.removeReactInstanceEventListener(finoraReactListener)
    finoraContext?.removeExtraWindowEventListener(finoraExtraWindows)
    supportFragmentManager.unregisterFragmentLifecycleCallbacks(finoraFragments)
    for ((root, listener) in finoraWindows) {
      root.viewTreeObserver.removeOnWindowFocusChangeListener(listener)
    }
    finoraWindows.clear()
    super.onDestroy()
  }
`;

/** Preview privacy remains active even when the user allows screen capture. */
module.exports = function withAppPrivacy(config) {
  return withMainActivity(config, mod => {
    if (mod.modResults.language !== 'kt') throw new Error('App privacy requires Kotlin MainActivity.');
    let source = mod.modResults.contents;
    const marker = '// Finora recent-app privacy';
    const onCreate = /(override fun onCreate\([^)]*\)\s*\{[\s\S]*?super\.onCreate\((?:null|savedInstanceState)\);?)/;
    if (!onCreate.test(source)) throw new Error('App privacy could not find MainActivity.onCreate parent call.');
    if (!source.includes(marker)) source = source.replace(onCreate, `$1
    ${marker}
    if (android.os.Build.VERSION.SDK_INT >= 33) {
      setRecentsScreenshotEnabled(false)
    }
    finoraRegisterWindows()`);
    if (!source.includes('// Finora app-window privacy')) {
      const activity = /(class MainActivity\s*:\s*ReactActivity\(\)\s*\{)/;
      if (!activity.test(source) || /override fun (onWindowFocusChanged|onWindowAttributesChanged|onDestroy)\(/.test(source)) {
        throw new Error('App privacy requires the generated MainActivity window callbacks.');
      }
      source = source.replace(activity, `$1\n${windowPrivacy}`);
    }
    mod.modResults.contents = source;
    return mod;
  });
};
