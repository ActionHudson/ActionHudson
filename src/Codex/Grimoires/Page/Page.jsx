import { Stack } from '@mantine/core';
import PropTypes from 'prop-types';

import { Colours } from '../../ArcaneThreads/Colours';

const pageStyle = {
    backgroundColor: Colours.secondary,
    padding: '1rem',
    borderRadius: '0.5rem',
    height: '100%',
    display: 'flex',
    flexDirection: 'column'
};

/**
 * The white rounded panel most pages sit in.
 * @example
 * <Page><Title>Hello</Title></Page>
 * @param {Object} props
 * @param {React.ReactNode} props.children
 * @param {Object} [props.style] Merged over the default panel style.
 */
export default function Page ({ children = null, style = undefined, ...props }) {
    return (
        <Stack style={ { ...pageStyle, ...style } } { ...props }>
            { children }
        </Stack>
    );
}

Page.propTypes = {
    children: PropTypes.node,
    style: PropTypes.object
};
