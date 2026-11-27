import { DomainError } from "../shared/contracts.ts";
import type { FastifyInstance } from "fastify";
import type Database from "better-sqlite3";
import type {
  BatchRequest,
  EntryKind,
  ReportFilter,
  AssetType,
} from "../shared/contracts.ts";
import {
  createMetadata,
  listRecords,
  mutateRecord,
  reorder,
  saveBatch,
  validateBatch,
} from "./records.ts";
import type { Collection } from "./records.ts";
import { holdingsAt, wealthSeries, comparePeriod } from "./reports.ts";
const text = { type: "string", minLength: 1, maxLength: 1000 };
const decimal = {
  type: "string",
  pattern: "^-?\\d+(?:\\.\\d+)?$",
  maxLength: 1000,
};
const day = { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" };
const nullableDay = { anyOf: [day, { type: "null" }] };
const fields = {
  accounts: {
    name: text,
    institution: text,
    kind: { enum: ["bank", "broker"], type: "string" },
    trackingStart: nullableDay,
    trackingEnd: nullableDay,
  },
  instruments: {
    name: text,
    isin: { anyOf: [text, { type: "null" }] },
    assetType: { type: "string", enum: ["etf", "bond", "certificate", "fund"] },
    quotation: { type: "string", enum: ["per-unit", "percentage"] },
  },
  transactions: {
    date: day,
    accountId: text,
    instrumentId: text,
    action: { type: "string", enum: ["buy", "sell", "redemption"] },
    quantity: decimal,
    quote: decimal,
    fee: decimal,
    actualTotal: { anyOf: [decimal, { type: "null" }] },
    note: { type: "string", maxLength: 10000 },
    transactionRef: { anyOf: [{ type: "string", maxLength: 1000 }, { type: "null" }] },
  },
  prices: { date: day, instrumentId: text, quote: decimal },
  cash: { date: day, accountId: text, balance: decimal },
};
const required = {
  accounts: ["name", "institution", "kind"],
  instruments: ["name", "assetType", "quotation"],
  transactions: [
    "date",
    "accountId",
    "instrumentId",
    "action",
    "quantity",
    "quote",
    "fee",
  ],
  prices: ["date", "instrumentId", "quote"],
  cash: ["date", "accountId", "balance"],
};
function rowSchema(kind: Collection, patch = false) {
  return {
    type: "object",
    properties: fields[kind],
    required: patch ? [] : required[kind],
    additionalProperties: false,
    minProperties: 1,
  };
}
const batchSchema = {
  type: "object",
  properties: {
    kind: { type: "string", enum: ["transactions", "prices", "cash"] },
    rows: { type: "array", minItems: 1, items: { type: "object" } },
    acknowledgedDuplicateKeys: { type: "array", items: text },
  },
  required: ["kind", "rows"],
  additionalProperties: false,
  allOf: (["transactions", "prices", "cash"] as const).map((kind) => ({
    if: { properties: { kind: { const: kind } } },
    then: { properties: { rows: { type: "array", items: rowSchema(kind) } } },
  })),
};
export function registerRoutes(app: FastifyInstance, db: Database.Database) {
  for (const kind of ["holdings", "wealth", "comparison"] as const)
    app.get("/api/reports/" + kind, async (request) => {
      const params = new URLSearchParams(request.url.split("?")[1] || "");
      const array = (key: string) =>
        params
          .getAll(key)
          .flatMap((value) => value.split(","))
          .filter(Boolean);
      const assetTypes = array("assetTypes");
      if (
        assetTypes.some(
          (value) => !["etf", "bond", "certificate", "fund"].includes(value),
        )
      )
        throw new DomainError("Unknown asset type");
      if (
        params.has("includeCash") &&
        !["true", "false"].includes(params.get("includeCash")!)
      )
        throw new DomainError("includeCash must be true or false");
      const filter: ReportFilter = {
        accountIds: array("accountIds"),
        assetTypes: assetTypes as AssetType[],
        includeCash: params.get("includeCash") !== "false",
      };
      return kind === "holdings"
        ? holdingsAt(db, params.get("date") || "", filter)
        : kind === "wealth"
          ? wealthSeries(
              db,
              params.get("from") || "",
              params.get("to") || "",
              filter,
            )
          : comparePeriod(
              db,
              params.get("from") || "",
              params.get("to") || "",
              filter,
            );
    });
  for (const kind of [
    "accounts",
    "instruments",
    "transactions",
    "prices",
    "cash",
  ] as const) {
    const path = "/api/" + kind;
    app.get(path, async (request) => {
      const query = request.query as Record<string, string>;
      return listRecords(db, kind).filter(
        (row) =>
          (!query.from || !("date" in row) || row.date >= query.from) &&
          (!query.to || !("date" in row) || row.date <= query.to) &&
          (!query.accountId ||
            !("accountId" in row) ||
            row.accountId === query.accountId) &&
          (!query.instrumentId ||
            !("instrumentId" in row) ||
            row.instrumentId === query.instrumentId),
      );
    });
    app.post(
      path,
      { schema: { body: rowSchema(kind) } },
      async (request, reply) => {
        const body = request.body as Record<string, unknown>;
        const record =
          kind === "accounts" || kind === "instruments"
            ? createMetadata(db, kind, body)
            : saveBatch(db, { kind, rows: [body as any] }, false).records[0];
        return reply.code(201).send(record);
      },
    );
    const suffix =
      kind === "prices"
        ? "/:instrumentId/:date"
        : kind === "cash"
          ? "/:accountId/:date"
          : "/:id";
    const keys = (params: Record<string, string>) =>
      kind === "prices"
        ? [params.instrumentId, params.date]
        : kind === "cash"
          ? [params.accountId, params.date]
          : [params.id];
    app.patch(
      path + suffix,
      { schema: { body: rowSchema(kind, true) } },
      async (request) =>
        mutateRecord(
          db,
          kind,
          keys(request.params as Record<string, string>),
          request.body as Record<string, unknown>,
        ),
    );
    app.delete(path + suffix, async (request, reply) => {
      mutateRecord(db, kind, keys(request.params as Record<string, string>));
      return reply.code(204).send();
    });
  }
  app.post(
    "/api/batches/preview",
    { schema: { body: batchSchema } },
    async (request) => validateBatch(db, request.body as BatchRequest),
  );
  app.post(
    "/api/batches",
    { schema: { body: batchSchema } },
    async (request, reply) =>
      reply.code(201).send(saveBatch(db, request.body as BatchRequest)),
  );
  app.put(
    "/api/transactions/order",
    {
      schema: {
        body: {
          type: "object",
          properties: {
            accountId: text,
            instrumentId: text,
            date: day,
            transactionIds: { type: "array", items: text },
          },
          required: ["accountId", "instrumentId", "date", "transactionIds"],
          additionalProperties: false,
        },
      },
    },
    async (request) =>
      reorder(db, request.body as Parameters<typeof reorder>[1]),
  );
}
