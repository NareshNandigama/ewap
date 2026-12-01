import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Docker needs standalone output. On Vercel, standalone conflicts with the build adapter.
  output: process.env.VERCEL === '1' ? undefined : 'standalone',
};

export default nextConfig;
