import { LoadingOverlay } from '@mantine/core';
import PropTypes from 'prop-types';

import { Colours } from '../../ArcaneThreads/Colours';

/**
 * Full-area loading spinner used while a page fetches its data.
 * @example
 * <PageLoader visible={loading} />
 * @param {Object} props
 * @param {boolean} props.visible
 */
export default function PageLoader ({ visible }) {
    return (
        <LoadingOverlay
            visible={ visible }
            zIndex={ 1000 }
            overlayProps={ { radius: 'sm', blur: 1 } }
            loaderProps={ { size: 200, color: Colours.accent.primary, type: 'oval' } }
            style={ { flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 } }
        />
    );
}

PageLoader.propTypes = {
    visible: PropTypes.bool.isRequired
};
