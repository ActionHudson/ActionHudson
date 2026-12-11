import {
    Box, Button, Fieldset, Group, Input, JsonInput, NumberInput,
    Progress, Rating, Select, Slider, Stack, TextInput
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { useState } from 'react';

import { saveRecipe } from '../../../Helpers/recipeImage';
import {
    buildRecipeData, firstStepWithErrors, NUTRITION_FIELDS, RECIPE_TYPES,
    validateRecipe, validateRecipeStep
} from '../../../Helpers/recipeValidation';
import { Colours } from '../../ArcaneThreads/Colours';
import { notify } from '../../ArcaneThreads/Notify';
import Icon from '../../Runes/Icon/Icon';
import NIclasses from '../../Runes/NumberInput/NumberInput.module.css';
import ScrollArea from '../../Runes/ScrollArea/ScrollArea';
import ImageDropzone from '../../Sigils/ImageDropzone/ImageDropzone';
import MSclasses from '../../Sigils/MultiSelect/MultiSelect.module.css';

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

const gradientProps = { from: '#FF6B9D', to: '#D7467B', deg: 45 };

export default function RecipeAdd () {
    const [ step, setStep ] = useState(0);
    const [ submitting, setSubmitting ] = useState(false);
    const [ imageFile, setImageFile ] = useState(null);

    const form = useForm({
        initialValues: {
            recipeName: '', rating: 3, recipeType: '', source: '', serves: 4, prepTime: 0, cookTime: 0,
            kcal: 0, fat: 0, saturates: 0, carbs: 0, sugars: 0, fibre: 0, protein: 0, salt: 0,
            ingredients: '', method: '', notes: ''
        },

        // Submit checks every step; Next checks only the current one.
        validate: values => validateRecipe(values)
    });

    const nextStep = () => {
        const errors = validateRecipeStep(step, form.values);
        form.setErrors(errors);
        if (Object.keys(errors).length === 0) {
            setStep(current => Math.min(current + 1, 5));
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
        setSubmitting(true);
        try {
            // Recipe and image go up together: the server keeps the image
            // only if the recipe is saved.
            await saveRecipe(buildRecipeData(values), imageFile);

            notify.success('Recipe added successfully!');
            form.reset();
            setImageFile(null);
            setStep(0);
        } catch (err) {
            notify.error('Failed to add recipe.', err.message);
        } finally {
            setSubmitting(false);
        }
    };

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

    return (
        <Stack style={ {
            backgroundColor: 'white',
            padding: '1rem',
            borderRadius: '0.5rem',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            maxWidth: 600
        } }>
            <ScrollArea>
                <Box style={ { flex: 1 } }>
                    <form onSubmit={ form.onSubmit(handleSubmit, handleInvalid) }>
                        { step === 0 && (
                            <Fieldset legend="Basic Information" disabled={ submitting }>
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
                                    <Button variant="gradient" gradient={ gradientProps } onClick={ nextStep }>
                                        Next Section
                                    </Button>
                                </Stack>
                            </Fieldset>
                        ) }

                        { step === 1 && (
                            <Fieldset legend="Nutritional Information" disabled={ submitting }>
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
                                <Group grow mt="md">
                                    <Button variant="outline" color={ Colours.accent.primary } onClick={ prevStep }>Back</Button>
                                    <Button variant="gradient" gradient={ gradientProps } onClick={ nextStep }>Next</Button>
                                </Group>
                            </Fieldset>
                        ) }

                        { step === 2 && (
                            <Fieldset legend="Ingredients" disabled={ submitting }>
                                <Stack gap="xs">
                                    <JsonInput
                                        label="Ingredients"
                                        validationError="Invalid JSON"
                                        formatOnBlur
                                        autosize
                                        minRows={ 4 }
                                        maxRows={ 20 }
                                        { ...form.getInputProps('ingredients') }
                                        styles={ form.errors.ingredients ? errorInputStyles : {} }
                                        placeholder={ `[\n  {\n    "amount": 1,\n    "unit": "pcs",\n    "item": "Onion",\n    "prep": "thinly sliced"\n  }\n]` }
                                    />
                                    <Group grow mt="md">
                                        <Button variant="outline" color={ Colours.accent.primary } onClick={ prevStep }>Back</Button>
                                        <Button variant="gradient" gradient={ gradientProps } onClick={ nextStep }>Next</Button>
                                    </Group>
                                </Stack>
                            </Fieldset>
                        ) }

                        { step === 3 && (
                            <Fieldset legend="Method" disabled={ submitting }>
                                <Stack gap="xs">
                                    <JsonInput
                                        label="Method"
                                        validationError="Invalid JSON"
                                        formatOnBlur
                                        autosize
                                        minRows={ 4 }
                                        maxRows={ 20 }
                                        { ...form.getInputProps('method') }
                                        styles={ form.errors.method ? errorInputStyles : {} }
                                        placeholder={ `[\n  "Whisk all the ingredients together in a large bowl.",\n  "Transfer to a small pot and simmer for 10 minutes."\n]` }
                                    />
                                    <Group grow mt="md">
                                        <Button variant="outline" color={ Colours.accent.primary } onClick={ prevStep }>Back</Button>
                                        <Button variant="gradient" gradient={ gradientProps } onClick={ nextStep }>Next</Button>
                                    </Group>
                                </Stack>
                            </Fieldset>
                        ) }

                        { step === 4 && (
                            <Fieldset legend="Image (Optional)" disabled={ submitting }>
                                <Stack gap="xs">
                                    <ImageDropzone
                                        file={ imageFile }
                                        onFileChange={ setImageFile }
                                        disabled={ submitting }
                                    />
                                    <Group grow mt="md">
                                        <Button variant="outline" color={ Colours.accent.primary } onClick={ prevStep }>Back</Button>
                                        <Button variant="gradient" gradient={ gradientProps } onClick={ nextStep }>Next</Button>
                                    </Group>
                                </Stack>
                            </Fieldset>
                        ) }

                        { step === 5 && (
                            <Fieldset legend="Additional Notes" disabled={ submitting }>
                                <Stack gap="xs">
                                    <JsonInput
                                        label="Notes (Optional)"
                                        validationError="Invalid JSON"
                                        formatOnBlur
                                        autosize
                                        minRows={ 4 }
                                        maxRows={ 20 }
                                        { ...form.getInputProps('notes') }
                                        styles={ form.errors.notes ? errorInputStyles : {} }
                                        placeholder={ `[\n  "Best served with crusty bread."\n]` }
                                    />
                                    <Group grow mt="md">
                                        <Button variant="outline" color={ Colours.accent.primary } onClick={ prevStep }>Back</Button>
                                        <Button
                                            type="submit"
                                            variant="gradient"
                                            gradient={ gradientProps }
                                            loading={ submitting }
                                            rightSection={ <Icon icon="IconCloudUpload" stroke={ 2.5 } /> }
                                        >
                                            Submit
                                        </Button>
                                    </Group>
                                </Stack>
                            </Fieldset>
                        ) }
                    </form>
                </Box>
            </ScrollArea>
            <Group gap={ 5 } mt="xs" justify="center" style={ { marginTop: 'auto', width: '100%' } }>
                { progressValues.map((progress, index) => (
                    <Progress
                        key={ index }
                        size="md"
                        color={ progress === 100 ? Colours.status.success : progress < 50 ? Colours.status.error : Colours.status.warning }
                        value={ progress }
                        transitionDuration={ 200 }
                        style={ { flex: 1 } }
                        striped
                        animated
                    />
                )) }
            </Group>
        </Stack>
    );
}
