/** @type {import('next').NextConfig} */
const nextConfig = {
	// The blog moved from /thinking to /writing (July 2026). 301s keep
	// every shared URL working; statusCode 301 (not permanent: true,
	// which emits a 308) per the owner's call.
	async redirects() {
		return [
			{
				source: "/thinking",
				destination: "/writing",
				statusCode: 301,
			},
			{
				source: "/thinking/:path*",
				destination: "/writing/:path*",
				statusCode: 301,
			},
			// The MVP-as-a-Service landing moved from /building/mvp to
			// /building/mvps (October 2026). Variants (/building/mvp/<id>)
			// follow too.
			{
				source: "/building/mvp",
				destination: "/building/mvps",
				statusCode: 301,
			},
			{
				source: "/building/mvp/:path*",
				destination: "/building/mvps/:path*",
				statusCode: 301,
			},
			// The cheese chart was renamed "Pardon My Cheese" (December 2026);
			// the old URL and its OG image follow.
			{
				source: "/building/stuff/cheese-popularity-yellowness",
				destination: "/building/stuff/pardon-my-cheese",
				statusCode: 301,
			},
			{
				source: "/building/stuff/cheese-popularity-yellowness/:path*",
				destination: "/building/stuff/pardon-my-cheese/:path*",
				statusCode: 301,
			},
		]
	},

	// Stable features (formerly experimental)
	serverExternalPackages: ["sharp"], // Add packages that should be bundled separately

	// Router cache configuration
	experimental: {
		staleTimes: {
			dynamic: 30,
			static: 180,
		},
		// CSS optimization configuration
		optimizeCss: {
			// This ensures critters works correctly
			cssModules: true,
			fontLoaders: [{ loader: "next-font-loader" }],
		},
		optimizeServerReact: true,
		webpackBuildWorker: true,
		// Add memory optimization
		memoryBasedWorkersCount: true,
	},

	// Force build and dev server to use file-system cache
	onDemandEntries: {
		// Keep the build running when there are errors
		maxInactiveAge: 25 * 1000,
		pagesBufferLength: 2,
	},

	// Image configuration
	images: {
		formats: ["image/avif", "image/webp"],
		dangerouslyAllowSVG: true,
		contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
		remotePatterns: [
			{
				protocol: "https",
				hostname: "tzffjzocrazemvtgqavg.supabase.co",
				pathname: "/storage/v1/object/public/**",
			},
			{
				protocol: "https",
				hostname: "images.unsplash.com",
				pathname: "**",
			},
			{
				protocol: "https",
				hostname: "plus.unsplash.com",
				pathname: "**",
			},
			{
				protocol: "https",
				hostname: "unsplash.com",
				pathname: "**",
			},
			{
				protocol: "https",
				hostname: "fillmurray.lucidinternets.com",
				pathname: "**",
			},
			{
				protocol: "https",
				hostname: "fonts.googleapis.com",
				pathname: "**",
			},
			{
				protocol: "https",
				hostname: "fonts.gstatic.com",
				pathname: "**",
			},
			{
				protocol: "https",
				hostname: "placehold.co",
				pathname: "**",
			},
		],
		// Don't disable optimization
		unoptimized: process.env.NODE_ENV === "development",
	},

	// Increase timeout for builds
	staticPageGenerationTimeout: 180, // 3 minutes

	// Disable source maps in production to improve performance
	productionBrowserSourceMaps: false,

	// Handle TypeScript and ESLint errors
	typescript: {
		// Enable TypeScript errors to catch hydration issues
		ignoreBuildErrors: false,
	},

	eslint: {
		// Enable ESLint errors to catch hydration issues
		ignoreDuringBuilds: false,
	},

	// Enable output file tracing for serverless functions
	output: "standalone",

	// Enable React strict mode to catch hydration issues
	reactStrictMode: true,

	// Reduce the amount of information logged during development
	logging: {
		level: process.env.NODE_ENV === "development" ? "warn" : "info",
		fetches: {
			// Don't log fetch requests during build for cleaner output
			fullUrl: process.env.NODE_ENV === "development",
		},
	},
}

// Disable telemetry
process.env.NEXT_TELEMETRY_DISABLED = "1"

module.exports = nextConfig
