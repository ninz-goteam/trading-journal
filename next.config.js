/** @type {import('next').NextConfig} */
const nextConfig = {
  // Prevents Next.js from bundling pdf-parse (which triggers test code in its index.js)
  serverExternalPackages: ["pdf-parse"],
};

module.exports = nextConfig;
