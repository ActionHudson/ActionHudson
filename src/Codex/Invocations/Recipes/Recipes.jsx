import { Group } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { useAuth } from '../../../Auth/useAuth';
import {
    addFavorite,
    getAllFavorites,
    removeFavorite
} from '../../../Helpers/IndexedDB';
import { recipeImageUrl } from '../../../Helpers/recipeData';
import useFetchJson from '../../../Helpers/useFetchJson';
import { RecipeCard } from '../../Enchantments/RecipeCard/RecipeCard';
import Page from '../../Grimoires/Page/Page';
import Button from '../../Runes/Button/Button';
import PageLoader from '../../Runes/PageLoader/PageLoader';
import ScrollArea from '../../Runes/ScrollArea/ScrollArea';
import SimpleGrid from '../../Runes/SimpleGrid/SimpleGrid';

export default function Recipes () {
    const { isLoggedIn } = useAuth();
    const { data, loading } = useFetchJson('/aether/manifest.php?table=recipes');
    const recipes = Array.isArray(data) ? data : [];
    const [ favorites, setFavorites ] = useState(new Set());

    useEffect(() => {
        let isMounted = true;
        getAllFavorites().then(saved => {
            if (isMounted) {
                setFavorites(new Set(saved));
            }
        });
        return () => {
            isMounted = false;
        };
    }, []);

    const handleBookmarkToggle = async (e, id) => {
        e.preventDefault();
        e.stopPropagation();

        const key = String(id);
        const next = new Set(favorites);
        if (next.has(key)) {
            next.delete(key);
            await removeFavorite(key);
        } else {
            next.add(key);
            await addFavorite(key);
        }
        setFavorites(next);
    };

    const isSmall = useMediaQuery('(min-width: 768px)');
    const isLarge = useMediaQuery('(min-width: 1200px)');

    return (
        <Page gap={ 0 } style={ { position: 'relative', minHeight: 0 } }>
            <PageLoader visible={ loading } />
            { isLoggedIn && (
                <Group justify="flex-end" mb="xs">
                    <Button
                        component={ Link }
                        to="/recipes/add"
                        label="Add recipe"
                    />
                </Group>
            ) }
            <ScrollArea style={ { flex: 1, minHeight: 0 } }>
                <SimpleGrid
                    cols={ isSmall ? isLarge ? 6 : 3 : 1 }
                    spacing="xs"
                >
                    { recipes.map(recipe => (
                        <RecipeCard
                            key={ recipe.id }
                            recipeId={ recipe.id }
                            recipeTitle={ recipe.recipe_name }
                            recipeImage={ recipeImageUrl(recipe.image_filename) ?? undefined }
                            isBookmarked={ favorites.has(String(recipe.id)) }
                            handleBookmarkToggle={ handleBookmarkToggle }
                        />
                    )) }
                </SimpleGrid>
            </ScrollArea>
        </Page>
    );
}
