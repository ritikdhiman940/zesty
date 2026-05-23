import { Restaurant, MenuCategory, MenuItem } from './db.js';

export async function seedSampleRestaurants() {
  const existing = await Restaurant.countDocuments();
  if (existing > 0 && process.env.FORCE_SAMPLE_SEED !== '1') {
    console.log('Skipping sample seed: restaurants collection is not empty. Set FORCE_SAMPLE_SEED=1 to run anyway.');
    return;
  }

  const restaurants = [
    {
      name: 'Spice Garden',
      cuisine: 'North Indian',
      rating: 4.8,
      delivery_time: '25-35 min',
      delivery_fee: 30,
      min_order: 199,
      image: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=400&h=300&fit=crop',
      banner: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=1200&h=400&fit=crop',
      is_open: true,
      tags: ['Bestseller', 'Pure Veg Available', 'Family Friendly'],
      description: 'Authentic North Indian flavors — from creamy butter chicken to sizzling tandoori. Made with traditional recipes and fresh ingredients.',
      address: 'Connaught Place, New Delhi',
      geo_lat: 28.6304,
      geo_lng: 77.2177,
    },
    {
      name: 'Dosa Republic',
      cuisine: 'South Indian',
      rating: 4.7,
      delivery_time: '20-30 min',
      delivery_fee: 25,
      min_order: 149,
      image: 'https://images.unsplash.com/photo-1630383249896-424e482df921?w=400&h=300&fit=crop',
      banner: 'https://images.unsplash.com/photo-1630383249896-424e482df921?w=1200&h=400&fit=crop',
      is_open: true,
      tags: ['Pure Veg', 'South Indian', 'Quick Bites'],
      description: 'Crispy dosas and authentic South Indian delicacies made fresh daily. Traditional recipes with modern twists.',
      address: 'Rajouri Garden, New Delhi',
      geo_lat: 28.6488,
      geo_lng: 77.1225,
    },
    {
      name: 'Pizza Hub',
      cuisine: 'Italian',
      rating: 4.5,
      delivery_time: '30-40 min',
      delivery_fee: 40,
      min_order: 249,
      image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=400&h=300&fit=crop',
      banner: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=1200&h=400&fit=crop',
      is_open: true,
      tags: ['Wood Fired', 'Cheesy', 'Trending'],
      description: 'Wood-fired pizzas, cheesy pastas and authentic Italian classics. Fresh dough made daily with imported ingredients.',
      address: 'Bandra West, Mumbai',
      geo_lat: 19.0544,
      geo_lng: 72.8406,
    },
    {
      name: 'Burger Singh',
      cuisine: 'American',
      rating: 4.4,
      delivery_time: '20-30 min',
      delivery_fee: 20,
      min_order: 149,
      image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&h=300&fit=crop',
      banner: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=1200&h=400&fit=crop',
      is_open: true,
      tags: ['Budget Friendly', 'Quick Bite', 'Desi Style'],
      description: 'Desi-style burgers with Indian masala twist. Juicy patties with unique flavor combinations.',
      address: 'Sector 29, Gurgaon',
      geo_lat: 28.4673,
      geo_lng: 77.0619,
    },
    {
      name: 'Chai & Chaat House',
      cuisine: 'Street Food',
      rating: 4.6,
      delivery_time: '15-25 min',
      delivery_fee: 15,
      min_order: 99,
      image: 'https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?w=400&h=300&fit=crop',
      banner: 'https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?w=1200&h=400&fit=crop',
      is_open: true,
      tags: ['Street Food', 'Veg', 'Authentic'],
      description: 'Authentic Indian street food — pani puri, chaat, samosa, and cutting chai. Traditional flavors with hygienic preparation.',
      address: 'Chandni Chowk, Delhi',
      geo_lat: 28.6506,
      geo_lng: 77.2304,
    },
    {
      name: 'Sushi Zen',
      cuisine: 'Japanese',
      rating: 4.9,
      delivery_time: '35-45 min',
      delivery_fee: 50,
      min_order: 399,
      image: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=400&h=300&fit=crop',
      banner: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=1200&h=400&fit=crop',
      is_open: true,
      tags: ['Premium', 'Fresh Fish', 'Authentic'],
      description: 'Premium sushi and Japanese cuisine. Fresh fish imported daily with traditional preparation techniques.',
      address: 'Juhu, Mumbai',
      geo_lat: 19.1075,
      geo_lng: 72.8263,
    },
    {
      name: 'Taco Fiesta',
      cuisine: 'Mexican',
      rating: 4.3,
      delivery_time: '25-35 min',
      delivery_fee: 35,
      min_order: 199,
      image: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400&h=300&fit=crop',
      banner: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=1200&h=400&fit=crop',
      is_open: true,
      tags: ['Spicy', 'Fresh', 'Mexican'],
      description: 'Authentic Mexican tacos, burritos, and quesadillas. Fresh ingredients with bold flavors.',
      address: 'Lower Parel, Mumbai',
      geo_lat: 18.9984,
      geo_lng: 72.8226,
    },
    {
      name: 'Green Garden',
      cuisine: 'Healthy',
      rating: 4.6,
      delivery_time: '20-30 min',
      delivery_fee: 25,
      min_order: 179,
      image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&h=300&fit=crop',
      banner: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=1200&h=400&fit=crop',
      is_open: true,
      tags: ['Healthy', 'Organic', 'Vegan Options'],
      description: 'Healthy, organic meals with fresh salads, smoothies, and nutritious bowls. Perfect for health-conscious food lovers.',
      address: 'Andheri East, Mumbai',
      geo_lat: 19.1136,
      geo_lng: 72.8697,
    },
  ];

  for (const restaurantData of restaurants) {
    const restaurant = await Restaurant.create(restaurantData);

    // Create menu categories and items
    const menuData = getMenuData(restaurantData.name);
    for (const categoryData of menuData) {
      const category = await MenuCategory.create({
        restaurant_id: restaurant._id,
        name: categoryData.category,
        sort_order: 0,
      });

      for (const item of categoryData.items) {
        await MenuItem.create({
          category_id: category._id,
          restaurant_id: restaurant._id,
          ...item,
        });
      }
    }
  }

  console.log('✅ Database seeded');
}

