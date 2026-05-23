import { createContext, useContext, useReducer, useEffect } from 'react';
import { useAuth } from './AuthContext';

const CartContext = createContext();

const initialState = {
  items: [],
  restaurantId: null,
  restaurantName: null,
  restaurantDeliveryFee: 0,
  restaurantMinOrder: 0,
};

function cartReducer(state, action) {
  switch (action.type) {
    case 'ADD_ITEM': {
      const { item, restaurantId, restaurantName, deliveryFee = 0, minOrder = 0 } = action.payload;
      const df = Number(deliveryFee) || 0;
      const mo = Number(minOrder) || 0;
      if (state.restaurantId && state.restaurantId !== restaurantId) {
        return {
          items: [{ ...item, quantity: 1 }],
          restaurantId,
          restaurantName,
          restaurantDeliveryFee: df,
          restaurantMinOrder: mo,
        };
      }
      const existingIndex = state.items.findIndex(i => i.id === item.id);
      if (existingIndex >= 0) {
        const newItems = [...state.items];
        newItems[existingIndex] = { ...newItems[existingIndex], quantity: newItems[existingIndex].quantity + 1 };
        return { ...state, items: newItems, restaurantDeliveryFee: df, restaurantMinOrder: mo };
      }
      return {
        ...state,
        items: [...state.items, { ...item, quantity: 1 }],
        restaurantId,
        restaurantName,
        restaurantDeliveryFee: df,
        restaurantMinOrder: mo,
      };
    }
    case 'REMOVE_ITEM':
      return {
        ...state,
        items: state.items.filter(i => i.id !== action.payload),
        ...(state.items.length === 1 ? { restaurantId: null, restaurantName: null, restaurantDeliveryFee: 0, restaurantMinOrder: 0 } : {}),
      };
    case 'UPDATE_QUANTITY': {
      const newItems = state.items.map(i =>
        i.id === action.payload.id ? { ...i, quantity: action.payload.quantity } : i
      ).filter(i => i.quantity > 0);
      return {
        ...state,
        items: newItems,
        ...(newItems.length === 0 ? { restaurantId: null, restaurantName: null, restaurantDeliveryFee: 0, restaurantMinOrder: 0 } : {}),
      };
    }
    case 'CLEAR_CART':
      return initialState;
    case 'LOAD_CART':
      return {
        ...initialState,
        ...action.payload,
        items: Array.isArray(action.payload?.items) ? action.payload.items : [],
      };
    default:
      return state;
  }
}

export function CartProvider({ children }) {
  const [state, dispatch] = useReducer(cartReducer, initialState);
  const { user, loading: authLoading } = useAuth();
  const rawId = user?._id ?? user?.id;
  const cartOwnerId = !authLoading && rawId ? String(rawId) : 'guest';
  const isStaff = user?.role === 'admin' || user?.role === 'restaurant_admin' || user?.role === 'rider';

  useEffect(() => {
    if (authLoading) return;
    if (isStaff) {
      dispatch({ type: 'CLEAR_CART' });
      return;
    }
    try {
      const raw = localStorage.getItem(`zesty_cart_${cartOwnerId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        dispatch({ type: 'LOAD_CART', payload: parsed });
      } else {
        dispatch({ type: 'LOAD_CART', payload: initialState });
      }
    } catch {
      dispatch({ type: 'LOAD_CART', payload: initialState });
    }
  }, [authLoading, cartOwnerId, isStaff]);

  useEffect(() => {
    if (authLoading) return;
    localStorage.setItem(`zesty_cart_${cartOwnerId}`, JSON.stringify(state));
  }, [state, authLoading, cartOwnerId]);

  const addItem = (item, restaurantId, restaurantName, deliveryFee = 0, minOrder = 0) => {
    if (isStaff) return;
    dispatch({ type: 'ADD_ITEM', payload: { item, restaurantId, restaurantName, deliveryFee, minOrder } });
  };

  const removeItem = (itemId) => {
    if (isStaff) return;
    dispatch({ type: 'REMOVE_ITEM', payload: itemId });
  };

  const updateQuantity = (id, quantity) => {
    if (isStaff) return;
    dispatch({ type: 'UPDATE_QUANTITY', payload: { id, quantity } });
  };

  const clearCart = () => {
    dispatch({ type: 'CLEAR_CART' });
  };

  const getItemQuantity = (itemId) => {
    const item = state.items.find(i => i.id === itemId);
    return item ? item.quantity : 0;
  };

  const subtotal = state.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const tax = Math.round(subtotal * 0.05);
  const deliveryFee = state.items.length > 0 ? (state.restaurantDeliveryFee || 0) : 0;
  const total = subtotal + tax + deliveryFee;
  const itemCount = state.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <CartContext.Provider value={{
      ...state,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      getItemQuantity,
      subtotal,
      tax,
      deliveryFee,
      total,
      itemCount,
    }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within CartProvider');
  return context;
}
