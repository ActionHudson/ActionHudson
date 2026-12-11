import { Badge, Stack, Text } from '@mantine/core';

import { useAuth } from '../../../Auth/useAuth';
import Page from '../../Grimoires/Page/Page';

export default function Landing () {
    const { isLoggedIn, role } = useAuth();

    return (
        <Page>
            { isLoggedIn ? (
                <Stack gap="xs">
                    <Text fw={ 500 } c="green">
                        Status: Authenticated
                    </Text>
                    <Badge color="blue" size="lg" variant="light">
                        Role:
                        { ' ' }
                        { role }
                    </Badge>
                </Stack>
            ) : (
                <Text fw={ 500 } c="red">
                    Status: Guest (Not Logged In)
                </Text>
            ) }
        </Page>
    );
}
