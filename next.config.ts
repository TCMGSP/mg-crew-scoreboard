import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  outputFileTracingIncludes: {
    "/api/q1-scorecard": ["./data/**/*"],
    "/api/leadership": ["./data/**/*"],
    "/api/leadership/upload": ["./data/**/*"],
  },
};

export default nextConfig;
