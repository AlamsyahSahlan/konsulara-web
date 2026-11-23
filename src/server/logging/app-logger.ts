import "server-only";

import { resolveLogLevel, createLogger } from "./logger";

export const appLogger = createLogger({ level: resolveLogLevel(process.env.LOG_LEVEL) });