// ─── Menu data helper ────────────────────────────────────────────
function getMenuData(restaurantName) {
  if (restaurantName === 'Spice Garden') {
    return [
      {
        category: 'Starters',
        items: [
          { name: 'Paneer Tikka', price: 249, description: 'Smoky tandoori paneer marinated with spices and grilled to perfection', image: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=300&h=200&fit=crop', rating: 4.8, is_bestseller: true, is_veg: true, prep_time: '15 min', calories: 320 },
          { name: 'Chicken Seekh Kebab', price: 299, description: 'Juicy minced chicken kebabs with aromatic spices', image: 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=300&h=200&fit=crop', rating: 4.7, is_bestseller: false, is_veg: false, prep_time: '12 min', calories: 280 },
          { name: 'Malai Tikka', price: 269, description: 'Creamy paneer tikka with mild spices and cream marinade', image: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=300&h=200&fit=crop', rating: 4.6, is_bestseller: false, is_veg: true, prep_time: '15 min', calories: 350 },
          { name: 'Fish Tikka', price: 349, description: 'Fresh fish marinated in yogurt and spices, grilled to perfection', image: 'https://images.unsplash.com/photo-1559847844-5315695dadae?w=300&h=200&fit=crop', rating: 4.8, is_bestseller: true, is_veg: false, prep_time: '18 min', calories: 290 },
        ],
      },
      {
        category: 'Main Course',
        items: [
          { name: 'Butter Chicken', price: 349, description: 'Tender chicken in rich, creamy tomato-butter gravy', image: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=300&h=200&fit=crop', rating: 4.9, is_bestseller: true, is_veg: false, prep_time: '20 min', calories: 450 },
          { name: 'Dal Makhani', price: 249, description: 'Slow-cooked black lentils in buttery, creamy gravy', image: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=300&h=200&fit=crop', rating: 4.7, is_bestseller: false, is_veg: true, prep_time: '25 min', calories: 380 },
          { name: 'Paneer Butter Masala', price: 299, description: 'Soft paneer cubes in rich, creamy tomato gravy', image: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=300&h=200&fit=crop', rating: 4.8, is_bestseller: true, is_veg: true, prep_time: '18 min', calories: 420 },
          { name: 'Chicken Biryani', price: 329, description: 'Fragrant basmati rice with tender chicken and aromatic spices', image: 'https://images.unsplash.com/photo-1563379091339-03246963d96c?w=300&h=200&fit=crop', rating: 4.7, is_bestseller: false, is_veg: false, prep_time: '30 min', calories: 520 },
        ],
      },
      {
        category: 'Breads',
        items: [
          { name: 'Butter Naan', price: 49, description: 'Soft, fluffy naan brushed with butter', image: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=300&h=200&fit=crop', rating: 4.5, is_bestseller: false, is_veg: true, prep_time: '8 min', calories: 180 },
          { name: 'Garlic Naan', price: 59, description: 'Naan topped with garlic and coriander', image: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=300&h=200&fit=crop', rating: 4.6, is_bestseller: true, is_veg: true, prep_time: '10 min', calories: 200 },
        ],
      },
      {
        category: 'Desserts',
        items: [
          { name: 'Ras Malai', price: 149, description: 'Soft cheese dumplings in sweetened cardamom syrup', image: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?w=300&h=200&fit=crop', rating: 4.8, is_bestseller: true, is_veg: true, prep_time: '5 min', calories: 280 },
          { name: 'Gulab Jamun', price: 129, description: 'Warm milk dumplings soaked in rose-flavored syrup', image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=300&h=200&fit=crop', rating: 4.7, is_bestseller: false, is_veg: true, prep_time: '5 min', calories: 320 },
        ],
      },
    ];
  }

  if (restaurantName === 'Dosa Republic') {
    return [
      {
        category: 'Dosas',
        items: [
          { name: 'Masala Dosa', price: 120, description: 'Crispy dosa filled with potato masala, served with chutney and sambar', image: 'https://images.unsplash.com/photo-1630383249896-424e482df921?w=300&h=200&fit=crop', rating: 4.5, is_bestseller: true, is_veg: true, prep_time: '12 min', calories: 380 },
          { name: 'Paneer Dosa', price: 149, description: 'Crispy dosa stuffed with spiced paneer filling', image: 'https://images.unsplash.com/photo-1630383249896-424e482df921?w=300&h=200&fit=crop', rating: 4.6, is_bestseller: true, is_veg: true, prep_time: '15 min', calories: 420 },
          { name: 'Chicken Dosa', price: 169, description: 'Crispy dosa filled with chicken masala', image: 'https://images.unsplash.com/photo-1630383249896-424e482df921?w=300&h=200&fit=crop', rating: 4.4, is_bestseller: false, is_veg: false, prep_time: '18 min', calories: 450 },
          { name: 'Cheese Dosa', price: 139, description: 'Crispy dosa topped with melted cheese', image: 'https://images.unsplash.com/photo-1630383249896-424e482df921?w=300&h=200&fit=crop', rating: 4.3, is_bestseller: false, is_veg: true, prep_time: '10 min', calories: 400 },
        ],
      },
      {
        category: 'Idli & Vada',
        items: [
          { name: 'Idli Sambar (2 pcs)', price: 80, description: 'Steamed idli with sambar and chutney', image: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=300&h=200&fit=crop', rating: 4.3, is_bestseller: false, is_veg: true, prep_time: '8 min', calories: 220 },
          { name: 'Medu Vada (2 pcs)', price: 95, description: 'Crispy lentil donuts with sambar and chutney', image: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=300&h=200&fit=crop', rating: 4.4, is_bestseller: true, is_veg: true, prep_time: '10 min', calories: 280 },
          { name: 'Idli Vada Combo', price: 129, description: 'Idli and medu vada served with sambar and chutney', image: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=300&h=200&fit=crop', rating: 4.5, is_bestseller: true, is_veg: true, prep_time: '12 min', calories: 350 },
        ],
      },
      {
        category: 'Uttapam',
        items: [
          { name: 'Onion Uttapam', price: 119, description: 'Thick dosa topped with onions and spices', image: 'https://images.unsplash.com/photo-1630383249896-424e482df921?w=300&h=200&fit=crop', rating: 4.4, is_bestseller: false, is_veg: true, prep_time: '12 min', calories: 320 },
          { name: 'Tomato Uttapam', price: 119, description: 'Thick dosa topped with tomatoes and spices', image: 'https://images.unsplash.com/photo-1630383249896-424e482df921?w=300&h=200&fit=crop', rating: 4.3, is_bestseller: false, is_veg: true, prep_time: '12 min', calories: 310 },
          { name: 'Mixed Vegetable Uttapam', price: 139, description: 'Thick dosa topped with mixed vegetables', image: 'https://images.unsplash.com/photo-1630383249896-424e482df921?w=300&h=200&fit=crop', rating: 4.5, is_bestseller: true, is_veg: true, prep_time: '15 min', calories: 340 },
        ],
      },
    ];
  }

  if (restaurantName === 'Pizza Hub') {
    return [
      {
        category: 'Classic Pizzas',
        items: [
          { name: 'Margherita Pizza', price: 299, description: 'Fresh mozzarella, tomato sauce, and basil on thin crust', image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=300&h=200&fit=crop', rating: 4.6, is_bestseller: true, is_veg: true, prep_time: '18 min', calories: 450 },
          { name: 'Pepperoni Pizza', price: 399, description: 'Spicy pepperoni, mozzarella, and tomato sauce', image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=300&h=200&fit=crop', rating: 4.7, is_bestseller: true, is_veg: false, prep_time: '20 min', calories: 520 },
          { name: 'BBQ Chicken Pizza', price: 429, description: 'Grilled chicken, BBQ sauce, onions, and cheese', image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=300&h=200&fit=crop', rating: 4.8, is_bestseller: false, is_veg: false, prep_time: '22 min', calories: 580 },
          { name: 'Veggie Supreme', price: 349, description: 'Bell peppers, onions, mushrooms, olives, and cheese', image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=300&h=200&fit=crop', rating: 4.5, is_bestseller: false, is_veg: true, prep_time: '18 min', calories: 420 },
        ],
      },
      {
        category: 'Pasta',
        items: [
          { name: 'Creamy Alfredo Pasta', price: 279, description: 'Fettuccine in creamy Alfredo sauce with parmesan', image: 'https://images.unsplash.com/photo-1551892376-c73a4e34b229?w=300&h=200&fit=crop', rating: 4.6, is_bestseller: true, is_veg: true, prep_time: '15 min', calories: 480 },
          { name: 'Chicken Pesto Pasta', price: 329, description: 'Penne pasta with grilled chicken in basil pesto sauce', image: 'https://images.unsplash.com/photo-1551892376-c73a4e34b229?w=300&h=200&fit=crop', rating: 4.7, is_bestseller: false, is_veg: false, prep_time: '18 min', calories: 520 },
          { name: 'Arrabbiata Pasta', price: 259, description: 'Penne in spicy tomato sauce with garlic and herbs', image: 'https://images.unsplash.com/photo-1551892376-c73a4e34b229?w=300&h=200&fit=crop', rating: 4.4, is_bestseller: false, is_veg: true, prep_time: '12 min', calories: 380 },
        ],
      },
      {
        category: 'Sides',
        items: [
          { name: 'Garlic Bread', price: 149, description: 'Fresh bread with garlic butter and herbs', image: 'https://images.unsplash.com/photo-1573140247632-f8fd74997d5c?w=300&h=200&fit=crop', rating: 4.3, is_bestseller: true, is_veg: true, prep_time: '8 min', calories: 280 },
          { name: 'Chicken Wings (6 pcs)', price: 249, description: 'Spicy chicken wings with buffalo sauce', image: 'https://images.unsplash.com/photo-1527477396000-e27163b481c2?w=300&h=200&fit=crop', rating: 4.5, is_bestseller: false, is_veg: false, prep_time: '15 min', calories: 420 },
        ],
      },
    ];
  }

  if (restaurantName === 'Burger Singh') {
    return [
      {
        category: 'Classic Burgers',
        items: [
          { name: 'Classic Chicken Burger', price: 179, description: 'Grilled chicken patty with lettuce, tomato, and mayo', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=300&h=200&fit=crop', rating: 4.4, is_bestseller: true, is_veg: false, prep_time: '10 min', calories: 450 },
          { name: 'Paneer Burger', price: 149, description: 'Spiced paneer patty with veggies and special sauce', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=300&h=200&fit=crop', rating: 4.5, is_bestseller: true, is_veg: true, prep_time: '12 min', calories: 380 },
          { name: 'Double Chicken Burger', price: 249, description: 'Two chicken patties with cheese and all the fixings', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=300&h=200&fit=crop', rating: 4.6, is_bestseller: false, is_veg: false, prep_time: '12 min', calories: 620 },
          { name: 'Spicy Chicken Burger', price: 189, description: 'Spicy chicken patty with jalapenos and hot sauce', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=300&h=200&fit=crop', rating: 4.3, is_bestseller: false, is_veg: false, prep_time: '10 min', calories: 480 },
        ],
      },
      {
        category: 'Special Burgers',
        items: [
          { name: 'Masala Chicken Burger', price: 199, description: 'Chicken patty with Indian spices and mint chutney', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=300&h=200&fit=crop', rating: 4.7, is_bestseller: true, is_veg: false, prep_time: '12 min', calories: 460 },
          { name: 'Paneer Tikka Burger', price: 169, description: 'Tandoori paneer patty with spicy mayo', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=300&h=200&fit=crop', rating: 4.5, is_bestseller: false, is_veg: true, prep_time: '15 min', calories: 420 },
          { name: 'BBQ Chicken Burger', price: 209, description: 'Chicken patty with BBQ sauce and onion rings', image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=300&h=200&fit=crop', rating: 4.4, is_bestseller: false, is_veg: false, prep_time: '12 min', calories: 500 },
        ],
      },
      {
        category: 'Sides',
        items: [
          { name: 'French Fries', price: 89, description: 'Crispy golden fries with sea salt', image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=300&h=200&fit=crop', rating: 4.2, is_bestseller: true, is_veg: true, prep_time: '8 min', calories: 320 },
          { name: 'Onion Rings', price: 99, description: 'Crispy battered onion rings', image: 'https://images.unsplash.com/photo-1639024471283-03518883512d?w=300&h=200&fit=crop', rating: 4.1, is_bestseller: false, is_veg: true, prep_time: '10 min', calories: 280 },
          { name: 'Chicken Nuggets (6 pcs)', price: 149, description: 'Crispy chicken nuggets with dipping sauce', image: 'https://images.unsplash.com/photo-1562967914-608f82629710?w=300&h=200&fit=crop', rating: 4.3, is_bestseller: false, is_veg: false, prep_time: '12 min', calories: 380 },
        ],
      },
    ];
  }

  if (restaurantName === 'Chai & Chaat House') {
    return [
      {
        category: 'Chaat',
        items: [
          { name: 'Pani Puri (6 pcs)', price: 79, description: 'Crispy puris filled with spiced water, potatoes, and chutneys', image: 'https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?w=300&h=200&fit=crop', rating: 4.6, is_bestseller: true, is_veg: true, prep_time: '5 min', calories: 180 },
          { name: 'Bhel Puri', price: 89, description: 'Mixed puffed rice with vegetables and tangy chutneys', image: 'https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?w=300&h=200&fit=crop', rating: 4.4, is_bestseller: true, is_veg: true, prep_time: '8 min', calories: 220 },
          { name: 'Sev Puri', price: 95, description: 'Crispy puris topped with potatoes, chutneys, and sev', image: 'https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?w=300&h=200&fit=crop', rating: 4.5, is_bestseller: false, is_veg: true, prep_time: '8 min', calories: 240 },
          { name: 'Dahi Bhalla', price: 99, description: 'Soft lentil dumplings in yogurt with chutneys', image: 'https://images.unsplash.com/photo-1601050690117-94f5f6fa8bd7?w=300&h=200&fit=crop', rating: 4.3, is_bestseller: false, is_veg: true, prep_time: '10 min', calories: 260 },
        ],
      },
      {
        category: 'Samosa & Snacks',
        items: [
          { name: 'Punjabi Samosa (2 pcs)', price: 49, description: 'Crispy pastries filled with spiced potatoes and peas', image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=300&h=200&fit=crop', rating: 4.4, is_bestseller: true, is_veg: true, prep_time: '5 min', calories: 280 },
          { name: 'Chicken Samosa (2 pcs)', price: 69, description: 'Crispy pastries filled with spiced chicken', image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=300&h=200&fit=crop', rating: 4.3, is_bestseller: false, is_veg: false, prep_time: '5 min', calories: 320 },
          { name: 'Kachori (2 pcs)', price: 59, description: 'Crispy pastries filled with spiced lentils', image: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=300&h=200&fit=crop', rating: 4.2, is_bestseller: false, is_veg: true, prep_time: '5 min', calories: 300 },
        ],
      },
      {
        category: 'Beverages',
        items: [
          { name: 'Cutting Chai', price: 25, description: 'Traditional Indian tea with milk and spices', image: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=300&h=200&fit=crop', rating: 4.1, is_bestseller: true, is_veg: true, prep_time: '3 min', calories: 80 },
          { name: 'Masala Chai', price: 35, description: 'Spiced tea with aromatic Indian spices', image: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=300&h=200&fit=crop', rating: 4.2, is_bestseller: false, is_veg: true, prep_time: '3 min', calories: 90 },
          { name: 'Lassi (Sweet)', price: 59, description: 'Thick yogurt drink with cardamom and nuts', image: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?w=300&h=200&fit=crop', rating: 4.3, is_bestseller: false, is_veg: true, prep_time: '2 min', calories: 180 },
        ],
      },
    ];
  }

  if (restaurantName === 'Sushi Zen') {
    return [
      {
        category: 'Sushi Rolls',
        items: [
          { name: 'California Roll', price: 449, description: 'Crab, avocado, cucumber, and sesame seeds', image: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=300&h=200&fit=crop', rating: 4.8, is_bestseller: false, is_veg: false, prep_time: '15 min', calories: 320 },
          { name: 'Spicy Tuna Roll', price: 499, description: 'Fresh tuna with spicy mayo and cucumber', image: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=300&h=200&fit=crop', rating: 4.9, is_bestseller: true, is_veg: false, prep_time: '15 min', calories: 380 },
          { name: 'Vegetable Roll', price: 349, description: 'Avocado, cucumber, carrot, and pickled radish', image: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=300&h=200&fit=crop', rating: 4.6, is_bestseller: false, is_veg: true, prep_time: '12 min', calories: 280 },
          { name: 'Dragon Roll', price: 549, description: 'Eel, avocado, and cucumber with eel sauce', image: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=300&h=200&fit=crop', rating: 4.8, is_bestseller: true, is_veg: false, prep_time: '18 min', calories: 420 },
        ],
      },
      {
        category: 'Nigiri & Sashimi',
        items: [
          { name: 'Salmon Nigiri (2 pcs)', price: 299, description: 'Fresh salmon over seasoned rice', image: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=300&h=200&fit=crop', rating: 4.7, is_bestseller: false, is_veg: false, prep_time: '8 min', calories: 180 },
          { name: 'Tuna Sashimi (3 pcs)', price: 399, description: 'Thin slices of fresh tuna', image: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=300&h=200&fit=crop', rating: 4.8, is_bestseller: true, is_veg: false, prep_time: '5 min', calories: 150 },
          { name: 'Mixed Sashimi Platter', price: 699, description: 'Assortment of fresh fish slices', image: 'https://images.unsplash.com/photo-1579871494447-9811cf80d66c?w=300&h=200&fit=crop', rating: 4.9, is_bestseller: false, is_veg: false, prep_time: '10 min', calories: 280 },
        ],
      },
      {
        category: 'Ramen & Noodles',
        items: [
          { name: 'Tonkotsu Ramen', price: 349, description: 'Rich pork bone broth with noodles and chashu', image: 'https://images.unsplash.com/photo-1557872943-16a5ac26437e?w=300&h=200&fit=crop', rating: 4.7, is_bestseller: true, is_veg: false, prep_time: '20 min', calories: 580 },
          { name: 'Vegetable Ramen', price: 279, description: 'Miso broth with seasonal vegetables and noodles', image: 'https://images.unsplash.com/photo-1557872943-16a5ac26437e?w=300&h=200&fit=crop', rating: 4.5, is_bestseller: false, is_veg: true, prep_time: '18 min', calories: 420 },
          { name: 'Tempura Udon', price: 329, description: 'Thick noodles in broth with tempura shrimp', image: 'https://images.unsplash.com/photo-1557872943-16a5ac26437e?w=300&h=200&fit=crop', rating: 4.6, is_bestseller: false, is_veg: false, prep_time: '15 min', calories: 520 },
        ],
      },
    ];
  }

  if (restaurantName === 'Taco Fiesta') {
    return [
      {
        category: 'Tacos',
        items: [
          { name: 'Chicken Taco', price: 149, description: 'Grilled chicken with salsa, cheese, and sour cream', image: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=300&h=200&fit=crop', rating: 4.4, is_bestseller: true, is_veg: false, prep_time: '8 min', calories: 280 },
          { name: 'Beef Taco', price: 169, description: 'Seasoned beef with onions, cilantro, and lime', image: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=300&h=200&fit=crop', rating: 4.5, is_bestseller: true, is_veg: false, prep_time: '8 min', calories: 320 },
          { name: 'Veggie Taco', price: 129, description: 'Black beans, grilled veggies, and avocado', image: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=300&h=200&fit=crop', rating: 4.2, is_bestseller: false, is_veg: true, prep_time: '8 min', calories: 240 },
          { name: 'Fish Taco', price: 189, description: 'Grilled fish with cabbage slaw and chipotle mayo', image: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=300&h=200&fit=crop', rating: 4.6, is_bestseller: false, is_veg: false, prep_time: '10 min', calories: 290 },
        ],
      },
      {
        category: 'Burritos',
        items: [
          { name: 'Chicken Burrito', price: 229, description: 'Large tortilla filled with chicken, rice, beans, and salsa', image: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4e?w=300&h=200&fit=crop', rating: 4.5, is_bestseller: true, is_veg: false, prep_time: '12 min', calories: 520 },
          { name: 'Veggie Burrito', price: 199, description: 'Large tortilla with rice, beans, veggies, and guacamole', image: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4e?w=300&h=200&fit=crop', rating: 4.3, is_bestseller: false, is_veg: true, prep_time: '12 min', calories: 450 },
          { name: 'Beef Burrito', price: 249, description: 'Large tortilla with seasoned beef, rice, and cheese', image: 'https://images.unsplash.com/photo-1626700051175-6818013e1d4e?w=300&h=200&fit=crop', rating: 4.6, is_bestseller: false, is_veg: false, prep_time: '12 min', calories: 580 },
        ],
      },
      {
        category: 'Quesadillas',
        items: [
          { name: 'Chicken Quesadilla', price: 199, description: 'Grilled tortilla with chicken, cheese, and peppers', image: 'https://images.unsplash.com/photo-1599974579688-8dbdd335c77f?w=300&h=200&fit=crop', rating: 4.4, is_bestseller: false, is_veg: false, prep_time: '10 min', calories: 420 },
          { name: 'Cheese Quesadilla', price: 149, description: 'Grilled tortilla with melted cheese and herbs', image: 'https://images.unsplash.com/photo-1599974579688-8dbdd335c77f?w=300&h=200&fit=crop', rating: 4.1, is_bestseller: false, is_veg: true, prep_time: '8 min', calories: 380 },
          { name: 'Veggie Quesadilla', price: 179, description: 'Grilled tortilla with mixed vegetables and cheese', image: 'https://images.unsplash.com/photo-1599974579688-8dbdd335c77f?w=300&h=200&fit=crop', rating: 4.2, is_bestseller: false, is_veg: true, prep_time: '10 min', calories: 360 },
        ],
      },
    ];
  }

  if (restaurantName === 'Green Garden') {
    return [
      {
        category: 'Salads',
        items: [
          { name: 'Quinoa Power Bowl', price: 229, description: 'Quinoa, mixed greens, avocado, nuts, and lemon vinaigrette', image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=300&h=200&fit=crop', rating: 4.6, is_bestseller: true, is_veg: true, prep_time: '10 min', calories: 380 },
          { name: 'Greek Salad', price: 199, description: 'Mixed greens, feta, olives, cucumber, and olive oil dressing', image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=300&h=200&fit=crop', rating: 4.4, is_bestseller: false, is_veg: true, prep_time: '8 min', calories: 320 },
          { name: 'Chicken Caesar Salad', price: 249, description: 'Grilled chicken, romaine lettuce, parmesan, and caesar dressing', image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=300&h=200&fit=crop', rating: 4.5, is_bestseller: false, is_veg: false, prep_time: '10 min', calories: 420 },
          { name: 'Mediterranean Bowl', price: 239, description: 'Falafel, hummus, tabbouleh, and grilled vegetables', image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=300&h=200&fit=crop', rating: 4.7, is_bestseller: true, is_veg: true, prep_time: '12 min', calories: 450 },
        ],
      },
      {
        category: 'Smoothies & Juices',
        items: [
          { name: 'Green Detox Smoothie', price: 149, description: 'Spinach, kale, banana, ginger, and lemon', image: 'https://images.unsplash.com/photo-1553909489-cd47e9adb6cf?w=300&h=200&fit=crop', rating: 4.3, is_bestseller: true, is_veg: true, prep_time: '3 min', calories: 180 },
          { name: 'Berry Blast Smoothie', price: 159, description: 'Mixed berries, yogurt, and honey', image: 'https://images.unsplash.com/photo-1553909489-cd47e9adb6cf?w=300&h=200&fit=crop', rating: 4.4, is_bestseller: false, is_veg: true, prep_time: '3 min', calories: 220 },
          { name: 'Fresh Orange Juice', price: 99, description: 'Freshly squeezed oranges', image: 'https://images.unsplash.com/photo-1600271886742-f049cd451bba?w=300&h=200&fit=crop', rating: 4.2, is_bestseller: false, is_veg: true, prep_time: '2 min', calories: 120 },
          { name: 'Green Apple Juice', price: 109, description: 'Fresh green apples with mint', image: 'https://images.unsplash.com/photo-1600271886742-f049cd451bba?w=300&h=200&fit=crop', rating: 4.1, is_bestseller: false, is_veg: true, prep_time: '2 min', calories: 100 },
        ],
      },
      {
        category: 'Healthy Bowls',
        items: [
          { name: 'Buddha Bowl', price: 269, description: 'Brown rice, roasted veggies, chickpeas, and tahini dressing', image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=300&h=200&fit=crop', rating: 4.6, is_bestseller: true, is_veg: true, prep_time: '15 min', calories: 480 },
          { name: 'Chicken Stir Fry Bowl', price: 299, description: 'Grilled chicken, mixed veggies, quinoa, and teriyaki sauce', image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=300&h=200&fit=crop', rating: 4.5, is_bestseller: false, is_veg: false, prep_time: '15 min', calories: 520 },
          { name: 'Vegan Poke Bowl', price: 279, description: 'Tofu, avocado, cucumber, edamame, and sesame dressing', image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=300&h=200&fit=crop', rating: 4.4, is_bestseller: false, is_veg: true, prep_time: '12 min', calories: 420 },
        ],
      },
    ];
  }

  // Default menu for any other restaurants
  return [
    {
      category: 'Main Course',
      items: [
        { name: 'Masala Dosa', price: 120, description: 'Crispy dosa filled with potato masala', rating: 4.5, is_bestseller: true, is_veg: true, prep_time: '12 min', calories: 380 },
        { name: 'Idli Sambar', price: 80, description: 'Steamed idli with sambar and chutney', rating: 4.3, is_bestseller: false, is_veg: true, prep_time: '8 min', calories: 220 },
      ],
    },
  ];
}

