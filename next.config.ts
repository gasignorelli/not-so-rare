import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The generated datasets in /data are read with fs at runtime; make sure they ship with every route.
  outputFileTracingIncludes: { "/**": ["./data/**/*"] },
  poweredByHeader: false,
};

export default nextConfig;
