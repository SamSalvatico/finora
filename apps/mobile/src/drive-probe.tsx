import { fetch as nativeFetch } from "expo/fetch";
import { useEffect, useRef, useState } from "react";
import { StatusBar, useColorScheme, View } from "react-native";
import { Appbar, Button, PaperProvider, Text } from "react-native-paper";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import * as Picker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as SecureStore from "expo-secure-store";
import {
  GoogleOneTapSignIn,
  isSuccessResponse,
} from "react-native-nitro-google-signin";
import { createDrive, DRIVE_SCOPE } from "@financial-life/sync/drive";
import { freezeEnvelope } from "@financial-life/sync/pending";
import { verifyDriveToken } from "@financial-life/sync/scopes";
import { seal, unseal, parseRecoverySecret } from "@financial-life/sync/crypto";
import { makeBatch, canonical } from "@financial-life/sync/protocol";
import { nativeCrypto } from "./drive-crypto";
import { fileEnvelopeStore, freezeProbeReply } from "./drive-pending";
import fixture from "./drive-crypto-fixture.json";
import { Page, Notice, Section } from "./components";
import { ledgerTheme } from "./theme";
const pendingReplies = fileEnvelopeStore(
  (name) => new File(Paths.document, name),
);
type Descriptor = {
  version: 1;
  webClientId: string;
  datasetId: string;
  generationId: string;
  folderId: string;
  challengeId: string;
  replyId: string;
  challenge: string;
  secret: string;
};
function descriptor(raw: unknown): Descriptor {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw new Error("Choose the desktop probe.json file");
  const d = raw as Descriptor;
  if (
    d.version !== 1 ||
    !/^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(
      d.webClientId ?? "",
    )
  )
    throw new Error("The probe file needs a valid Web OAuth client ID");
  for (const field of [
    "datasetId",
    "generationId",
    "folderId",
    "challengeId",
    "replyId",
    "challenge",
  ] as const)
    if (typeof d[field] !== "string" || !d[field] || d[field].length > 200)
      throw new Error("Invalid probe identity");
  for (const field of ["folderId", "challengeId", "replyId"] as const)
    if (!/^[a-zA-Z0-9_-]{1,200}$/.test(d[field]))
      throw new Error("Invalid Drive file ID");
  parseRecoverySecret(d.secret);
  return d;
}
function Probe() {
  const [local, setLocal] = useState("Checking native encryption…"),
    [d, setDescriptor] = useState<Descriptor | null>(null),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const running = useRef(false),
    insets = useSafeAreaInsets();
  useEffect(() => {
    (async () => {
      const key = parseRecoverySecret(fixture.secret),
        batch = await unseal(
          nativeCrypto,
          key,
          fixture.envelope,
          fixture.batch,
        );
      if (canonical(batch) !== canonical(fixture.batch))
        throw new Error("Node/native plaintext differs");
      const previous = await SecureStore.getItemAsync(
        "financial-life-drive-probe-test-key",
      );
      if (previous !== null && previous !== fixture.secret)
        throw new Error("Stored test key differs");
      await SecureStore.setItemAsync(
        "financial-life-drive-probe-test-key",
        fixture.secret,
      );
      const encrypted = await seal(nativeCrypto, key, batch);
      const retained = await pendingReplies.read(batch.id);
      const pending = await freezeEnvelope(
        nativeCrypto,
        key,
        batch,
        pendingReplies,
      );
      if (retained !== null && canonical(pending) !== retained)
        throw new Error("Stored test reply changed across restart");
      console.log(
        "FL_DRIVE_CHECK Pending encrypted reply write/read passed; " +
          (retained === null
            ? "restart to verify persistence"
            : "exact encrypted bytes persisted across restart"),
      );
      // Reproduce the old empty-file failure with a separate, public fictional batch.
      const legacy = makeBatch(
        { datasetId: "native-legacy-file-check", generationId: "fictional" },
        [],
        [],
      );
      const legacyFile = new File(
        Paths.document,
        "drive-probe-" + legacy.id + ".json",
      );
      if (!legacyFile.exists && !pendingReplies.needsRecovery(legacy.id))
        legacyFile.create();
      await freezeProbeReply(
        nativeCrypto,
        key,
        legacy,
        pendingReplies,
        async () => null,
      );
      console.log(
        "FL_DRIVE_CHECK Empty legacy reply quarantine/recovery passed",
      );
      console.log("FL_DRIVE_CRYPTO " + JSON.stringify(encrypted));
      console.log(
        "FL_DRIVE_CHECK AES256GCM Node→Android decryption passed; " +
          (previous
            ? "SecureStore persisted across restart"
            : "SecureStore written; restart to verify persistence"),
      );
      setLocal(
        "Native AES-GCM and reply storage passed. " +
          (previous
            ? "SecureStore survived restart."
            : "Restart this probe to check SecureStore persistence."),
      );
    })().catch(() =>
      setLocal(
        "Local encryption or reply storage check failed. Rebuild or contact the developer before connecting Drive.",
      ),
    );
  }, []);
  async function run(operation: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await operation();
    } catch (e) {
      const value = e as { code?: string; message?: string };
      setError(
        value.message ??
          "Verification failed. Retry without changing the desktop descriptor.",
      );
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return (
    <View style={{ flex: 1, paddingBottom: insets.bottom }}>
      <Appbar.Header>
        <Appbar.Content title="Drive verification" />
      </Appbar.Header>
      <Page>
        <Text variant="headlineSmall">Connect the test folder</Text>
        <Notice>
          This separate verification app uses fictional data. It cannot read or
          replace your Financial Life records.
        </Notice>
        <Section title="Local checks">
          <Text accessibilityLiveRegion="polite">{local}</Text>
        </Section>
        <Section title="Desktop challenge">
          <Text>
            Run the Google setup wizard, then run pnpm drive:probe init on
            desktop. Copy .drive/probe.json to this phone.
          </Text>
          <Button
            mode="outlined"
            disabled={busy}
            contentStyle={{ minHeight: 48 }}
            onPress={() =>
              run(async () => {
                const result = await Picker.getDocumentAsync({
                  type: "*/*",
                  copyToCacheDirectory: true,
                });
                if (result.canceled) return;
                const file = new File(result.assets[0].uri);
                try {
                  if (file.size > 64000)
                    throw new Error("The desktop probe file is too large");
                  setDescriptor(descriptor(JSON.parse(await file.text())));
                } finally {
                  file.delete();
                }
              })
            }
          >
            Choose desktop probe file
          </Button>
          {d && (
            <Text>
              Test folder selected. Use the same Google account on both devices.
            </Text>
          )}
        </Section>
        <Button
          mode="contained"
          disabled={busy || !d}
          loading={busy}
          contentStyle={{ minHeight: 48 }}
          onPress={() =>
            run(async () => {
              const chosen = d!;
              GoogleOneTapSignIn.configure({
                webClientId: chosen.webClientId,
                scopes: [DRIVE_SCOPE],
                offlineAccess: false,
              });
              await GoogleOneTapSignIn.checkPlayServices();
              const signIn = await GoogleOneTapSignIn.presentExplicitSignIn();
              if (!isSuccessResponse(signIn)) {
                setMessage("Sign-in cancelled. No test files changed.");
                return;
              }
              const grant = await GoogleOneTapSignIn.requestScopes([
                DRIVE_SCOPE,
              ]);
              if (!grant.accessToken)
                throw new Error("Drive consent was cancelled");
              await GoogleOneTapSignIn.clearCachedAccessToken(
                grant.accessToken,
              );
              const verified = new Set<string>();
              const drive = createDrive(async () => {
                const tokens = await GoogleOneTapSignIn.getTokens();
                if (!verified.has(tokens.accessToken)) {
                  await verifyDriveToken(tokens.accessToken, nativeFetch);
                  verified.add(tokens.accessToken);
                }
                return tokens.accessToken;
              }, nativeFetch);
              const files = await drive.list(chosen.folderId);
              if (!files.some((file) => file.id === chosen.challengeId))
                throw new Error(
                  "Desktop challenge is not visible with drive.file. Check the Google account and Cloud project.",
                );
              const key = parseRecoverySecret(chosen.secret),
                batch = await unseal(
                  nativeCrypto,
                  key,
                  JSON.parse(await drive.read(chosen.challengeId)),
                  chosen,
                );
              const row = batch.changes[0]?.rows?.[0];
              if (
                batch.changes.length !== 1 ||
                row?.id !== "authorization-probe" ||
                row.name !== chosen.challenge
              )
                throw new Error("Desktop challenge did not match");
              const reply = makeBatch(
                chosen,
                [batch.id],
                [
                  {
                    table: "accounts",
                    key: ["authorization-probe"],
                    rows: [{ ...row, institution: "Android verified" }],
                  },
                ],
              );
              const encrypted = await freezeProbeReply(
                nativeCrypto,
                key,
                reply,
                pendingReplies,
                () => drive.readOptional(chosen.replyId),
              );
              await drive.createImmutable(
                chosen.replyId,
                chosen.folderId,
                "android-reply.flsync",
                canonical(encrypted),
              );
              setMessage(
                "Android read/decrypted the desktop challenge and wrote an encrypted reply. Run pnpm drive:probe verify on desktop.",
              );
            })
          }
        >
          Sign in and verify Drive access
        </Button>
        <Button
          mode="outlined"
          disabled={busy}
          contentStyle={{ minHeight: 48 }}
          onPress={() =>
            run(async () => {
              await GoogleOneTapSignIn.signOut();
              setMessage(
                "Signed out. The test folder and financial records were not changed.",
              );
            })
          }
        >
          Sign out of the probe
        </Button>
        {!!message && <Text accessibilityLiveRegion="polite">{message}</Text>}
        {!!error && <Notice error>{error}</Notice>}
      </Page>
    </View>
  );
}
export default function DriveProbe() {
  const dark = useColorScheme() === "dark";
  return (
    <SafeAreaProvider>
      <PaperProvider theme={ledgerTheme(dark)}>
        <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
        <Probe />
      </PaperProvider>
    </SafeAreaProvider>
  );
}
