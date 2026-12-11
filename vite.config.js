import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

import aetherMock from "./dev/aetherMock.js";

// Sends /aether/<file>.php?table=x&id=y to json-server as /x or /x/y.
const toJsonServer = (options = {}) => ({
    target: "http://localhost:5000",
    changeOrigin: true,
    rewrite: path => {
        const url = new URL(path, "http://localhost");
        const table = url.searchParams.get("table");
        const id = url.searchParams.get("id");
        if (!table) {
            return path;
        }
        return id ? `/${ table }/${ id }` : `/${ table }`;
    },
    ...options
});

export default defineConfig({
    plugins: [ react(), aetherMock() ],
    publicDir: "public",
    base: "/",
    server: {
        host: true,
        port: 3000,
        proxy: {
            "/aether/aether.php": toJsonServer(),
            "/aether/manifest.php": toJsonServer(),
            "/aether/scry.php": toJsonServer(),
            "/aether/inscribe.php": toJsonServer(),
            "/aether/update.php": toJsonServer({
                configure: proxy => {
                    proxy.on("proxyReq", proxyReq => {
                        proxyReq.method = "PATCH";
                    });
                }
            })
        }
    },
    test: {
        globals: true,
        environment: "jsdom",
        setupFiles: "./setupTests.js",
        transformMode: { web: [/.[jt]sx?/] },
        include: ["src/**/*.{test.js,test.jsx,test.ts,test.tsx}"],
        coverage: {
            provider: "v8",
            reporter: [ "text", "json", "html", "lcov" ],
            reportsDirectory: "./coverage",
            include: ["src/**/*.{js,jsx,ts,tsx}"],
            exclude: [ "src/**/*.test.{js,jsx,ts,tsx}", "**/*.stories.*", "**/setupTests.{js,ts}" ]
        }
    }
});
