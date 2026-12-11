import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';

interface CartItem {
  courseId: string;
  title: string;
  slug: string;
  price: number;
  imageUrl: string | null;
}

interface CartContextValue {
  items: CartItem[];
  addToCart: (item: CartItem) => void;
  removeFromCart: (courseId: string) => void;
  clearCart: () => void;
  isInCart: (courseId: string) => boolean;
  total: number;
  count: number;
}

const CartContext = createContext<CartContextValue>({
  items: [],
  addToCart: () => {},
  removeFromCart: () => {},
  clearCart: () => {},
  isInCart: () => false,
  total: 0,
  count: 0,
});

const STORAGE_KEY = 'formahub_cart';

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const persist = (newItems: CartItem[]) => {
    setItems(newItems);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newItems));
  };

  const addToCart = useCallback(
    (item: CartItem) => {
      setItems((current) => {
        if (current.some((i) => i.courseId === item.courseId)) return current;
        const newItems = [...current, item];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(newItems));
        return newItems;
      });
    },
    []
  );

  const removeFromCart = useCallback((courseId: string) => {
    setItems((current) => {
      const newItems = current.filter((i) => i.courseId !== courseId);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newItems));
      return newItems;
    });
  }, []);

  const clearCart = useCallback(() => {
    persist([]);
  }, []);

  const isInCart = useCallback(
    (courseId: string) => items.some((i) => i.courseId === courseId),
    [items]
  );

  const total = items.reduce((sum, i) => sum + i.price, 0);
  const count = items.length;

  return (
    <CartContext.Provider
      value={{ items, addToCart, removeFromCart, clearCart, isInCart, total, count }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
