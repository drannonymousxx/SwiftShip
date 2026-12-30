import type { NextConfig } from "next";

const config: NextConfig = {
  outputFileTracingIncludes: {
    "/api/demo/session": ["./data/seeds/manifest.json", "./data/seeds/raw/*"],
    "/api/ingest": ["./data/seeds/manifest.json", "./data/seeds/raw/*"],
  },
  poweredByHeader: false,
};

export default config;
