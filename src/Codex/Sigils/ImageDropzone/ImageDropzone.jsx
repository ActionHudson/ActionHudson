import { Button, Group, Image, Stack, Text } from '@mantine/core';
import { Dropzone } from '@mantine/dropzone';
import PropTypes from 'prop-types';
import { useEffect, useRef, useState } from 'react';

import { RECIPE_IMAGE_MAX_BYTES, RECIPE_IMAGE_TYPES } from '../../../Helpers/recipeImage';
import { Colours } from '../../ArcaneThreads/Colours';
import { notify } from '../../ArcaneThreads/Notify';
import Icon from '../../Runes/Icon/Icon';

/**
 * Drop or pick one image, with a preview. The file is only held here;
 * the page uploads it when the form is submitted.
 * @example
 * <ImageDropzone file={file} onFileChange={setFile} currentSrc="/data/recipeImages/x.jpg" onRemoveCurrent={...} />
 * @param {Object} props
 * @param {File|null} props.file The newly chosen file, if any.
 * @param {function} props.onFileChange Called with the chosen File, or null to clear it.
 * @param {string|null} [props.currentSrc] URL of the image already saved, shown when no new file is chosen.
 * @param {function} [props.onRemoveCurrent] When given, shows a button to remove the saved image.
 * @param {boolean} [props.disabled=false]
 */
export default function ImageDropzone ({
    file = null,
    onFileChange,
    currentSrc = null,
    onRemoveCurrent = undefined,
    disabled = false
}) {
    const [ preview, setPreview ] = useState(null);
    const urlRef = useRef(null);

    // Free the last preview URL when the component goes away.
    useEffect(() => () => {
        if (urlRef.current) {
            URL.revokeObjectURL(urlRef.current);
        }
    }, []);

    const handleDrop = files => {
        const chosen = files[0] ?? null;
        if (urlRef.current) {
            URL.revokeObjectURL(urlRef.current);
        }
        urlRef.current = chosen ? URL.createObjectURL(chosen) : null;
        setPreview(chosen ? { file: chosen, url: urlRef.current } : null);
        onFileChange(chosen);
    };

    // Only show the preview while the parent still holds the same file.
    const previewUrl = preview && preview.file === file ? preview.url : null;

    const handleReject = rejections => {
        const code = rejections[0]?.errors[0]?.code;
        const message = code === 'file-too-large'
            ? 'Images must be 5 MB or smaller.'
            : code === 'file-invalid-type'
                ? 'Only JPEG, PNG or WebP images are allowed.'
                : 'That file could not be used.';
        notify.error('Image not accepted', message);
    };

    const shownSrc = previewUrl || currentSrc;

    return (
        <Stack gap="xs">
            <Dropzone
                onDrop={ handleDrop }
                onReject={ handleReject }
                maxSize={ RECIPE_IMAGE_MAX_BYTES }
                accept={ RECIPE_IMAGE_TYPES }
                multiple={ false }
                disabled={ disabled }
            >
                <Group justify="center" gap="md" mih={ 120 } style={ { pointerEvents: 'none' } }>
                    <Dropzone.Accept>
                        <Icon icon="IconUpload" size="xl" color={ Colours.accent.primary } />
                    </Dropzone.Accept>
                    <Dropzone.Reject>
                        <Icon icon="IconX" size="xl" color={ Colours.status.error } />
                    </Dropzone.Reject>
                    <Dropzone.Idle>
                        <Icon icon="IconPhoto" size="xl" color={ Colours.disabled } />
                    </Dropzone.Idle>
                    <div>
                        <Text size="md">Drag an image here or click to choose one</Text>
                        <Text size="sm" c="dimmed">JPEG, PNG or WebP, up to 5 MB</Text>
                    </div>
                </Group>
            </Dropzone>

            { shownSrc && (
                <Image src={ shownSrc } alt="Recipe image preview" radius="md" mah={ 240 } fit="contain" />
            ) }

            { file && (
                <Group justify="space-between">
                    <Text size="sm" c="dimmed" truncate>
                        { file.name }
                    </Text>
                    <Button
                        size="xs"
                        variant="subtle"
                        color={ Colours.status.error }
                        onClick={ () => handleDrop([]) }
                        disabled={ disabled }
                    >
                        Clear
                    </Button>
                </Group>
            ) }

            { !file && currentSrc && onRemoveCurrent && (
                <Group justify="flex-end">
                    <Button
                        size="xs"
                        variant="subtle"
                        color={ Colours.status.error }
                        onClick={ onRemoveCurrent }
                        disabled={ disabled }
                    >
                        Remove saved image
                    </Button>
                </Group>
            ) }
        </Stack>
    );
}

ImageDropzone.propTypes = {
    file: PropTypes.instanceOf(File),
    onFileChange: PropTypes.func.isRequired,
    currentSrc: PropTypes.string,
    onRemoveCurrent: PropTypes.func,
    disabled: PropTypes.bool
};
