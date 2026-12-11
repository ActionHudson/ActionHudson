import { Buffer } from "node:buffer";
import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import nodePath from "node:path";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Dev-only stand-in for aether/save_recipe.php: json-server cannot take file
// uploads, so this saves the image to public/data/recipeImages and the recipe
// to json-server, and deletes the image again if the recipe save fails.
// It does not repeat the server's input checks.
const devSaveRecipe = () => ({
    name: "dev-save-recipe",
    apply: "serve",
    configureServer (server) {
        const types = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
        const dir = nodePath.resolve(server.config.root, "public/data/recipeImages");

        server.middlewares.use("/aether/save_recipe.php", async (req, res) => {
            const send = (status, body) => {
                res.statusCode = status;
                res.setHeader("Content-Type", "application/json");
                res.end(JSON.stringify(body));
            };

            if (req.method !== "POST") {
                return send(405, { error: "Method not allowed" });
            }

            let imagePath = null;
            try {
                const chunks = [];
                for await (const chunk of req) {
                    chunks.push(chunk);
                }
                const form = await new Request("http://localhost/", {
                    method: "POST",
                    headers: { "content-type": req.headers["content-type"] ?? "" },
                    body: Buffer.concat(chunks)
                }).formData();

                const { id, ...recipe } = JSON.parse(String(form.get("recipe") ?? "null")) ?? {};
                const isUpdate = id !== undefined && id !== null && id !== "";

                const file = form.get("image");
                if (file && typeof file !== "string") {
                    if (file.size > 5 * 1024 * 1024) {
                        return send(413, { error: "Image must be 5 MB or smaller" });
                    }
                    const ext = types[file.type];
                    if (!ext) {
                        return send(415, { error: "Only JPEG, PNG or WebP images are allowed" });
                    }
                    const slug = String(recipe.recipe_name ?? "recipe")
                        .replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 40) || "recipe";
                    recipe.image_filename = `${ slug }-${ randomBytes(4).toString("hex") }.${ ext }`;
                    imagePath = nodePath.join(dir, recipe.image_filename);
                    await mkdir(dir, { recursive: true });
                    await writeFile(imagePath, Buffer.from(await file.arrayBuffer()));
                }

                const dbRes = await fetch(
                    `http://localhost:5000/recipes${ isUpdate ? `/${ id }` : "" }`,
                    {
                        method: isUpdate ? "PATCH" : "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(recipe)
                    }
                );
                if (!dbRes.ok) {
                    throw new Error(`Mock database returned ${ dbRes.status }`);
                }
                const saved = await dbRes.json();
                return send(200, { success: true, id: saved.id, image_filename: saved.image_filename ?? null });
            } catch (err) {
                if (imagePath) {
                    await unlink(imagePath).catch(() => null);
                }
                return send(500, { error: err.message });
            }
        });
    }
});

export default defineConfig({
    plugins: [ react(), devSaveRecipe() ],
    publicDir: 'public',
    base: "/",
    server: {
        host: true,
        port: 3000,
        proxy: {
            '/aether/login.php': {
                target: 'http://localhost:5000',
                changeOrigin: true
            },
            '/aether/check_auth.php': {
                target: 'http://localhost:5000',
                changeOrigin: true
            },
            '/aether/logout.php': {
                target: 'http://localhost:5000',
                changeOrigin: true
            },
            '/aether/aether.php': {
                target: 'http://localhost:5000',
                changeOrigin: true,
                rewrite: path => {
                    const url = new URL(path, 'http://localhost');
                    const table = url.searchParams.get('table');
                    const id = url.searchParams.get('id');

                    if (table && id) {
                        return `/${ table }/${ id }`;
                    } else if (table) {
                        return `/${ table }`;
                    }

                    return path;
                }
            },
            '/aether/manifest.php': {
                target: 'http://localhost:5000',
                changeOrigin: true,
                rewrite: path => {
                    const url = new URL(path, 'http://localhost:5000');
                    const table = url.searchParams.get('table');
                    return `/${ table }`;
                }
            },
            '/aether/scry.php': {
                target: 'http://localhost:5000',
                changeOrigin: true,
                rewrite: path => {
                    const url = new URL(path, 'http://localhost:5000');
                    const table = url.searchParams.get('table');
                    const id = url.searchParams.get('id');
                    return id ? `/${ table }/${ id }` : `/${ table }`;
                }
            },
            '/aether/update.php': {
                target: 'http://localhost:5000',
                changeOrigin: true,
                configure: proxy => {
                    proxy.on('proxyReq', proxyReq => {
                        proxyReq.method = 'PATCH';
                    });
                },
                rewrite: path => {
                    const url = new URL(path, 'http://localhost:5000');
                    const table = url.searchParams.get('table');
                    const id = url.searchParams.get('id');
                    if (table && id !== null) {
                        return `/${ table }/${ id }`;
                    }

                    return path;
                }
            },
            '/aether/inscribe.php': {
                target: 'http://localhost:5000',
                changeOrigin: true,
                rewrite: path => {
                    const url = new URL(path, 'http://localhost:5000');
                    const table = url.searchParams.get('table');
                    if (table) {
                        return `/${ table }`;
                    }
                    return path;
                }
            }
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
