# Chart library research

Status: library choice confirmed; native integration implemented and verified on the Android emulator.
Date: 2026-12-01.

## Confirmed research brief

- Improve chart appearance, tooltips, touch interaction, and transitions on desktop web and native mobile.
- Consider only open-source or fully free options. The shortlist below uses permissive open-source licenses without a paid feature requirement for the current charts.
- Choose different libraries for web and native mobile when they provide a better experience. Keep chart design and financial meaning consistent.
- Preserve the meaning of saved observations. Use smooth motion for transitions and inspection, rather than curves that suggest unrecorded values.

The user confirmed these criteria and selected Recharts for web and Victory Native for native mobile.

## Baseline before integration

The web app uses React 19.3.1, Vite 8.4.0, and Recharts 3.11.1. Its [report charts](../../apps/web/src/ReportCharts.tsx) show stepped asset history, allocation bars, and signed unrealized profit/loss bars. See [web dependencies](../../apps/web/package.json).

The native app uses Expo 58.1.0, React Native 0.88.1, React 19.3.0, and react-native-svg 15.16.0. Before this integration, custom SVG charts showed an exposure donut and three history series. They included slice navigation, touch inspection, and previous/next-day controls. See the [current chart implementation](../../apps/mobile/src/OverviewCharts.tsx). See [mobile dependencies](../../apps/mobile/package.json).

Web history uses steps. Native history previously connected points with straight segments. The Victory Native integration now uses steps to preserve saved-observation semantics. A visually smooth curve is not a requirement.

Carry forward the [mobile overview requirements](./mobile-overview.md):

- Preserve exact decimal strings for text. Convert to numbers only for chart geometry.
- Preserve unknown-value gaps, observation dates, known subtotals, and negative values.
- Keep allocation percentages unavailable when the financial rules do not permit them.
- Keep exact text values and accessible controls. Gestures cannot be the only way to inspect history.
- Use “tracked financial assets.” Changes in these assets are distinct from investment return.
- Follow the current Signal design in [DESIGN.md](../../DESIGN.md).

Separate web and native UI already matches [ADR 0013](../adr/0013-pnpm-workspaces-and-shared-financial-modules.md). No new financial term was resolved, so the glossary does not need a change.

## Selected libraries

**Keep Recharts on web and use Victory Native on native mobile.** The user confirmed this choice on 2026-12-01 and said Victory Native is built by their company.

Recharts already covers the web chart types and avoids a web migration. Victory Native provides the native chart interaction and animation tools sought in this research. The user's company connection is an additional reason for the selection. Expo integration now builds and runs on the Android emulator; physical-device performance remains unmeasured.

The alternatives below remain as research context. Further library comparisons are not required for this decision.

| Candidate | Platform and license | Fit for this project | Main trade-off |
| --- | --- | --- | --- |
| Recharts | Web; MIT | Existing engine; stepped history, gaps, bars, custom tooltips, configurable animation, responsive sizing, and accessibility features. | A visual upgrade still requires deliberate application styling. |
| Unovis | Web; Apache-2.0 | React composition, CSS-variable themes, update transitions, crosshair, and custom tooltip content. | Requires migration. Mobile-browser touch behavior and keyboard inspection need a trial. |
| Victory Native | Native; MIT | Skia rendering, animated paths, press state, gestures, line/bar and pie/donut building blocks. | More native dependencies and custom work for labels, readouts, and accessible controls. |
| react-native-gifted-charts | Native; MIT | Ready-made line, area, bar, and donut charts with animation, press, pointer, and scrolling options. | Exact Expo compatibility and interaction quality remain unverified. |
| Apache ECharts | Web; Apache-2.0 | Broad chart coverage, Canvas/SVG rendering, zoom, transitions, and mobile pointer snapping. | React lifecycle integration and more configuration; broader than the current requirements. |

License and feature evidence follows for each candidate.

## Candidate evidence

### Recharts: lowest migration cost for web

