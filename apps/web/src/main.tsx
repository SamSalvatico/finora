import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { AppUnlock } from "./AppUnlock.tsx";
createRoot(document.getElementById("root")!).render(<AppUnlock><App /></AppUnlock>);
