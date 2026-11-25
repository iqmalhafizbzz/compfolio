import { fileURLToPath } from "node:url";
import { compfolioConfig } from "@compfolio/lint";

export default compfolioConfig(fileURLToPath(new URL(".", import.meta.url)));
