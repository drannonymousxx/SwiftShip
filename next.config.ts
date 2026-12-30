import type { NextConfig } from "next";

const config: NextConfig = {
  outputFileTracingIncludes: {
    "/api/demo/session": ["./data/seeds/manifest.json", "./data/seeds/raw/*"],
    "/api/quarantine/[id]/replay": ["./data/seeds/manifest.json", "./data/seeds/raw/*"],
    "/api/demo/simulate": ["./data/seeds/manifest.json", "./data/seeds/raw/*"],
    "/api/ingest": ["./data/seeds/manifest.json", "./data/seeds/raw/*"],
  },
  poweredByHeader: false,
};

export default config;
