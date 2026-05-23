import { Restaurant, MenuCategory, MenuItem } from '../db.js';
import { offsetKm } from './seedNearLocation.js';

/** Palampur town centre (Himachal Pradesh 176061) */
export const PALAMPUR = {
  lat: 32.1109,
  lng: 76.5363,
  city: 'Palampur',
  state: 'Himachal Pradesh',
  pincode: '176061',
};

const IMG = {
  indian: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=400&h=300&fit=crop',
  momo: 'https://images.unsplash.com/photo-1496116218417-1a781b1df416?w=400&h=300&fit=crop',
  cafe: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=400&h=300&fit=crop',
  pizza: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=400&h=300&fit=crop',
  thali: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=400&h=300&fit=crop',
  tea: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=400&h=300&fit=crop',
  burger: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&h=300&fit=crop',
  healthy: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&h=300&fit=crop',
};

function item(name, price, description, image, veg = true, bestseller = false) {
  return {
    name,
    price,
    description,
    image,
    rating: 4.4 + Math.random() * 0.4,
    is_bestseller: bestseller,
    is_veg: veg,
    prep_time: '12 min',
    calories: 320,
  };
}

const PALAMPUR_MENUS = {
  'Palampur Dhaba': [
    {
      category: 'Himachali & North Indian',
      items: [
        item('Siddu (2 pcs)', 89, 'Steamed wheat bread stuffed with dal — Palampur classic', IMG.thali, true, true),
        item('Rajma Chawal', 149, 'Red kidney beans with rice', IMG.indian, true),
        item('Chicken Curry Thali', 219, 'Homestyle chicken curry with rice & roti', IMG.indian, false, true),
        item('Aloo Palampuri', 129, 'Local-style spiced potatoes with paratha', IMG.indian, true),
      ],
    },
  ],
  'Neugal View Cafe': [
    {
      category: 'Cafe & Snacks',
      items: [
        item('Masala Chai', 30, 'Kangra valley tea', IMG.tea, true, true),
        item('Maggi Masala', 79, 'Hill-station favorite noodles', IMG.cafe, true),
        item('Veg Sandwich Grill', 119, 'Cheese & veggies on multigrain', IMG.cafe, true),
        item('Hot Chocolate', 99, 'Perfect for cool Palampur evenings', IMG.cafe, true),
      ],
    },
  ],
  'Mall Road Momo House': [
    {
      category: 'Momos & Tibetan',
      items: [
        item('Steamed Veg Momos (8)', 99, 'Cabbage & cheese filling', IMG.momo, true, true),
        item('Fried Chicken Momos (8)', 149, 'Crispy shell, juicy filling', IMG.momo, false, true),
        item('Thukpa Bowl', 139, 'Noodle soup with vegetables', IMG.momo, true),
        item('Chilli Garlic Momos', 129, 'Spicy street-style', IMG.momo, true),
      ],
    },
  ],
  'Kangra Valley Pizza': [
    {
      category: 'Pizzas',
      items: [
        item('Farmhouse Pizza', 299, 'Local veggies on thin crust', IMG.pizza, true, true),
        item('Chicken Tikka Pizza', 379, 'Desi-style topping', IMG.pizza, false),
        item('Margherita', 279, 'Classic cheese & basil', IMG.pizza, true),
      ],
    },
  ],
  'Tea Garden Bistro': [
    {
      category: 'Healthy & Bowls',
      items: [
        item('Kangra Green Salad', 199, 'Fresh greens with honey dressing', IMG.healthy, true, true),
        item('Grilled Paneer Bowl', 229, 'Protein bowl with millet', IMG.healthy, true),
        item('Chicken Caesar Bowl', 269, 'Grilled chicken & romaine', IMG.healthy, false),
      ],
    },
  ],
  'Bir Road Burger Co': [
    {
      category: 'Burgers',
      items: [
        item('Himachali Veg Burger', 179, 'Local masala patty & mint chutney', IMG.burger, true, true),
        item('Crispy Chicken Burger', 219, 'Double patty with fries', IMG.burger, false, true),
        item('French Fries', 89, 'Crispy salted', IMG.burger, true),
      ],
    },
  ],
  'HP Dham Thali House': [
    {
      category: 'Dham Thali',
      items: [
        item('Mini Dham Thali', 249, 'Rajma, khatta, meetha, rice & roti', IMG.thali, true, true),
        item('Full Dham Thali', 349, 'Traditional festive Himachali meal', IMG.thali, true, true),
        item('Kadhi Chawal', 159, 'Yogurt curry with rice', IMG.thali, true),
      ],
    },
  ],
  'Chaminu Siddu Corner': [
    {
      category: 'Siddu & Breads',
      items: [
        item('Walnut Siddu Plate', 119, 'Siddu with walnut chutney', IMG.thali, true, true),
        item('Plain Siddu (3 pcs)', 99, 'With ghee & dal', IMG.thali, true, true),
        item('Babru', 69, 'Fried Himachali bread', IMG.thali, true),
      ],
    },
  ],
};

