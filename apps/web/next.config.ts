import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@catboxd/shared"],
  poweredByHeader: false,
  headers: async () => [{
    source: "/:path*",
    headers: [
      // Other sites cannot show these pages inside their own, or point our forms and links elsewhere.
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ],
  }],
};

export default nextConfig;
