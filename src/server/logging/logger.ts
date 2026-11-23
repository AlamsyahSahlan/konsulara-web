import "server-only";

export type LogLevel = "debug" | "info" | "warn" | "error";

export type LogSink = (line: string, level: LogLevel) => void;

const LEVEL_RANK: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

const SENSITIVE_KEY =
  /api[_-]?key|secret|password|passwd|authorization|cookie|credential|(access|auth|refresh)[_-]?token/i;

const REDACTED = "[REDACTED]";

// Setiap pola memakai string pengganti eksplisit agar tidak ada ambiguitas argumen callback.
const SECRET_PATTERNS: readonly { pattern: RegExp; replacement: string }[] = [
  { pattern: /sk-[A-Za-z0-9_-]{8,}/g, replacement: REDACTED },
  { pattern: /Bearer\s+[A-Za-z0-9._~+/=-]+/gi, replacement: `Bearer ${REDACTED}` },
  { pattern: /(postgres(?:ql)?:\/\/)[^\s"']+/gi, replacement: `$1${REDACTED}` },
];

const MAX_DEPTH = 5;

export function redactString(text: string): string {
  return SECRET_PATTERNS.reduce((result, { pattern, replacement }) => result.replace(pattern, replacement), text)
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, REDACTED)
    .replace(/(?:\+\d{1,3}[ .-]?\d[\d .()-]{6,}\d|\b0\d{8,14}\b)/g, REDACTED);
}

export function redactValue(value: unknown, depth = 0): unknown {
  if (typeof value === "string") {
    return redactString(value);
  }
  if (value instanceof Error) {
    return { name: value.name, message: redactString(value.message) };
  }
  if (depth >= MAX_DEPTH && value !== null && typeof value === "object") return "[TRUNCATED]";
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1));
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      SENSITIVE_KEY.test(key) || /^(?:input|output|body|prompt|messages|sources|data|email|phone|address|fullName|customerName)$/i.test(key) ? REDACTED : redactValue(item, depth + 1),
    ]),
  );
}

export function resolveLogLevel(raw: string | undefined): LogLevel {
  return raw === "debug" || raw === "info" || raw === "warn" || raw === "error" ? raw : "info";
}

const consoleSink: LogSink = (line, level) => {
  if (level === "error" || level === "warn") {
    console.error(line);
  } else {
    console.log(line);
  }
};

export type Logger = {
  debug: (message: string, fields?: Record<string, unknown>) => void;
  info: (message: string, fields?: Record<string, unknown>) => void;
  warn: (message: string, fields?: Record<string, unknown>) => void;
  error: (message: string, fields?: Record<string, unknown>) => void;
  child: (bindings: Record<string, unknown>) => Logger;
};

export function createLogger(
  options: { level: LogLevel; sink?: LogSink; now?: () => Date },
  bindings: Record<string, unknown> = {},
): Logger {
  const sink = options.sink ?? consoleSink;
  const now = options.now ?? (() => new Date());

  const write = (level: LogLevel, message: string, fields: Record<string, unknown> = {}) => {
    if (LEVEL_RANK[level] < LEVEL_RANK[options.level]) return;
    // Field sistem diletakkan terakhir agar tidak bisa ditimpa oleh field pemanggil.
    const entry = {
      ...(redactValue({ ...bindings, ...fields }) as Record<string, unknown>),
      level,
      time: now().toISOString(),
      message: redactString(message),
    };
    sink(JSON.stringify(entry), level);
  };

  return {
    debug: (message, fields) => write("debug", message, fields),
    info: (message, fields) => write("info", message, fields),
    warn: (message, fields) => write("warn", message, fields),
    error: (message, fields) => write("error", message, fields),
    child: (childBindings) => createLogger(options, { ...bindings, ...childBindings }),
  };
}
