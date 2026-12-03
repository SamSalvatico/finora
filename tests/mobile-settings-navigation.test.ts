import assert from 'node:assert/strict';
import { readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { scheduleAutomaticSync } from '../packages/sync/src/automatic.ts';
import * as syncPresentation from '../packages/sync/src/presentation.ts';

const appFile = new URL('../apps/mobile/App.tsx', import.meta.url);
const mobileRequire = createRequire(appFile);
const expoRequire = createRequire(realpathSync(mobileRequire.resolve('expo/package.json')));
const React = mobileRequire('react');
const { act, create } = mobileRequire('react-test-renderer');
const { transformSync } = expoRequire('@babel/core');
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

test('phone Settings leads to Drive sync and file transfer and supports Back', async () => {
  let hardwareBack: (() => boolean) | undefined;
  let automaticSync = true;
  const sync = {
    status: () => ({ phase: 'not-connected', blocked: false, automaticSync }),
    setAutomaticSync: (enabled: boolean) => { automaticSync = enabled; },
    isSignedIn: () => false,
    recoveryCopies: () => [],
  };
  const modules: Record<string, unknown> = {
    react: React,
    'react/jsx-runtime': mobileRequire('react/jsx-runtime'),
    'react-native': {
      AppState: { currentState: 'active' },
      BackHandler: { addEventListener: (_event: string, handler: () => boolean) => {
        hardwareBack = handler;
        return { remove() { hardwareBack = undefined; } };
      } },
      Image: 'Image', StatusBar: 'StatusBar', View: 'View',
      useColorScheme: () => 'light', useWindowDimensions: () => ({ width: 360 }),
    },
    'react-native-paper': {
      Appbar: { Header: 'Header', Content: 'HeaderTitle', BackAction: 'BackAction' },
      BottomNavigation: { Bar: 'BottomBar' },
      List: { Item: (props: any) => React.createElement('ListItem', props, props.right?.({})), Icon: 'ListIcon' },
      Button: 'Button', Checkbox: { Item: 'CheckboxItem' },
      Divider: 'Divider', PaperProvider: 'PaperProvider', Text: 'Text', Switch: 'Switch',
      useTheme: () => ({ colors: { background: '#fff', primaryContainer: '#ddd' } }),
    },
    'react-native-safe-area-context': {
      SafeAreaProvider: 'SafeAreaProvider', useSafeAreaInsets: () => ({ top: 0, bottom: 0 }),
    },
    'react-native-gesture-handler': { GestureHandlerRootView: 'GestureHandlerRootView' },
    '@expo/vector-icons/MaterialCommunityIcons': 'Icon',
    '@financial-life/sync/automatic': { scheduleAutomaticSync },
    '@financial-life/sync/presentation': syncPresentation,
    './src/storage': { readConfiguration: () => ({}) },
    './src/sync/runtime': {
      openCompanionDatabase: () => ({}), mobileSync: () => sync,
    },
    './src/components': { Page: 'Page', Section: 'Section', Notice: 'Notice', styles: { grow: { flex: 1 } } },
    './src/theme': { ledgerTheme: () => ({}), signal: { graphite: '#20232B', navigationText: '#CDD1DA' } },
    './src/AppUnlock': { AppUnlock: 'AppUnlock', useAppUnlock: () => ({ enabled: true, covered: false }) },
    './src/transfer': { pruneStagedExports() {} },
    './src/screens/Overview': { Overview: 'Overview' },
    './src/screens/Records': {}, './src/screens/Prices': {},
    './src/screens/Transfer': { Transfer: 'TransferScreen' }, './src/screens/Editor': {},
    './assets/brand/vault-in-time-symbol-graphite.png': 1,
  };
  function load(file: URL): any {
    const { code } = transformSync(readFileSync(file, 'utf8'), {
      filename: file.pathname, configFile: false, babelrc: false,
      presets: [expoRequire.resolve('@babel/preset-typescript')],
      plugins: [[expoRequire.resolve('@babel/plugin-transform-react-jsx'), { runtime: 'automatic' }],
        expoRequire.resolve('@babel/plugin-transform-modules-commonjs')],
    });
    const exports: any = {};
    new Function('require', 'exports', code)((name: string) => {
      if (name === './src/screens/Settings') return load(new URL('./src/screens/Settings.tsx', appFile));
      const aliases: Record<string, string> = {
        '../components': './src/components', '../AppUnlock': './src/AppUnlock',
        '../sync/runtime': './src/sync/runtime', '../transfer': './src/transfer',
      };
      const dependency = aliases[name] ?? name;
      assert.ok(dependency in modules, `Unexpected dependency: ${name}`);
      return modules[dependency];
    }, exports);
    return exports;
  }

  const syncScreen = load(new URL('./src/screens/Sync.tsx', appFile));
  modules['./src/screens/Sync'] = syncScreen;
  let tree: any;
  await act(async () => { tree = create(React.createElement(load(appFile).default)); });
  try {
    const bar = tree.root.findByType('BottomBar');
    const routes: { key: string; title: string }[] = bar.props.navigationState.routes;
    assert.deepEqual(routes.map(route => route.title), ['Overview', 'Records', 'Prices', 'Settings']);
    const route = routes.find(tab => tab.key === 'settings');
    assert.ok(route);
    const title = () => tree.root.findByType('HeaderTitle').props.title;
    const row = (label: string) => tree.root.findAllByType('ListItem').find((item: any) => item.props.title === label);
    const setting = (label: string) => tree.root.findAllByType('Switch').find((item: any) => item.props.accessibilityLabel === label);

    await act(async () => { bar.props.onTabPress({ route }); });

    assert.equal(tree.root.findAllByType('Header').length, 0);
    assert.ok(setting('App unlock'));

    await act(async () => { row('Google Drive sync').props.onPress(); });
    assert.equal(title(), 'Google Drive sync');
    assert.ok(tree.root.findByType(syncScreen.Sync).parent.props.style.every((style: { display?: string } | undefined) => style?.display !== 'none'));
    assert.equal(setting('Automatic sync').props.value, true);
    await act(async () => { setting('Automatic sync').props.onValueChange(false); });
    assert.equal(setting('Automatic sync').props.value, false);
    const active = tree.root.findByType('BottomBar').props.navigationState;
    assert.equal(active.routes[active.index].key, 'settings');
    await act(async () => assert.equal(hardwareBack?.(), true));
    assert.ok(setting('App unlock'));

    await act(async () => { row('Import & export').props.onPress(); });
    assert.equal(title(), 'Import & export');
    assert.equal(tree.root.findAllByType('TransferScreen').length, 1);
    await act(async () => { tree.root.findByType('BackAction').props.onPress(); });
    assert.ok(setting('App unlock'));

    await act(async () => { bar.props.onTabPress({ route: routes[0] }); });
    assert.equal(tree.root.findAllByType('Header').length, 0);
    await act(async () => { tree.root.findByType('Overview').props.onOpenSync(); });
    assert.equal(title(), 'Google Drive sync');
    assert.equal(setting('Automatic sync').props.value, false);
    await act(async () => { setting('Automatic sync').props.onValueChange(true); });
    assert.equal(setting('Automatic sync').props.value, true);
  } finally {
    await act(async () => tree.unmount());
  }
});
