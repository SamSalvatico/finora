import { DomainError, assetTypes as supportedAssetTypes, exposureLabels } from "../shared/contracts.ts";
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
import { previewImport, commitImport } from "./imports.ts";
import { fetchPrices, eodhdProvider, reviewPrices, commitPrices } from "./eodhd.ts";
import type { ImportReviewRequest, ImportCommitRequest } from "../shared/imports.ts";
import { holdingsAt, wealthSeries, comparePeriod, historyRange } from "./reports.ts";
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
    holdsCash: { type: "boolean" },
  },
  instruments: {
    name: text,
    isin: { anyOf: [text, { type: "null" }] },
    assetType: { type: "string", enum: supportedAssetTypes },
    exposure: { type: "string", enum: Object.keys(exposureLabels) },
    quotation: { type: "string", enum: ["per-unit", "percentage"] },
    defaultBrokerId: { anyOf: [text, { type: "null" }] },
    market: { anyOf: [text, { type: "null" }] },
    eodhdTicker: { anyOf: [text, { type: "null" }] },
    eodhdExchange: { anyOf: [text, { type: "null" }] },
    eodhdQuotationConfirmed: { type: "boolean" },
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
const importProperties = {
  kind: { type: "string", enum: ["accounts", "instruments", "cash", "transactions", "prices"] },
  csv: { type: "string" },
  choices: { type: "object", maxProperties: 300, additionalProperties: { type: "string", enum: ["keep", "skip"] } },
};
const importSchema = (commit: boolean) => ({
  type: "object", properties: { ...importProperties, ...(commit ? { importId: text, reviewToken: text } : {}) },
  required: commit ? ["kind", "csv", "importId", "reviewToken"] : ["kind", "csv"], additionalProperties: false,
});
export function registerRoutes(app: FastifyInstance, db: Database.Database) {
  app.get("/api/eodhd/status", async () => ({ configured: !!process.env.EODHD_API_KEY }));
  const selectedBody = { type: "object", properties: { date: day, ids: { type: "array", minItems: 1, maxItems: 300, uniqueItems: true, items: text } }, required: ["date", "ids"], additionalProperties: false };
  app.post("/api/eodhd/fetch", { schema: { body: selectedBody } }, async request => {
    const {date,ids} = request.body as {date:string;ids:string[]};
    const key = process.env.EODHD_API_KEY ?? "";
    const gap = Number(process.env.EODHD_MIN_PRICE_DATE_GAP_DAYS ?? "7");
    return fetchPrices(db,ids,date,gap,(ticker,exchange,day) => eodhdProvider(key,ticker,exchange,day));
  });
  app.post("/api/eodhd/review", { schema: { body: selectedBody } }, async request => {
    const {date,ids} = request.body as {date:string;ids:string[]}; return reviewPrices(db,date,ids);
  });
  app.post("/api/eodhd/commit", { schema: { body: { ...selectedBody, properties: { ...selectedBody.properties, token:text, saveId:text }, required: ["date","ids","token","saveId"] } } }, async request => {
    const {date,ids,token,saveId} = request.body as {date:string;ids:string[];token:string;saveId:string}; return commitPrices(db,date,ids,token,saveId);
  });

  app.post("/api/imports/preview", { schema: { body: importSchema(false) } }, async request => previewImport(db, request.body as ImportReviewRequest));
  app.post("/api/imports", { schema: { body: importSchema(true) } }, async (request, reply) => reply.code(201).send(commitImport(db, request.body as ImportCommitRequest)));

  for (const kind of ["holdings", "wealth", "comparison", "history"] as const)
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
          (value) => !supportedAssetTypes.includes(value as AssetType),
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
      if (kind === "history") return historyRange(db, filter);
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
