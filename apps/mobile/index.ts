import { registerRootComponent } from "expo";
if (process.env.EXPO_PUBLIC_DRIVE_PROBE === "1") {
  registerRootComponent(require("./src/drive-probe").default);
} else if (process.env.EXPO_PUBLIC_NATIVE_CHECKS === "1") {
  registerRootComponent(require("./src/native-checks").default);
} else {
  registerRootComponent(require("./App").default);
}
