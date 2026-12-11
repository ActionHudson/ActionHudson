import { useParams } from 'react-router-dom';

import RecipeForm from '../../Enchantments/RecipeForm/RecipeForm';

export default function RecipeEdit () {
    const { id } = useParams();

    return <RecipeForm key={ id } recipeId={ id } />;
}
