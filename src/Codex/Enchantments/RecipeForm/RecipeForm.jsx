import {
    Fieldset, Group, Input, JsonInput, NumberInput, Progress,
    Rating, Select, Slider, Stack, Text, TextInput, Title
} from '@mantine/core';
import { useForm } from '@mantine/form';
import PropTypes from 'prop-types';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { parseRecipeRecord, recipeImageUrl, saveRecipe } from '../../../Helpers/recipeData';
import {
    buildRecipeData, firstStepWithErrors, NUTRITION_FIELDS, RECIPE_TYPES,
    validateRecipe, validateRecipeStep
} from '../../../Helpers/recipeValidation';
import useFetchJson from '../../../Helpers/useFetchJson';
import { Colours } from '../../ArcaneThreads/Colours';
import { notify } from '../../ArcaneThreads/Notify';
import Page from '../../Grimoires/Page/Page';
import Button from '../../Runes/Button/Button';
import Icon from '../../Runes/Icon/Icon';
import NIclasses from '../../Runes/NumberInput/NumberInput.module.css';
import PageLoader from '../../Runes/PageLoader/PageLoader';
import ScrollArea from '../../Runes/ScrollArea/ScrollArea';
import ImageDropzone from '../../Sigils/ImageDropzone/ImageDropzone';
import MSclasses from '../../Sigils/MultiSelect/MultiSelect.module.css';

const LAST_STEP = 5;

const errorInputStyles = {
    error: { color: Colours.status.error },
    input: {
        borderColor: Colours.status.error,
        color: Colours.status.error,
        '--input-placeholder-color': Colours.status.error,
        '--select-placeholder-color': Colours.status.error,
        '&:focus': { borderColor: Colours.status.error }
    }
};

const EMPTY_VALUES = {
    recipeName: '', rating: 3, recipeType: '', source: '', serves: 4, prepTime: 0, cookTime: 0,
    kcal: 0, fat: 0, saturates: 0, carbs: 0, sugars: 0, fibre: 0, protein: 0, salt: 0,
    ingredients: '', method: '', notes: '', imageFilename: null
};

const PLACEHOLDERS = {
    ingredients: '[\n  {\n    "amount": 1,\n    "unit": "pcs",\n    "item": "Onion",\n    "prep": "thinly sliced"\n  }\n]',
    method: '[\n  "Whisk all the ingredients together in a large bowl.",\n  "Transfer to a small pot and simmer for 10 minutes."\n]',
    notes: '[\n  "Best served with crusty bread."\n]'
};

const toJsonText = list => list.length ? JSON.stringify(list, null, 2) : '';

// Older recipes were saved with this placeholder instead of a filename.
const LEGACY_NO_IMAGE = 'Disabled - talk to Admin';

function recordToValues (record) {
    const recipe = parseRecipeRecord(record);
    const number = (value, fallback) => value === null || value === undefined ? fallback : Number(value);

    return {
        recipeName: recipe.recipe_name ?? '',
        rating: number(recipe.rating, 3),
        recipeType: recipe.recipe_type ?? '',
        source: recipe.source ?? '',
        serves: number(recipe.serves, 4),
        prepTime: number(recipe.prep_time, 0),
        cookTime: number(recipe.cook_time, 0),
        ...Object.fromEntries(NUTRITION_FIELDS.map(field => [ field.name, number(recipe[field.name], 0) ])),
        ingredients: toJsonText(recipe.ingredients),
        method: toJsonText(recipe.method),
        notes: toJsonText(recipe.notes),
        imageFilename: recipe.image_filename && recipe.image_filename !== LEGACY_NO_IMAGE
            ? recipe.image_filename
            : null
    };
}

function StepButtons ({ onBack = undefined, onNext = undefined, isLast = false, saving = false }) {
    return (
        <Group grow mt="md">
            { onBack && <Button label="Back" variant="outline" onClick={ onBack } /> }
            { isLast ? (
                <Button
                    label="Save"
                    isSubmit
                    isLoading={ saving }
                    rightSection={ <Icon icon="IconCloudUpload" stroke={ 2.5 } /> }
                />
            ) : (
                <Button label="Next" onClick={ onNext } />
            ) }
        </Group>
    );
}

StepButtons.propTypes = {
    onBack: PropTypes.func,
    onNext: PropTypes.func,
    isLast: PropTypes.bool,
    saving: PropTypes.bool
};

