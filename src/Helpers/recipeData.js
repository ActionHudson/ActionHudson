export const RECIPE_IMAGE_DIR = '/data/recipeImages';
export const RECIPE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const RECIPE_IMAGE_TYPES = [ 'image/jpeg', 'image/png', 'image/webp' ];

const MAX_WIDTH = 1600;
const RESIZE_ABOVE_BYTES = 1.5 * 1024 * 1024;

export const recipeImageUrl = filename => filename ? `${ RECIPE_IMAGE_DIR }/${ filename }` : null;

const LIST_FIELDS = [ 'ingredients', 'method', 'notes' ];

export function parseRecipeRecord (record) {
    const parsed = { ...record };
    LIST_FIELDS.forEach(field => {
        if (typeof parsed[field] === 'string') {
            try {
                parsed[field] = JSON.parse(parsed[field]);
            } catch {
                parsed[field] = [];
            }
        }
        if (!Array.isArray(parsed[field])) {
            parsed[field] = [];
        }
    });
    return parsed;
}

const canvasToBlob = (canvas, type, quality) => new Promise(resolve => {
    canvas.toBlob(resolve, type, quality);
});

export async function prepareRecipeImage (file) {
    const bitmap = await createImageBitmap(file).catch(() => null);
    if (!bitmap) {
        return file;
    }

    const tooWide = bitmap.width > MAX_WIDTH;
    if (!tooWide && file.size <= RESIZE_ABOVE_BYTES) {
        bitmap.close();
        return file;
    }

    const scale = tooWide ? MAX_WIDTH / bitmap.width : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    // Some browsers can't encode WebP and return PNG instead.
    let blob = await canvasToBlob(canvas, 'image/webp', 0.85);
    if (!blob || blob.type !== 'image/webp') {
        blob = await canvasToBlob(canvas, 'image/jpeg', 0.85);
    }

    if (!blob || blob.size >= file.size) {
        return file;
    }

    const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
    return new File([blob], `${ baseName }.${ ext }`, { type: blob.type });
}

export async function saveRecipe (data, imageFile = null) {
    const body = new FormData();
    body.append('recipe', JSON.stringify(data));
    if (imageFile) {
        body.append('image', await prepareRecipeImage(imageFile));
    }

    const res = await fetch('/aether/save_recipe.php', {
        method: 'POST',
        credentials: 'same-origin',
        body
    });

    let result = null;
    try {
        result = await res.json();
    } catch {
        result = null;
    }

    if (!res.ok || !result?.success) {
        throw new Error(result?.error || `Save failed (status ${ res.status })`);
    }

    return result;
}
