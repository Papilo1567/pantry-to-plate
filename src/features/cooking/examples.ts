import pasta from "@/assets/tomato-pasta.jpg";
import rice from "@/assets/fried-rice.jpg";
import omelette from "@/assets/omelette.jpg";
import type { Recipe } from "./contracts";
export const examples: (Recipe & { image: string; category: string })[] = [
  {
    title: "Tomato & basil pasta",
    description: "A little comfort, a lot of fresh flavor.",
    minutes: 25,
    ingredients: [
      "200g spaghetti",
      "250g tomatoes",
      "2 garlic cloves",
      "Fresh basil",
      "2 tbsp olive oil",
      "Salt",
      "Water",
      "Parmesan (optional)",
    ],
    equipment: ["Stove", "Pot", "Frying pan", "Knife", "Cutting board", "Colander"],
    missing: [],
    steps: [
      "Bring a pot of salted water to a boil. Cook spaghetti according to its package instructions.",
      "Chop tomatoes and garlic. Warm olive oil in a pan; cook garlic gently for 1 minute, then add tomatoes and simmer for 10 minutes.",
      "Drain the pasta, reserving a little cooking water. Toss with the sauce and basil. Add cooking water as needed and serve with optional parmesan.",
    ],
    source: "Pantry to Plate recipe",
    url: "",
    image: pasta,
    category: "Weeknight favorite",
  },
  {
    title: "Easy vegetable fried rice",
    description: "Your leftover rice, with a fresh start.",
    minutes: 20,
    ingredients: [
      "2 cups cooked, chilled rice",
      "1 cup mixed vegetables",
      "2 eggs",
      "1 tbsp oil",
      "1 tbsp soy sauce",
    ],
    equipment: ["Stove", "Frying pan", "Spatula"],
    missing: [],
    steps: [
      "Heat oil in a frying pan. Cook the mixed vegetables for 4–5 minutes until tender.",
      "Push vegetables aside, add beaten eggs and scramble until fully cooked.",
      "Stir in the chilled rice and soy sauce. Cook until steaming hot throughout. Use properly refrigerated leftover rice, and reheat only once.",
    ],
    source: "Pantry to Plate recipe",
    url: "",
    image: rice,
    category: "Use up leftovers",
  },
  {
    title: "Spinach & mushroom omelette",
    description: "Simple ingredients. A lovely little meal.",
    minutes: 15,
    ingredients: ["2 eggs", "Handful of spinach", "4 mushrooms", "1 tsp oil", "Salt"],
    equipment: ["Stove", "Frying pan", "Knife", "Cutting board", "Bowl", "Fork", "Spatula"],
    missing: [],
    steps: [
      "Slice the mushrooms. Heat oil in a pan and cook mushrooms for 4–5 minutes. Add spinach and let it wilt.",
      "Beat eggs with a little salt in a bowl. Pour into the pan and cook gently until set throughout.",
      "Fold with a spatula and serve. For higher-risk people, use pasteurized eggs and cook until firm.",
    ],
    source: "Pantry to Plate recipe",
    url: "",
    image: omelette,
    category: "Quick & satisfying",
  },
];
