export const RECIPE_IMAGE_DIR = '/data/recipeImages';
export const RECIPE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const RECIPE_IMAGE_TYPES = [ 'image/jpeg', 'image/png', 'image/webp' ];

const MAX_WIDTH = 1600;
const RESIZE_ABOVE_BYTES = 1.5 * 1024 * 1024;

export const recipeImageUrl = filename => filename ? `${ RECIPE_IMAGE_DIR }/${ filename }` : null;

const canvasToBlob = (canvas, type, quality) => new Promise(resolve => {
    canvas.toBlob(resolve, type, quality);
});

// Shrinks large photos before upload. Small images are sent as they are.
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

    // Some browsers cannot encode WebP and hand back PNG instead: use JPEG then.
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

// Saves a recipe, and its new image if one is given, in one request. The
// server keeps the image only if the recipe saves. Pass data.id to update.
// Returns { id, image_filename }.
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
        // The server did not send JSON.
    }

    if (!res.ok || !result?.success) {
        throw new Error(result?.error || `Save failed (status ${ res.status })`);
    }

    return result;
}
