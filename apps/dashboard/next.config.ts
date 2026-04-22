import type { NextConfig } from "next";

import path from "node:path";

const nextConfig: NextConfig = {
  output: "standalone",
  // Trace workspace deps from the monorepo root so packages/* and db/ get bundled.
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
};

export default nextConfig;
