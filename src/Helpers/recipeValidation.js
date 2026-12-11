// Checks for the recipe add/update forms. Every rule here is repeated on the
// server in aether/save_recipe.php, so keep the two in step.

export const RECIPE_TYPES = [
    { value: 'breakfast', label: 'Breakfast' },
    { value: 'lunch', label: 'Lunch' },
    { value: 'dinner', label: 'Dinner' },
    { value: 'dessert', label: 'Dessert' },
    { value: 'other', label: 'Other' }
];

export const NUTRITION_FIELDS = [
    { name: 'kcal', label: 'KCAL', allowDecimal: false },
    { name: 'fat', label: 'Fat (g)', allowDecimal: true },
    { name: 'saturates', label: 'Saturated Fat (g)', allowDecimal: true },
    { name: 'carbs', label: 'Carbs (g)', allowDecimal: true },
    { name: 'sugars', label: 'Sugars (g)', allowDecimal: true },
    { name: 'fibre', label: 'Fibre (g)', allowDecimal: true },
    { name: 'protein', label: 'Protein (g)', allowDecimal: true },
    { name: 'salt', label: 'Salt (g)', allowDecimal: true }
];

export const TEXT_MAX = 255;
const INGREDIENT_KEYS = [ 'amount', 'unit', 'item', 'prep' ];

// Which form step each field is on, so a failed submit can jump to it.
const FIELD_STEPS = {
    recipeName: 0, recipeType: 0, source: 0, rating: 0, serves: 0, prepTime: 0, cookTime: 0,
    ...Object.fromEntries(NUTRITION_FIELDS.map(field => [ field.name, 1 ])),
    ingredients: 2,
    method: 3,
    notes: 5
};

const isBlank = value => typeof value !== 'string' || value.trim() === '';

const checkNumber = (value, { label, min, max, integer }) => {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        return `${ label } must be a number`;
    }
    if (integer && !Number.isInteger(value)) {
        return `${ label } must be a whole number`;
    }
    if (value < min || value > max) {
        return `${ label } must be between ${ min } and ${ max }`;
    }
    return null;
};

// Parses a JSON list field. Returns { value } or { error }.
export function parseJsonList (text, { label, required }) {
    if (isBlank(text)) {
        return required ? { error: `${ label } is required` } : { value: [] };
    }

    let value = null;
    try {
        value = JSON.parse(text);
    } catch (err) {
        return { error: `${ label } is not valid JSON: ${ err.message }` };
    }

    if (!Array.isArray(value)) {
        return { error: `${ label } must be a list, starting with [ and ending with ]` };
    }
    if (required && value.length === 0) {
        return { error: `${ label } needs at least one entry` };
    }
    return { value };
}

const checkStringList = (text, label, required) => {
    const { value, error } = parseJsonList(text, { label, required });
    if (error) {
        return error;
    }
    const badIndex = value.findIndex(entry => isBlank(entry));
    if (badIndex !== -1) {
        return `${ label } entry ${ badIndex + 1 } must be a piece of text in quotes`;
    }
    return null;
};

const checkIngredients = text => {
    const { value, error } = parseJsonList(text, { label: 'Ingredients', required: true });
    if (error) {
        return error;
    }

    for (let i = 0; i < value.length; i++) {
        const ing = value[i];
        const where = `Ingredient ${ i + 1 }`;

        if (!ing || typeof ing !== 'object' || Array.isArray(ing)) {
            return `${ where } must be an object like { "amount": 1, "unit": "g", "item": "Flour" }`;
        }
        const unknown = Object.keys(ing).filter(key => !INGREDIENT_KEYS.includes(key));
        if (unknown.length) {
            return `${ where } has unknown field "${ unknown[0] }" (allowed: ${ INGREDIENT_KEYS.join(', ') })`;
        }
        if (isBlank(ing.item)) {
            return `${ where } needs an "item" name`;
        }
        if (ing.amount !== undefined && ing.amount !== null
            && (typeof ing.amount !== 'number' || !Number.isFinite(ing.amount) || ing.amount < 0)) {
            return `${ where } "amount" must be a number (no quotes), or null`;
        }
        for (const key of [ 'unit', 'prep' ]) {
            if (ing[key] !== undefined && ing[key] !== null && typeof ing[key] !== 'string') {
                return `${ where } "${ key }" must be text in quotes`;
            }
        }
    }
    return null;
};

// Errors for one step of the form, as { field: message }.
export function validateRecipeStep (step, values) {
    const errors = {};
    const set = (field, message) => {
        if (message) {
            errors[field] = message;
        }
    };

    if (step === 0) {
        if (isBlank(values.recipeName)) {
            set('recipeName', 'Recipe name is required');
        } else if (values.recipeName.trim().length > TEXT_MAX) {
            set('recipeName', `Recipe name must be ${ TEXT_MAX } characters or fewer`);
        }
        if (!RECIPE_TYPES.some(type => type.value === values.recipeType)) {
            set('recipeType', 'Pick a meal type');
        }
        if (typeof values.source === 'string' && values.source.trim().length > TEXT_MAX) {
            set('source', `Source must be ${ TEXT_MAX } characters or fewer`);
        }
        set('rating', checkNumber(values.rating, { label: 'Rating', min: 0, max: 5, integer: true }));
        set('serves', checkNumber(values.serves, { label: 'Serves', min: 1, max: 12, integer: true }));
        set('prepTime', checkNumber(values.prepTime, { label: 'Preparation time', min: 0, max: 600, integer: true }));
        set('cookTime', checkNumber(values.cookTime, { label: 'Cooking time', min: 0, max: 600, integer: true }));
    }

    if (step === 1) {
        NUTRITION_FIELDS.forEach(field => {
            set(field.name, checkNumber(values[field.name], {
                label: field.label, min: 0, max: 9999, integer: !field.allowDecimal
            }));
        });
    }

    if (step === 2) {
        set('ingredients', checkIngredients(values.ingredients));
    }

    if (step === 3) {
        set('method', checkStringList(values.method, 'Method', true));
    }

    if (step === 5) {
        set('notes', checkStringList(values.notes, 'Notes', false));
    }

    return errors;
}

// Errors for every step together.
export function validateRecipe (values) {
    return [ 0, 1, 2, 3, 4, 5 ].reduce(
        (all, step) => ({ ...all, ...validateRecipeStep(step, values) }),
        {}
    );
}

export function firstStepWithErrors (errors) {
    const steps = Object.keys(errors).map(field => FIELD_STEPS[field] ?? 0);
    return steps.length ? Math.min(...steps) : null;
}

// Turns valid form values into the database columns. Call only after
// validateRecipe has found no errors.
export function buildRecipeData (values) {
    return {
        recipe_name: values.recipeName.trim(),
        recipe_type: values.recipeType,
        source: values.source.trim() === '' ? null : values.source.trim(),
        serves: values.serves,
        prep_time: values.prepTime,
        cook_time: values.cookTime,
        ...Object.fromEntries(NUTRITION_FIELDS.map(field => [ field.name, values[field.name] ])),
        rating: values.rating,
        ingredients: parseJsonList(values.ingredients, { label: 'Ingredients', required: true }).value,
        method: parseJsonList(values.method, { label: 'Method', required: true }).value,
        notes: parseJsonList(values.notes, { label: 'Notes', required: false }).value
    };
}
