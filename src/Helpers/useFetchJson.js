import { useEffect, useState } from 'react';

import { notify } from '../Codex/ArcaneThreads/Notify';

// Pass a null url to skip fetching.
export default function useFetchJson (url, errorMessage = 'Failed to connect to database.') {
    const [ result, setResult ] = useState({ url: null, data: null, error: null });

    useEffect(() => {
        if (!url) {
            return undefined;
        }

        const controller = new AbortController();

        fetch(url, { signal: controller.signal })
            .then(res => {
                if (!res.ok) {
                    throw new Error(`Status: ${ res.status }`);
                }
                return res.json();
            })
            .then(data => {
                if (data?.error) {
                    throw new Error(data.error);
                }
                setResult({ url, data, error: null });
            })
            .catch(error => {
                if (error.name === 'AbortError') {
                    return;
                }
                notify.error('Error!', errorMessage);
                console.error(url, error);
                setResult({ url, data: null, error });
            });

        return () => controller.abort();
    }, [ url, errorMessage ]);

    const isCurrent = result.url === url;

    return {
        data: isCurrent ? result.data : null,
        error: isCurrent ? result.error : null,
        loading: Boolean(url) && !isCurrent
    };
}
