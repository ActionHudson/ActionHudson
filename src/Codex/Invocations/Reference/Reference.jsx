import { Code, Stack, Tabs } from '@mantine/core';
import sortBy from 'lodash/sortBy';
import { DataTable } from 'mantine-datatable';
import { useMemo, useState } from 'react';
import 'mantine-datatable/styles.css';
import '@mantine/core/styles.layer.css';
import 'mantine-datatable/styles.layer.css';

import useFetchJson from '../../../Helpers/useFetchJson';
import { Colours } from '../../ArcaneThreads/Colours';
import '../../Runes/DataTable/DataTable.css';
import FilterControls from '../../Enchantments/FilterControls/FilterControls';
import Page from '../../Grimoires/Page/Page';
import Icon from '../../Runes/Icon/Icon';
import PageLoader from '../../Runes/PageLoader/PageLoader';

const TAB_CONFIG = {
    vessels: {
        dbType: 'vessel',
        filterKeys: [ 'vesselType', 'material', 'size' ],
        columns: [
            { accessor: 'vesselType', title: 'Type', sortable: true },
            { accessor: 'material', title: 'Material', sortable: true },
            {
                accessor: 'weightValue',
                title: 'Weight',
                sortable: true,
                render: ({ weightValue, weightUnit }) => (
                    <span>
                        { weightValue }
                        { ' ' }
                        <Code>
                            { weightUnit }
                        </Code>
                    </span>
                )
            },
            { accessor: 'size', title: 'Size', sortable: true }
        ],
        transform: item => {
            const parsed = typeof item.data === 'string'
                ? JSON.parse(item.data)
                : item.data;
            return {
                id: item.id,
                vesselType: parsed.type,
                material: parsed.material,
                size: parsed.size,
                weightValue: parsed.weight?.value,
                weightUnit: parsed.weight?.unit,
                capacityValue: parsed.capacity?.value,
                capacityUnit: parsed.capacity?.unit
            };
        }
    },
    temperature: {
        dbType: 'temp',
        filterKeys: ['category'],
        columns: [
            { accessor: 'category', title: 'Category', sortable: true },
            { accessor: 'setting', title: 'Setting', sortable: true },
            {
                accessor: 'value',
                title: 'Degrees',
                sortable: true,
                render: ({ value, unit }) => (
                    <span>
                        { value }
                        { ' ' }
                        <Code>
                            { unit || '°C' }
                        </Code>
                    </span>
                )
            }
        ],
        transform: item => {
            const parsed = typeof item.data === 'string'
                ? JSON.parse(item.data)
                : item.data;
            return {
                id: item.id,
                category: parsed.category,
                setting: parsed.setting,
                value: parsed.value,
                unit: parsed.unit
            };
        }
    }
};

