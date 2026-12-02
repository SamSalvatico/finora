# Product: Local API

<!-- impeccable:product-schema 1 -->

## Product Purpose

The local Node API supports the [shared financial product](../../PRODUCT.md). It has no separate financial UI.
The responsive interface belongs to [apps/web](../web/PRODUCT.md).

## Operating Context

The API binds to loopback and owns financial persistence and desktop app access.
Keep Fastify plugins and routes autoloaded, dataset ownership exclusive, and protected requests behind the app session.
Google authorization is separate from the local app PIN.
