/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  images: {
    unoptimized: true,
  },
  transpilePackages: ['@aiduoduo/price-schema', '@aiduoduo/subscription-math'],
};

export default nextConfig;
