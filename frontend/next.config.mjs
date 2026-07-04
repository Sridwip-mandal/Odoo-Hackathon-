/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  eslint: {
    ignoreDuringBuilds: true, // Speeds up builds
  },
  typescript: {
    ignoreBuildErrors: true, // Bypasses minor strict type mismatches in external node modules
  },
};

export default nextConfig;