The Line API supports stepped interpolation, animation settings, and disconnected missing values through `connectNulls={false}`. Tooltip supports hover and click triggers. ResponsiveContainer observes its parent size. Recharts v3 enables its accessibility layer by default, including keyboard interaction. These features support a modern presentation without changing the engine. [Line API](https://recharts.github.io/en-US/api/Line/), [Tooltip API](https://recharts.github.io/en-US/api/Tooltip/), [ResponsiveContainer](https://recharts.github.io/en-US/api/ResponsiveContainer/), [accessibility source](https://github.com/recharts/recharts/blob/main/storybook/stories/API/Accessibility.mdx), [repository and MIT license](https://github.com/recharts/recharts).

shadcn charts provides a styling reference built on Recharts v3. It is not a different rendering engine. [Official chart documentation](https://ui.shadcn.com/docs/components/base/chart).

### Unovis: main web replacement candidate

Unovis provides React components and CSS-variable styling. XYContainer controls update duration. Crosshair supports nearest-value inspection and shared tooltip content. The project uses Apache-2.0. [Repository and license](https://github.com/f5/unovis), [theming](https://unovis.dev/docs/guides/theming/), [XYContainer](https://unovis.dev/docs/containers/XY_Container/), [Crosshair](https://unovis.dev/docs/components/Crosshair/).

Its Line documentation distinguishes broken lines from filled or interpolated missing data. Preserve gaps: `fallbackValue={null}` treats missing values as zero, while `interpolateMissingData` fills gaps. Neither behavior fits unknown asset values. [Line documentation](https://unovis.dev/docs/components/Line/).

The tooltip documentation focuses on hover. That does not establish a good mobile-browser inspection experience. Test touch selection and page scrolling explicitly. Keyboard access to individual observations also needs verification. [Tooltip documentation](https://unovis.dev/docs/components/Tooltip/).

### Victory Native: main native interaction candidate

The current native implementation uses Skia, Reanimated, and Gesture Handler. It exposes press state, animated paths, pan/zoom, and pie/donut building blocks. These are relevant to the existing history and allocation charts. Performance claims in the documentation are not measurements of this app. [Introduction](https://nearform.com/open-source/victory-native/docs/), [gestures](https://nearform.com/open-source/victory-native/docs/cartesian/chart-gestures), [pan/zoom](https://nearform.com/open-source/victory-native/docs/pan-zoom), [line paths](https://nearform.com/open-source/victory-native/docs/cartesian/line/), [package manifest and MIT license declaration](https://raw.githubusercontent.com/FormidableLabs/victory-native-xl/main/lib/package.json).

Current requirements include React 19+, React Native 0.79+ with the New Architecture, Reanimated 4.1.7+, compatible Worklets 0.7+, Gesture Handler 2 or 3, and `react-native-skia` 2.15.5+ within major 2. The current release uses the unscoped Skia package and excludes Skia 3. The selected Expo integration passes native build and emulator checks. Use current instructions when selecting pinned dependencies. [Getting started](https://nearform.com/open-source/victory-native/docs/getting-started/), [Skia migration](https://nearform.com/open-source/victory-native/docs/skia-package-migration).

The gesture tools document coordination with parent scrolling and pan activation thresholds. A trial must verify vertical page scrolling while horizontal chart inspection remains available. [Chart gestures](https://nearform.com/open-source/victory-native/docs/cartesian/chart-gestures), [pan/zoom](https://nearform.com/open-source/victory-native/docs/pan-zoom).

### Gifted Charts: native alternative with more preset behavior

Gifted Charts includes line, area, bar, and pie/donut charts. It offers animation, pointer, press, and horizontal-scroll configuration. Its Expo setup uses react-native-svg and expo-linear-gradient. The app already uses react-native-svg. The MIT license and broad peer ranges support consideration, but do not prove compatibility with Expo 58. [Repository and Expo setup](https://github.com/Abhinandan-Kushwaha/react-native-gifted-charts), [line properties](https://github.com/Abhinandan-Kushwaha/react-native-gifted-charts/blob/master/docs/LineChart/LineChartProps.md), [package manifest and license](https://raw.githubusercontent.com/Abhinandan-Kushwaha/react-native-gifted-charts/master/package.json).

### ECharts: secondary option for broader chart needs

ECharts offers Canvas/SVG rendering, many chart types, and mobile pointer snapping. Integration must handle chart resize and disposal. Its accessibility tools include descriptions and patterns; those features alone do not establish keyboard access to each observation. [Features](https://echarts.apache.org/en/feature.html), [renderer choice](https://echarts.apache.org/handbook/en/best-practices/canvas-vs-svg/), [pointer snapping](https://echarts.apache.org/handbook/en/how-to/interaction/coarse-pointer/), [resize and disposal](https://echarts.apache.org/handbook/en/concepts/chart-size/), [accessibility](https://echarts.apache.org/handbook/en/best-practices/aria/), [repository and Apache-2.0 license](https://github.com/apache/echarts).

The independent `@wuba/react-native-echarts` adapter can render ECharts using native SVG or Skia and reuse chart options. It adds another compatibility dependency. Its README and LICENSE state Apache-2.0, while its manifest declares MIT. Confirm the license files for the exact pinned release if this option advances. [Adapter repository](https://github.com/wuba/react-native-echarts), [Expo troubleshooting](https://wuba.github.io/react-native-echarts/docs/trouble-shooting/troubleshooting), [LICENSE](https://raw.githubusercontent.com/wuba/react-native-echarts/main/LICENSE), [manifest](https://raw.githubusercontent.com/wuba/react-native-echarts/main/package.json).

## Other options reviewed

- **Nivo:** MIT, responsive React charts, SVG/Canvas choices, and react-spring transitions. Credible, but current requirements do not show a clear advantage over the existing Recharts engine. [Official repository](https://github.com/plouc/nivo).
- **visx:** MIT, lower-level React/D3 components. More control also means more chart behavior for the application to own. Animation is an application choice. [Official repository](https://github.com/airbnb/visx).
- **Chart.js:** MIT, responsive Canvas charts with animation. Accessibility needs application-supplied ARIA or fallback content. It does not directly replace native React Native components. [Responsive sizing](https://www.chartjs.org/docs/latest/configuration/responsive.html), [animation](https://www.chartjs.org/docs/latest/configuration/animations.html), [accessibility](https://www.chartjs.org/docs/latest/general/accessibility.html), [repository and license](https://github.com/chartjs/Chart.js).
- **Wagmi Charts:** MIT, native line/candlestick charts with cursors and tooltips. Its chart scope does not cover the current donut and bar requirements. [Official repository](https://github.com/coinjar/react-native-wagmi-charts).
- **Highcharts:** excluded because commercial use requires a paid license. [Official license terms](https://shop.highcharts.com/license-eula).

## Implementation validation

These checks define the acceptance scope. Completed checks and remaining limits are recorded in the [native verification report](../android-verification/victory-native/review.md).

1. Keep the existing Recharts engine for web history, allocation bars, and signed profit/loss bars.
2. Use Victory Native for native history and the exposure donut. Preserve slice navigation and history inspection.
3. Keep colors, typography, labels, observation semantics, and exact textual readouts consistent across platforms.
4. Verify empty, single-point, incomplete, negative, and long-history states. Never connect unknown values or turn them into zero.
5. Check mouse inspection, keyboard access, mobile-browser touch, native tap/drag, and vertical page scrolling. Retain accessible previous/next-day controls and slice text links.
6. Check reduced motion, large text, light/dark themes, and native TalkBack behavior.
7. Verify stable peer versions against the actual Expo setup. Use exact direct versions and the existing pnpm lockfile policy.
8. Measure build size, initial rendering, and interaction on target devices. Compare representative 1Y and All histories. Label synthetic stress data separately from actual app data.

The initial research did not install packages. The selected native integration is now implemented; see the [verification results and screenshots](../android-verification/victory-native/review.md). Physical-device performance, motion timing, and an actual TalkBack session remain unverified. Research references can change after this date.

This library choice keeps the existing web and native UI boundaries. It does not currently require a separate ADR. Record an ADR if integration introduces a substantial, non-obvious architectural trade-off.
