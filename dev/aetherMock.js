// Dev-only stand-ins for aether endpoints that json-server can't handle.
import { Buffer } from "node:buffer";
import { randomBytes } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import nodePath from "node:path";

const JSON_SERVER = "http://localhost:5000";
const COOKIE = "auth_token";
const IMAGE_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

const send = (res, status, body, headers = {}) => {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json");
    Object.entries(headers).forEach(([ key, value ]) => res.setHeader(key, value));
    res.end(JSON.stringify(body));
};

const readBody = async req => {
    const chunks = [];
    for await (const chunk of req) {
        chunks.push(chunk);
    }
    return Buffer.concat(chunks);
};

const readCookie = req => {
    const match = (req.headers.cookie ?? "").match(new RegExp(`(?:^|; )${ COOKIE }=([^;]*)`));
    return match ? decodeURIComponent(match[1]) : null;
};

// Any username in db.json's users table logs in, with any password, as admin.
async function login (req, res) {
    const { username } = JSON.parse((await readBody(req)).toString() || "{}");
    const users = await fetch(`${ JSON_SERVER }/users`).then(r => r.json());
    const user = users.find(u => u.username === username);
    if (!user) {
        return send(res, 401, { status: "error", message: "Invalid credentials" });
    }
    const role = user.role ?? "admin";
    return send(res, 200, { status: "success", role }, {
        "Set-Cookie": `${ COOKIE }=${ encodeURIComponent(`${ username }:${ role }`) }; Path=/; HttpOnly; SameSite=Strict`
    });
}

function checkAuth (req, res) {
    const value = readCookie(req);
    if (!value) {
        return send(res, 401, { authenticated: false });
    }
    return send(res, 200, { authenticated: true, role: value.split(":")[1] });
}

function logout (req, res) {
    return send(res, 200, { status: "success" }, {
        "Set-Cookie": `${ COOKIE }=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict`
    });
}

async function saveRecipe (req, res, imageDir) {
    if (!readCookie(req)) {
        return send(res, 401, { error: "You must be logged in" });
    }

    let imagePath = null;
    try {
        const form = await new Request("http://localhost/", {
            method: "POST",
            headers: { "content-type": req.headers["content-type"] ?? "" },
            body: await readBody(req)
        }).formData();

        const { id, ...recipe } = JSON.parse(String(form.get("recipe") ?? "null")) ?? {};
        const isUpdate = id !== undefined && id !== null && id !== "";

        const file = form.get("image");
        if (file && typeof file !== "string") {
            const ext = IMAGE_TYPES[file.type];
            if (!ext || file.size > 5 * 1024 * 1024) {
                return send(res, 415, { error: "Only JPEG, PNG or WebP images up to 5 MB are allowed" });
            }
            const slug = String(recipe.recipe_name ?? "recipe")
                .replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 40) || "recipe";
            recipe.image_filename = `${ slug }-${ randomBytes(4).toString("hex") }.${ ext }`;
            imagePath = nodePath.join(imageDir, recipe.image_filename);
            await mkdir(imageDir, { recursive: true });
            await writeFile(imagePath, Buffer.from(await file.arrayBuffer()));
        }

        const dbRes = await fetch(`${ JSON_SERVER }/recipes${ isUpdate ? `/${ id }` : "" }`, {
            method: isUpdate ? "PATCH" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(recipe)
        });
        if (!dbRes.ok) {
            throw new Error(`Mock database returned ${ dbRes.status }`);
        }
        const saved = await dbRes.json();
        return send(res, 200, { success: true, id: saved.id, image_filename: saved.image_filename ?? null });
    } catch (err) {
        if (imagePath) {
            await unlink(imagePath).catch(() => null);
        }
        return send(res, 500, { error: err.message });
    }
}

export default function aetherMock () {
    return {
        name: "aether-mock",
        apply: "serve",
        configureServer (server) {
            const imageDir = nodePath.resolve(server.config.root, "public/data/recipeImages");

            server.middlewares.use("/aether/login.php", login);
            server.middlewares.use("/aether/check_auth.php", checkAuth);
            server.middlewares.use("/aether/logout.php", logout);
            server.middlewares.use("/aether/save_recipe.php", (req, res) => saveRecipe(req, res, imageDir));
        }
    };
}
