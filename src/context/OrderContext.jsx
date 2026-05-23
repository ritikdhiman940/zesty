import { createContext, useContext, useReducer, useEffect, useCallback } from 'react';
import api from '../utils/api';
import { useAuth } from './AuthContext';

const OrderContext = createContext();

const initialState = {
  orders: [],
  currentOrder: null,
  loading: false,
};

function orderReducer(state, action) {
  switch (action.type) {
    case 'RESET':
      return initialState;
    case 'SET_ORDERS': {
      const list = Array.isArray(action.payload) ? action.payload : [];
      let nextCurrent = null;
      if (state.currentOrder?.id) {
        const refreshed = list.find((o) => o.id === state.currentOrder.id);
        if (refreshed) nextCurrent = refreshed;
      }
      if (!nextCurrent) {
        nextCurrent =
          list.find(
            (o) =>
              o.status !== 'delivered' &&
              o.status !== 'cancelled'
          ) || null;
      }
      return { ...state, orders: list, currentOrder: nextCurrent, loading: false };
    }
    case 'PLACE_ORDER': {
      const newOrder = action.payload;
      return {
        ...state,
        orders: [newOrder, ...state.orders],
        currentOrder: newOrder,
      };
    }
    case 'UPDATE_ORDER_STATUS': {
      const updatedOrders = state.orders.map(order => {
        if (order.id === action.payload.orderId) {
          return {
            ...order,
            status: action.payload.status,
            statusHistory: [
              ...(order.statusHistory || []),
              { status: action.payload.status, time: new Date().toISOString(), label: action.payload.label }
            ],
          };
        }
        return order;
      });
      return {
        ...state,
        orders: updatedOrders,
        currentOrder: state.currentOrder?.id === action.payload.orderId
          ? updatedOrders.find(o => o.id === action.payload.orderId)
          : state.currentOrder,
      };
    }
    case 'UPDATE_COURIER': {
      const { orderId, courierLat, courierLng } = action.payload;
      const patch = (o) =>
        o.id === orderId ? { ...o, courierLat, courierLng } : o;
      const orders = state.orders.map(patch);
      return {
        ...state,
        orders,
        currentOrder:
          state.currentOrder?.id === orderId ? patch(state.currentOrder) : state.currentOrder,
      };
    }
    case 'SET_CURRENT_ORDER':
      return { ...state, currentOrder: action.payload };
    case 'SET_LOADING':
      return { ...state, loading: action.payload };
    default:
      return state;
  }
}

export function OrderProvider({ children }) {
  const [state, dispatch] = useReducer(orderReducer, initialState);
  const { user, isAuthenticated, loading: authLoading } = useAuth();

  const loadOrders = useCallback(async () => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      const data = await api.getOrders();
      dispatch({ type: 'SET_ORDERS', payload: data.orders });
    } catch {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;

    const uid = user?._id ?? user?.id;
    if (!isAuthenticated || !uid) {
      dispatch({ type: 'RESET' });
      return;
    }

    const staff = user.role === 'admin' || user.role === 'restaurant_admin' || user.role === 'rider';
    if (staff) {
      dispatch({ type: 'RESET' });
      return;
    }

    loadOrders();
  }, [authLoading, isAuthenticated, user?._id, user?.id, user?.role, loadOrders]);

  const placeOrder = async (orderData) => {
    try {
      const data = await api.placeOrder(orderData);
      dispatch({ type: 'PLACE_ORDER', payload: data.order });
      return { success: true, order: data.order };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  const updateOrderStatus = async (orderId, status, label) => {
    try {
      await api.updateOrderStatus(orderId, status, label);
      dispatch({ type: 'UPDATE_ORDER_STATUS', payload: { orderId, status, label } });
    } catch {
      /* Do not mutate local state if server rejected (wrong user / invalid transition). */
    }
  };

  const updateCourierPosition = (orderId, courierLat, courierLng) => {
    dispatch({ type: 'UPDATE_COURIER', payload: { orderId, courierLat, courierLng } });
  };

  const setCurrentOrder = (order) => {
    dispatch({ type: 'SET_CURRENT_ORDER', payload: order });
  };

  const applyRemoteOrderUpdate = (orderId, status, label) => {
    dispatch({ type: 'UPDATE_ORDER_STATUS', payload: { orderId, status, label } });
  };

  return (
    <OrderContext.Provider value={{
      ...state,
      placeOrder,
      updateOrderStatus,
      applyRemoteOrderUpdate,
      updateCourierPosition,
      setCurrentOrder,
      loadOrders,
    }}>
      {children}
    </OrderContext.Provider>
  );
}

export function useOrders() {
  const context = useContext(OrderContext);
  if (!context) throw new Error('useOrders must be used within OrderProvider');
  return context;
}
