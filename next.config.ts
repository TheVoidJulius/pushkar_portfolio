import type { NextConfig } from "next";

const supabaseHost = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
  } catch {
    return null;
  }
})();

const nextConfig: NextConfig = {
  // Content is read from Supabase on each request (see app/page.tsx), so we
  // don't use Cache Components here.
  cacheComponents: false,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
      ...(supabaseHost && !supabaseHost.endsWith("supabase.co")
        ? [{ protocol: "http" as const, hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }]
        : []),
    ],
    // Local Supabase runs on 127.0.0.1 during development
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== "production",
  },
  // Everything lives on the one page now; old links land on their section
  async redirects() {
    return [
      { source: "/components", destination: "/#components", permanent: true },
      { source: "/components/:slug", destination: "/#components/:slug", permanent: true },
      { source: "/testimonials", destination: "/#testimonials", permanent: true },
      { source: "/sponsor", destination: "/#sponsor", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
        ],
      },
      { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ];
  },
  turbopack: {
    // Pin the project root (a stray lockfile in a parent folder would confuse it)
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
