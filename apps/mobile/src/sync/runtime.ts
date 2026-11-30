import { fetch as nativeFetch } from "expo/fetch";
import * as SecureStore from "expo-secure-store";
import {
  GoogleOneTapSignIn,
  isSuccessResponse,
} from "react-native-nitro-google-signin";
import type { Database } from "@financial-life/data/database";
import { createCoordinator } from "@financial-life/sync/coordinator";
import { createDrive } from "@financial-life/sync/drive";
import { createSecureKeys } from "@financial-life/sync/secure-keys";
import { verifyDriveToken } from "@financial-life/sync/scopes";
import { withSyncExchange } from "@financial-life/sync/access";
import { nativeCrypto } from "../drive-crypto";
import { backups, readConfiguration, openLocalDatabase } from "../storage";
import { createMobileAuthorization } from "./authorization";
const scope = "https://www.googleapis.com/auth/drive.file";
const instances = new WeakMap<Database, ReturnType<typeof buildMobileSync>>();
function buildMobileSync(db: Database) {
  const secureOptions = {
    keychainService: "app.financiallife.companion.sync",
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  };
  const vault = {
    async get(id: string) {
      try {
        return await SecureStore.getItemAsync(id, secureOptions);
      } catch {
        throw new Error(
          "Could not read Android secure storage. Restore the recovery secret or retry.",
        );
      }
    },
    async set(id: string, value: string) {
      try {
        await SecureStore.setItemAsync(id, value, secureOptions);
      } catch {
        throw new Error(
          "Android secure storage could not retain the recovery secret.",
        );
      }
    },
    async delete(id: string) {
      try {
        await SecureStore.deleteItemAsync(id, secureOptions);
      } catch {
        throw new Error(
          "Could not remove the unused key from Android secure storage.",
        );
      }
    },
  };
  const auth = createMobileAuthorization({
    provider: {
      configure: (webClientId) =>
        GoogleOneTapSignIn.configure({
          webClientId,
          scopes: [scope],
          offlineAccess: false,
        }),
      signIn: async () => {
        await GoogleOneTapSignIn.checkPlayServices();
        return isSuccessResponse(
          await GoogleOneTapSignIn.presentExplicitSignIn(),
        );
      },
      requestAccess: async () =>
        (await GoogleOneTapSignIn.requestScopes([scope])).accessToken ?? null,
      accessToken: async () =>
        (await GoogleOneTapSignIn.getTokens()).accessToken,
      signOut: async () => {
        await GoogleOneTapSignIn.signOut();
      },
    },
    verify: (token) => verifyDriveToken(token, nativeFetch),
    onAccessFailure: () => core.authorizationFailed(),
  });
  const core = createCoordinator({
    db,
    crypto: nativeCrypto,
    keys: createSecureKeys(vault),
    backups,
    configuration: readConfiguration(db),
    drive: createDrive(auth.accessToken, nativeFetch),
    webClientId: "",
  });
  const client = (raw: unknown = core.connection()) => {
    if (
      !raw ||
      typeof raw !== "object" ||
      !("webClientId" in raw) ||
      typeof raw.webClientId !== "string"
    )
      throw new Error("Choose a desktop sync connection first");
    return raw.webClientId;
  };
  const exchange = <T>(
    operation: () => Promise<T>,
    raw: unknown = core.connection(),
  ) => withSyncExchange(db, () => auth.withAccess(client(raw), operation));
  const {
    prepareEnrollment: _prepare,
    confirmEnrollment: _confirm,
    ...replica
  } = core;
  return {
    ...replica,
    signIn: (webClientId?: string) => auth.signIn(webClientId ?? client()),
    signOut: auth.signOut,
    previewJoin: (connection: unknown, secret: string) =>
      exchange(() => core.previewJoin(connection, secret), connection),
    confirmJoin: (token: string, confirmed: boolean) =>
      exchange(
        () => core.confirmJoin(token, confirmed),
        core.connection(token) ?? null,
      ),
    syncNow: () => exchange(core.syncNow),
    prepareReplacement: (source: string) =>
      exchange(() => core.prepareReplacement(source)),
    publishReplacement: (token: string, confirmed: boolean) =>
      exchange(() => core.publishReplacement(token, confirmed)),
    resolve: (token: string, changes: unknown) =>
      withSyncExchange(db, () => core.resolve(token, changes)),
  };
}
export function mobileSync(db: Database) {
  let sync = instances.get(db);
  if (!sync) {
    sync = buildMobileSync(db);
    instances.set(db, sync);
  }
  return sync;
}
export function openCompanionDatabase() {
  const db = openLocalDatabase("financial-life.sqlite");
  mobileSync(db);
  return db;
}
export type MobileSync = ReturnType<typeof mobileSync>;