export default function Reference () {
    const [ activeTab, setActiveTab ] = useState('vessels');
    const { data, loading } = useFetchJson('/aether/manifest.php?table=references');
    const rawData = useMemo(() => Array.isArray(data) ? data : [], [data]);
    const [ selected, setSelected ] = useState([]);
    const [ sortStatus, setSortStatus ] = useState({
        columnAccessor: '',
        direction: 'asc'
    });

    const currentConfig = TAB_CONFIG[activeTab];

    const initialRecords = useMemo(() => {
        if (!currentConfig?.dbType) {
            return [];
        }
        return rawData
            .filter(item => item.type === currentConfig.dbType)
            .map(currentConfig.transform);
    }, [ rawData, currentConfig ]);

    const groupedData = useMemo(() => {
        if (!currentConfig?.filterKeys) {
            return [];
        }
        const groups = {};
        currentConfig.filterKeys.forEach(key => {
            groups[key] = new Set();
            initialRecords.forEach(record => {
                if (record[key]) {
                    groups[key].add(String(record[key]));
                }
            });
        });

        return Object.entries(groups).map(([ group, itemsSet ]) => ({
            group,
            items: Array.from(itemsSet).filter(Boolean)
        }));
    }, [ initialRecords, currentConfig ]);

    const valueToGroup = useMemo(() => {
        const map = {};
        groupedData.forEach(g => {
            g.items.forEach(item => {
                map[item] = g.group;
            });
        });
        return map;
    }, [groupedData]);

    const records = useMemo(() => {
        let filtered = initialRecords;

        if (selected.length > 0) {
            const selectionsByGroup = selected.reduce((acc, val) => {
                const group = valueToGroup[val];
                if (group) {
                    acc[group] ||= new Set();
                    acc[group].add(val);
                }
                return acc;
            }, {});

            filtered = filtered.filter(
                record => Object.entries(selectionsByGroup).every(
                    ([ group, valuesSet ]) => valuesSet.has(
                        String(record[group])
                    )
                )
            );
        }

        if (sortStatus.columnAccessor) {
            const sorted = sortBy(filtered, sortStatus.columnAccessor);
            filtered = sortStatus.direction === 'desc'
                ? sorted.reverse()
                : sorted;
        }

        return filtered;
    }, [ initialRecords, selected, valueToGroup, sortStatus ]);

    const handleTabChange = val => {
        setActiveTab(val);
        setSelected([]);
        setSortStatus({ columnAccessor: '', direction: 'asc' });
    };

    return (
        <Page style={ { position: 'relative' } }>
            <PageLoader visible={ loading } />
            <Tabs
                color={ Colours.accent.primary }
                value={ activeTab }
                onChange={ handleTabChange }
                style={
                    {
                        display: 'flex',
                        flexDirection: 'column',
                        flex: 1,
                        minHeight: 0
                    }
                }
            >
                <Tabs.List>
                    <Tabs.Tab
                        value="vessels"
                        leftSection={
                            <Icon
                                style={ { color: Colours.accent.primary } }
                                icon="IconBowlFilled"
                                size={ 16 }
                            />
                        }
                    >
                        Vessels
                    </Tabs.Tab>
                    <Tabs.Tab
                        value="temperature"
                        leftSection={
                            <Icon
                                style={ { color: Colours.accent.primary } }
                                icon="IconTemperaturePlusFilled"
                                size={ 16 }
                            />
                        }
                    >
                        Temperature
                    </Tabs.Tab>
                </Tabs.List>

                <Tabs.Panel
                    value={ activeTab }
                    style={
                        {
                            flex: 1,
                            minHeight: 0,
                            display: 'flex',
                            flexDirection: 'column'
                        }
                    }
                >
                    <Stack gap="md" pt="md" style={ { flex: 1, minHeight: 0 } }>
                        { currentConfig && (
                            <FilterControls
                                data={ groupedData }
                                selected={ selected }
                                setSelected={ setSelected }
                                sortStatus={ sortStatus }
                                setSortStatus={ setSortStatus }
                            />
                        ) }
                        <div style={ { flex: 1, minHeight: 0 } }>
                            { currentConfig && (
                                <DataTable
                                    textSelectionDisabled
                                    withTableBorder
                                    withColumnBorders
                                    striped
                                    highlightOnHover
                                    records={ records }
                                    sortStatus={ sortStatus }
                                    onSortStatusChange={ setSortStatus }
                                    columns={ currentConfig.columns }
                                    className="custom-table-scroll"
                                    styles={ {
                                        table: {
                                            '--mantine-datatable-striped-color': Colours.accent.primaryTint,
                                            '--mantine-datatable-highlight-on-hover-color': Colours.accent.primaryTintStrong
                                        }
                                    } }
                                    sortIcons={ {
                                        sorted: <Icon
                                            icon="IconChevronUp"
                                            size={ 14 }
                                            color={ Colours.accent.primary }
                                        />,
                                        unsorted: <Icon
                                            icon="IconSelector"
                                            size={ 14 }
                                            color={ Colours.accent.primary }
                                        />
                                    } }
                                />
                            ) }
                        </div>
                    </Stack>
                </Tabs.Panel>
            </Tabs>
        </Page>
    );
}
