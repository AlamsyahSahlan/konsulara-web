export type HealthReport = {
  status: "ok";
  service: "ovis-ai";
  timestamp: string;
  correlationId: string;
  checks: {
    app: "ok";
    database: "not_configured" | "configured_not_checked" | "sqlite_ready";
  };
};

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    correlationId: string;
  };
};
