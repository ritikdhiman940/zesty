import { Restaurant, MenuCategory, MenuItem } from '../db.js';

/** ~km offset to lat/lng (rough, good enough for demo data). */
export function offsetKm(lat, lng, kmNorth, kmEast) {
  const dLat = kmNorth / 111;
  const dLng = kmEast / (111 * Math.cos((lat * Math.PI) / 180));
  return {
    lat: Math.round((lat + dLat) * 1e6) / 1e6,
    lng: Math.round((lng + dLng) * 1e6) / 1e6,
  };
}

const IMG = {
  indian: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=400&h=300&fit=crop',
  south: 'https://images.unsplash.com/photo-1630383249896-424e482df921?w=400&h=300&fit=crop',
  pizza: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=400&h=300&fit=crop',
  burger: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&h=300&fit=crop',
  asian: 'https://images.unsplash.com/photo-1553621042-f6e147245754?w=400&h=300&fit=crop',
  healthy: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&h=300&fit=crop',
  biryani: 'https://images.unsplash.com/photo-1563379091339-03246963d96c?w=400&h=300&fit=crop',
};

function menuFor(cuisine) {
  const item = (name, price, veg = true) => ({
    name,
    price,
    description: `Fresh ${name} — popular near you`,
    image: IMG.indian,
    rating: 4.5 + Math.random() * 0.3,
    is_bestseller: Math.random() > 0.6,
    is_veg: veg,
    prep_time: '15 min',
    calories: 350,
  });

  const menus = {
    'North Indian': [
      {
        category: 'Mains',
        items: [
          item('Butter Chicken', 349, false),
          item('Paneer Butter Masala', 299),
          item('Dal Makhani', 249),
        ],
      },
      {
        category: 'Breads',
        items: [item('Butter Naan', 49), item('Garlic Naan', 59)],
      },
    ],
    'South Indian': [
      {
        category: 'Dosas',
        items: [item('Masala Dosa', 120), item('Paneer Dosa', 149), item('Cheese Dosa', 139)],
      },
    ],
    Italian: [
      {
        category: 'Pizzas',
        items: [
          item('Margherita', 299),
          item('Pepperoni', 399, false),
          item('Veggie Supreme', 349),
        ],
      },
    ],
    American: [
      {
        category: 'Burgers',
        items: [
          item('Classic Burger', 199, false),
          item('Veggie Burger', 179),
          item('Chicken Burger', 219, false),
        ],
      },
    ],
    Asian: [
      {
        category: 'Bowls',
        items: [
          item('Chicken Fried Rice', 249, false),
          item('Veg Hakka Noodles', 199),
          item('Thai Green Curry', 279, false),
        ],
      },
    ],
    Healthy: [
      {
        category: 'Bowls',
        items: [item('Quinoa Salad', 229), item('Grilled Chicken Bowl', 299, false)],
      },
    ],
    Biryani: [
      {
        category: 'Biryani',
        items: [
          item('Chicken Biryani', 329, false),
          item('Veg Biryani', 249),
          item('Mutton Biryani', 399, false),
        ],
      },
    ],
  };
  return menus[cuisine] || menus['North Indian'];
}

function buildTemplates(centerLat, centerLng) {
  const specs = [
    { suffix: 'Spice Kitchen', cuisine: 'North Indian', rating: 4.8, fee: 25, img: IMG.indian, km: [0.8, 0.4] },
    { suffix: 'Dosa Point', cuisine: 'South Indian', rating: 4.7, fee: 20, img: IMG.south, km: [1.5, -0.6] },
    { suffix: 'Pizza Corner', cuisine: 'Italian', rating: 4.5, fee: 35, img: IMG.pizza, km: [-1.2, 1.0] },
    { suffix: 'Burger Barn', cuisine: 'American', rating: 4.4, fee: 15, img: IMG.burger, km: [2.0, 0.2] },
    { suffix: 'Wok Express', cuisine: 'Asian', rating: 4.6, fee: 30, img: IMG.asian, km: [-0.5, -1.8] },
    { suffix: 'Green Bowl Co', cuisine: 'Healthy', rating: 4.5, fee: 28, img: IMG.healthy, km: [2.8, -1.2] },
    { suffix: 'Biryani House', cuisine: 'Biryani', rating: 4.7, fee: 22, img: IMG.biryani, km: [1.0, 2.2] },
  ];

  return specs.map((s, i) => {
    const { lat, lng } = offsetKm(centerLat, centerLng, s.km[0], s.km[1]);
    const label = `Near You ${i + 1}`;
    return {
      name: `${label} — ${s.suffix}`,
      cuisine: s.cuisine,
      rating: s.rating,
      delivery_time: `${18 + i * 2}-${28 + i * 2} min`,
      delivery_fee: s.fee,
      min_order: 149 + i * 20,
      image: s.img,
      banner: s.img,
      is_open: true,
      tags: ['Near you', 'Demo', s.cuisine],
      description: `Local ${s.cuisine} favorites delivered fast to your area.`,
      address: `Near your location (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
      geo_lat: lat,
      geo_lng: lng,
    };
  });
}

/**
 * Insert open restaurants with menus within ~3km of lat/lng.
 * @returns {{ created: number, restaurantIds: string[] }}
 */
export async function seedRestaurantsNearLocation(lat, lng, { skipIfNearby = true } = {}) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw new Error('Valid lat and lng are required');
  }

  if (skipIfNearby) {
    const nearby = await Restaurant.find({
      geo_lat: { $gte: lat - 0.05, $lte: lat + 0.05 },
      geo_lng: { $gte: lng - 0.05, $lte: lng + 0.05 },
      is_open: true,
    }).limit(1);
    if (nearby.length > 0) {
      return { created: 0, restaurantIds: [], skipped: true, message: 'Restaurants already exist near this location' };
    }
  }

  const templates = buildTemplates(lat, lng);
  const restaurantIds = [];

  for (const restaurantData of templates) {
    const existing = await Restaurant.findOne({ name: restaurantData.name });
    if (existing) {
      await Restaurant.updateOne(
        { _id: existing._id },
        {
          $set: {
            geo_lat: restaurantData.geo_lat,
            geo_lng: restaurantData.geo_lng,
            is_open: true,
            address: restaurantData.address,
          },
        },
      );
      restaurantIds.push(existing._id.toString());
      continue;
    }

    const restaurant = await Restaurant.create(restaurantData);
    restaurantIds.push(restaurant._id.toString());

    const menuData = menuFor(restaurantData.cuisine);
    for (let i = 0; i < menuData.length; i += 1) {
      const categoryData = menuData[i];
      const category = await MenuCategory.create({
        restaurant_id: restaurant._id,
        name: categoryData.category,
        sort_order: i,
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

  return {
    created: restaurantIds.length,
    restaurantIds,
    skipped: false,
    message: `Added ${restaurantIds.length} restaurants near (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
  };
}
