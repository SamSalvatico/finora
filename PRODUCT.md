# Financial Life

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

A person who manages their own finances. The user finds records, compares values, and maintains accurate financial data.

## Product Purpose

Track investment history and cash balances across bank and broker accounts. Help the user inspect historical holdings and understand changes in tracked financial assets.

## Workspace Scope

This record holds shared product facts. UI platform context belongs to [web](apps/web/PRODUCT.md) and [Android](apps/mobile/PRODUCT.md).
The API, macOS launcher, and shared packages support these apps. They are not separate UI projects for Impeccable.

## Operating Context

The current product includes a local browser application and a native Android companion. The user enters, imports, reviews, and corrects financial records.
The native companion keeps records available offline. Sync connects configured replicas; conflicts can require a user decision.

## Capabilities and Constraints

- Investment transactions reconstruct holdings. Cash balance snapshots remain independent of those transactions.
- Optional transaction-linked cash adjustments calculate cash from snapshots without changing the snapshots.
- Web retains its existing financial and data destinations. Native provides Overview, Records, Prices, Transfer, and Sync.
- Local data has one owner. Google sign-in is optional for Drive sync and does not unlock the app.
- Desktop app access uses an API-verified device PIN. Android retains its operating-system unlock.
- The reporting currency is EUR.
- Wealth change and investment return have different meanings. Use the definitions in [GLOSSARY.md](GLOSSARY.md).
- Repeated record entry and accurate financial comparisons are core tasks.

## Product Principles

- Make financial records easy to find and compare.
- Keep filtering and sorting rules consistent across tables.
- Keep table-specific columns and record actions where they serve the task.

## Evidence on Hand

The current implementation and [Finora guides](docs/README.md) describe existing capabilities. [DESIGN.md](DESIGN.md) records the current interface patterns.

The audience and table consistency goals were confirmed during the filtering and sorting design interview on 2026-11-29. Other product facts above describe the existing repository.
