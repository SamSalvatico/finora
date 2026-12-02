# Product: macOS Launcher

<!-- impeccable:product-schema 1 -->

## Product Purpose

The Swift macOS launcher starts the API and opens the [web interface](../web/PRODUCT.md) for the [shared financial product](../../PRODUCT.md).
The financial interface is browser-based; this workspace does not implement a separate native financial screen.

## Operating Context

The launcher owns server lifetime and authorizes local PIN setup and recovery.
Keep capabilities private and preserve the financial dataset during shutdown and recovery.
[macOS distribution](../../docs/macos-distribution.md) records packaging and release constraints.
