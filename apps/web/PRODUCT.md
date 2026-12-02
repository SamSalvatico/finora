# Product: Web

<!-- impeccable:product-schema 1 -->

## Platform

web

## Product Purpose

This workspace provides the responsive browser interface for the [shared financial product](../../PRODUCT.md).
Shared users, terminology, capabilities, and product principles are recorded there.

## Operating Context

The browser connects to the local loopback API. The macOS launcher opens this same browser interface.
One owner manages the local financial dataset. The API verifies the device PIN and protects financial requests.
Google sign-in is optional for Drive sync and does not establish app access.

## Capabilities and Constraints

Keep the existing financial destinations, keyboard entry, covered drafts, and explicit confirmation for sensitive actions.
A browser session is shared by tabs at the same origin. Accepted work may finish after lock; interrupted writes are not replayed automatically.
Stored files rely on OS permissions and disk encryption.

## Evidence on Hand

[App access](../../docs/desktop-app-unlock.md) records the current access boundary.
[DESIGN.md](../../DESIGN.md) records the shared Signal design; `src/styles.css` implements the web tokens.
