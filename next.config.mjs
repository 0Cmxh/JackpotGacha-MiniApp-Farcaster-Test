/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ['@farcaster/miniapp-sdk']
  },
  webpack: (config, { isServer }) => {
    if (!isServer) {
      // Ensure that the SDK is only loaded on the client side
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
      };
    }
    return config;
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          // Allow embedding in Farcaster clients
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          // Content Security Policy for iframe embedding
          { key: "Content-Security-Policy", value: "frame-ancestors 'self' https://*.farcaster.xyz https://*.warpcast.com;" }
        ]
      }
    ];
  }
};

export default nextConfig;