function JsonListInput ({ form, field, label }) {
    return (
        <JsonInput
            label={ label }
            validationError="Invalid JSON"
            formatOnBlur
            autosize
            minRows={ 4 }
            maxRows={ 20 }
            placeholder={ PLACEHOLDERS[field] }
            { ...form.getInputProps(field) }
            styles={ form.errors[field] ? errorInputStyles : {} }
        />
    );
}

JsonListInput.propTypes = {
    form: PropTypes.object.isRequired,
    field: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired
};

/**
 * Six-step form to add a recipe, or edit one when recipeId is given.
 * @example
 * <RecipeForm />
 * <RecipeForm recipeId="12" />
 * @param {Object} props
 * @param {string|number} [props.recipeId] The recipe to edit. Leave out to add a new one.
 */
export default function RecipeForm ({ recipeId = null }) {
    const isEdit = recipeId !== null;
    const navigate = useNavigate();
    const [ step, setStep ] = useState(0);
    const [ saving, setSaving ] = useState(false);
    const [ imageFile, setImageFile ] = useState(null);

    const { data: record, error: loadError, loading } = useFetchJson(
        isEdit ? `/aether/scry.php?table=recipes&id=${ recipeId }` : null,
        'Failed to load recipe.'
    );

    const form = useForm({
        initialValues: EMPTY_VALUES,
        validate: validateRecipe
    });

    useEffect(() => {
        if (record) {
            form.setValues(recordToValues(record));
            form.resetDirty();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [record]);

    const nextStep = () => {
        const errors = validateRecipeStep(step, form.values);
        form.setErrors(errors);
        if (Object.keys(errors).length === 0) {
            setStep(current => Math.min(current + 1, LAST_STEP));
        }
    };

    const prevStep = () => {
        form.clearErrors();
        setStep(current => Math.max(current - 1, 0));
    };

    const handleInvalid = errors => {
        const target = firstStepWithErrors(errors);
        if (target !== null) {
            setStep(target);
        }
        notify.error('Please fix the highlighted fields', Object.values(errors)[0]);
    };

    const handleSubmit = async values => {
        setSaving(true);
        try {
            const data = buildRecipeData(values);
            const result = await saveRecipe(
                isEdit ? { ...data, id: recipeId, image_filename: values.imageFilename } : data,
                imageFile
            );

            setImageFile(null);
            if (isEdit) {
                form.setFieldValue('imageFilename', result.image_filename ?? null);
                notify.success('Recipe updated successfully!');
            } else {
                notify.success('Recipe added successfully!');
                navigate(`/recipes/${ result.id }`);
            }
        } catch (err) {
            notify.error(isEdit ? 'Failed to update recipe.' : 'Failed to add recipe.', err.message);
        } finally {
            setSaving(false);
        }
    };

    if (isEdit && loadError) {
        return (
            <Page>
                <Text>
                    Could not load recipe
                    { recipeId }
                    .
                </Text>
                <Button component={ Link } to="/recipes" label="Back to recipes" />
            </Page>
        );
    }

    const busy = saving || loading;
    const stepValid = Object.keys(validateRecipeStep(step, form.values)).length === 0;
    const progressValues = [ 0, 1, 2, 3, 4, 5 ].map(index => {
        if (step > index) {
            return 100;
        }
        if (step < index) {
            return 0;
        }
        return stepValid ? 100 : 50;
    });

    const buttons = (
        <StepButtons
            onBack={ step > 0 ? prevStep : undefined }
            onNext={ nextStep }
            isLast={ step === LAST_STEP }
            saving={ saving }
        />
    );

    return (
        <Page style={ { maxWidth: 600, position: 'relative' } }>
            <PageLoader visible={ loading } />
            <Title order={ 3 }>
                { isEdit ? 'Edit Recipe' : 'Add Recipe' }
            </Title>
            <ScrollArea>
                <form onSubmit={ form.onSubmit(handleSubmit, handleInvalid) }>
                    { step === 0 && (
                        <Fieldset legend="Basic Information" disabled={ busy }>
                            <Stack gap="xs">
                                <TextInput
                                    label="Recipe Name"
                                    { ...form.getInputProps('recipeName') }
                                    styles={ form.errors.recipeName ? errorInputStyles : {} }
                                />
                                <Group grow align="flex-start">
                                    <Input.Wrapper label="Rating">
                                        <Rating
                                            size="lg"
                                            color={ Colours.accent.primary }
                                            { ...form.getInputProps('rating') }
                                        />
                                    </Input.Wrapper>
                                    <Select
                                        label="Meal Type"
                                        placeholder="Pick one"
                                        data={ RECIPE_TYPES }
                                        { ...form.getInputProps('recipeType') }
                                        styles={ form.errors.recipeType ? errorInputStyles : { input: { textTransform: 'capitalize' } } }
                                        withAlignedLabels
                                        classNames={ { section: MSclasses.section, option: MSclasses.option } }
                                        rightSectionPointerEvents="none"
                                        rightSection={ <Icon icon="IconSelector" size={ 14 } /> }
                                    />
                                </Group>
                                <TextInput
                                    label="Source (Optional)"
                                    { ...form.getInputProps('source') }
                                />
                                <Input.Wrapper label="Serves" pb={ 16 }>
                                    <Slider
                                        min={ 1 }
                                        max={ 12 }
                                        step={ 1 }
                                        color={ Colours.accent.primary }
                                        mt="xs"
                                        mb="xs"
                                        thumbSize={ 32 }
                                        marks={ [ { value: 4, label: '4' }, { value: 8, label: '8' } ] }
                                        styles={ { markLabel: { marginTop: 8 } } }
                                        { ...form.getInputProps('serves') }
                                    />
                                </Input.Wrapper>
                                <Group grow align="flex-start">
                                    <NumberInput
                                        label="Preparation Time (mins)"
                                        min={ 0 }
                                        max={ 600 }
                                        allowDecimal={ false }
                                        classNames={ { control: NIclasses.control } }
                                        { ...form.getInputProps('prepTime') }
                                    />
                                    <NumberInput
                                        label="Cooking Time (mins)"
                                        min={ 0 }
                                        max={ 600 }
                                        allowDecimal={ false }
                                        classNames={ { control: NIclasses.control } }
                                        { ...form.getInputProps('cookTime') }
                                    />
                                </Group>
                                { buttons }
                            </Stack>
                        </Fieldset>
                    ) }

                    { step === 1 && (
                        <Fieldset legend="Nutritional Information" disabled={ busy }>
                            <Group style={ { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' } }>
                                { NUTRITION_FIELDS.map(field => (
                                    <NumberInput
                                        key={ field.name }
                                        label={ field.label }
                                        min={ 0 }
                                        max={ 9999 }
                                        allowDecimal={ field.allowDecimal }
                                        decimalScale={ field.allowDecimal ? 2 : 0 }
                                        classNames={ { control: NIclasses.control } }
                                        { ...form.getInputProps(field.name) }
                                        styles={ form.errors[field.name] ? errorInputStyles : {} }
                                    />
                                )) }
                            </Group>
                            { buttons }
                        </Fieldset>
                    ) }

                    { step === 2 && (
                        <Fieldset legend="Ingredients" disabled={ busy }>
                            <JsonListInput form={ form } field="ingredients" label="Ingredients" />
                            { buttons }
                        </Fieldset>
                    ) }

                    { step === 3 && (
                        <Fieldset legend="Method" disabled={ busy }>
                            <JsonListInput form={ form } field="method" label="Method" />
                            { buttons }
                        </Fieldset>
                    ) }

                    { step === 4 && (
                        <Fieldset legend="Image (Optional)" disabled={ busy }>
                            <ImageDropzone
                                file={ imageFile }
                                onFileChange={ setImageFile }
                                currentSrc={ recipeImageUrl(form.values.imageFilename) }
                                onRemoveCurrent={ isEdit ? () => form.setFieldValue('imageFilename', null) : undefined }
                                disabled={ busy }
                            />
                            { buttons }
                        </Fieldset>
                    ) }

                    { step === 5 && (
                        <Fieldset legend="Additional Notes" disabled={ busy }>
                            <JsonListInput form={ form } field="notes" label="Notes (Optional)" />
                            { buttons }
                        </Fieldset>
                    ) }
                </form>
            </ScrollArea>
            <Group gap={ 5 } justify="center" style={ { marginTop: 'auto', width: '100%' } }>
                { progressValues.map((progress, index) => (
                    <Progress
                        key={ index }
                        size="md"
                        color={ progress === 100 ? Colours.status.success : Colours.status.warning }
                        value={ progress }
                        transitionDuration={ 200 }
                        style={ { flex: 1 } }
                        striped
                        animated
                    />
                )) }
            </Group>
        </Page>
    );
}

RecipeForm.propTypes = {
    recipeId: PropTypes.oneOfType([ PropTypes.number, PropTypes.string ])
};
