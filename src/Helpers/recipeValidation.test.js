import { describe, expect, it } from 'vitest';

import {
    buildRecipeData,
    firstStepWithErrors,
    parseJsonList,
    validateRecipe,
    validateRecipeStep
} from './recipeValidation';

const validValues = {
    recipeName: 'Pie',
    rating: 3,
    recipeType: 'dinner',
    source: '',
    serves: 4,
    prepTime: 10,
    cookTime: 30,
    kcal: 500,
    fat: 10,
    saturates: 2,
    carbs: 40,
    sugars: 5,
    fibre: 3,
    protein: 20,
    salt: 1.2,
    ingredients: '[{ "amount": 1, "unit": "pcs", "item": "Onion" }]',
    method: '["Bake it."]',
    notes: ''
};

describe('parseJsonList', () => {
    it('reports broken JSON', () => {
        expect(parseJsonList('[]]', { label: 'Notes' }).error).toMatch(/not valid JSON/);
    });

    it('rejects something that is not a list', () => {
        expect(parseJsonList('{}', { label: 'Notes' }).error).toMatch(/must be a list/);
    });

    it('treats an empty optional field as an empty list', () => {
        expect(parseJsonList('  ', { label: 'Notes', required: false })).toEqual({ value: [] });
    });

    it('requires at least one entry when required', () => {
        expect(parseJsonList('[]', { label: 'Method', required: true }).error).toMatch(/at least one/);
    });
});

describe('validateRecipe', () => {
    it('accepts a complete recipe', () => {
        expect(validateRecipe(validValues)).toEqual({});
    });

    it('requires a name and meal type', () => {
        const errors = validateRecipeStep(0, { ...validValues, recipeName: ' ', recipeType: 'brunch' });
        expect(Object.keys(errors)).toEqual([ 'recipeName', 'recipeType' ]);
    });

    it('rejects decimal KCAL and negative nutrition', () => {
        const errors = validateRecipeStep(1, { ...validValues, kcal: 1.5, fat: -1 });
        expect(errors.kcal).toMatch(/whole number/);
        expect(errors.fat).toMatch(/between/);
    });

    it.each([
        [ '[{ "amount": 1, "itme": "Onion" }]', /unknown field "itme"/ ],
        [ '[{ "amount": "1", "item": "Onion" }]', /"amount" must be a number/ ],
        [ '[{ "amount": 1 }]', /needs an "item"/ ],
        [ '["Onion"]', /must be an object/ ]
    ])('rejects ingredients %s', (ingredients, message) => {
        expect(validateRecipeStep(2, { ...validValues, ingredients }).ingredients).toMatch(message);
    });

    it('rejects blank method steps', () => {
        expect(validateRecipeStep(3, { ...validValues, method: '["Bake.", ""]' }).method).toMatch(/entry 2/);
    });

    it('rejects broken notes', () => {
        expect(validateRecipeStep(5, { ...validValues, notes: '[]]' }).notes).toMatch(/not valid JSON/);
    });
});

describe('firstStepWithErrors', () => {
    it('returns the earliest step with a problem', () => {
        expect(firstStepWithErrors({ notes: 'x', ingredients: 'y' })).toBe(2);
    });

    it('returns null when there are no errors', () => {
        expect(firstStepWithErrors({})).toBeNull();
    });
});

describe('buildRecipeData', () => {
    it('maps form values to database columns', () => {
        const data = buildRecipeData({ ...validValues, recipeName: ' Pie ', source: ' ' });
        expect(data.recipe_name).toBe('Pie');
        expect(data.source).toBeNull();
        expect(data.ingredients).toEqual([{ amount: 1, unit: 'pcs', item: 'Onion' }]);
        expect(data.notes).toEqual([]);
    });
});
