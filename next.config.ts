import type { NextConfig } from "next";
import withBundleAnalyzer from "@next/bundle-analyzer";
import path from "path";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["10.247.200.36", "localhost:3000", "test.jgcjgjg.shop", "*.lhr.life", "*.serveousercontent.com", "*.trycloudflare.com"],
  serverExternalPackages: ["node:sqlite"],
};

const withAnalyzer = withBundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

export default withAnalyzer(nextConfig);