function buildPalampurRestaurants() {
  const { lat: cLat, lng: cLng, city, state, pincode } = PALAMPUR;
  const specs = [
    {
      name: 'Palampur Dhaba',
      cuisine: 'Himachali',
      area: 'Mall Road',
      rating: 4.8,
      fee: 20,
      img: IMG.indian,
      km: [0.3, 0.2],
      tags: ['Himachali', 'Siddu', 'Local favorite'],
    },
    {
      name: 'Neugal View Cafe',
      cuisine: 'Cafe',
      area: 'Near Neugal Khad Bridge',
      rating: 4.6,
      fee: 15,
      img: IMG.cafe,
      km: [-0.6, 0.5],
      tags: ['Cafe', 'Chai', 'Snacks'],
    },
    {
      name: 'Mall Road Momo House',
      cuisine: 'Tibetan',
      area: 'Mall Road',
      rating: 4.7,
      fee: 18,
      img: IMG.momo,
      km: [0.5, -0.3],
      tags: ['Momos', 'Quick bite'],
    },
    {
      name: 'Kangra Valley Pizza',
      cuisine: 'Italian',
      area: 'Chauchen Chowk',
      rating: 4.5,
      fee: 30,
      img: IMG.pizza,
      km: [1.0, 0.8],
      tags: ['Pizza', 'Italian'],
    },
    {
      name: 'Tea Garden Bistro',
      cuisine: 'Healthy',
      area: 'Ward No. 8, Tea Garden Road',
      rating: 4.5,
      fee: 25,
      img: IMG.tea,
      km: [-1.2, -0.4],
      tags: ['Healthy', 'Kangra tea'],
    },
    {
      name: 'Bir Road Burger Co',
      cuisine: 'American',
      area: 'Bir Road',
      rating: 4.4,
      fee: 22,
      img: IMG.burger,
      km: [1.5, -0.9],
      tags: ['Burgers', 'Fast food'],
    },
    {
      name: 'HP Dham Thali House',
      cuisine: 'Himachali',
      area: 'Maranda',
      rating: 4.7,
      fee: 20,
      img: IMG.thali,
      km: [-0.8, 1.1],
      tags: ['Dham', 'Thali', 'Traditional'],
    },
    {
      name: 'Chaminu Siddu Corner',
      cuisine: 'Himachali',
      area: 'Chaminu, Palampur',
      rating: 4.6,
      fee: 15,
      img: IMG.thali,
      km: [0.9, 0.1],
      tags: ['Siddu', 'Street food'],
    },
  ];

  return specs.map((s, i) => {
    const { lat, lng } = offsetKm(cLat, cLng, s.km[0], s.km[1]);
    return {
      name: `Palampur — ${s.name}`,
      cuisine: s.cuisine,
      rating: s.rating,
      delivery_time: `${20 + i}-${32 + i} min`,
      delivery_fee: s.fee,
      min_order: 99 + i * 15,
      image: s.img,
      banner: s.img,
      is_open: true,
      tags: [...s.tags, 'Palampur', pincode],
      description: `${s.name} on ${s.area}, ${city}. Authentic flavors of Kangra valley & Himachal.`,
      address: `${s.area}, ${city}, ${state} ${pincode}`,
      geo_lat: lat,
      geo_lng: lng,
    };
  });
}

export async function seedPalampurSample({ force = true } = {}) {
  const templates = buildPalampurRestaurants();
  const restaurantIds = [];
  let created = 0;

  for (const restaurantData of templates) {
    const baseName = restaurantData.name.replace(/^Palampur — /, '');
    let restaurant = await Restaurant.findOne({ name: restaurantData.name });

    if (restaurant && !force) {
      restaurantIds.push(restaurant._id.toString());
      continue;
    }

    if (restaurant) {
      await Restaurant.updateOne({ _id: restaurant._id }, { $set: restaurantData });
      restaurantIds.push(restaurant._id.toString());
    } else {
      restaurant = await Restaurant.create(restaurantData);
      created += 1;
      restaurantIds.push(restaurant._id.toString());

      const menuData = PALAMPUR_MENUS[baseName] || [];
      for (let i = 0; i < menuData.length; i += 1) {
        const categoryData = menuData[i];
        const category = await MenuCategory.create({
          restaurant_id: restaurant._id,
          name: categoryData.category,
          sort_order: i,
        });
        for (const menuItem of categoryData.items) {
          await MenuItem.create({
            category_id: category._id,
            restaurant_id: restaurant._id,
            ...menuItem,
          });
        }
      }
    }
  }

  return {
    created,
    updated: restaurantIds.length - created,
    restaurantIds,
    location: `${PALAMPUR.city}, ${PALAMPUR.state} ${PALAMPUR.pincode}`,
    coordinates: { lat: PALAMPUR.lat, lng: PALAMPUR.lng },
    message: `Palampur sample data ready: ${restaurantIds.length} restaurants (${PALAMPUR.pincode})`,
  };
}
