import React, { createContext, useContext, useState } from 'react';
import { Product } from '../types';

interface CompareContextValue {
  compareItems: Product[];
  toggleCompare: (product: Product) => { added: boolean; limitReached?: boolean };
  removeCompare: (productId: string) => void;
  clearCompare: () => void;
  isInCompare: (productId: string) => boolean;
}

const CompareContext = createContext<CompareContextValue | null>(null);
const MAX_COMPARE = 3;

export function CompareProvider({ children }: { children: React.ReactNode }) {
  const [compareItems, setCompareItems] = useState<Product[]>([]);

  const toggleCompare = (product: Product) => {
    const exists = compareItems.some((p) => p._id === product._id);
    if (exists) {
      setCompareItems((prev) => prev.filter((p) => p._id !== product._id));
      return { added: false };
    }
    if (compareItems.length >= MAX_COMPARE) {
      return { added: false, limitReached: true };
    }
    setCompareItems((prev) => [...prev, product]);
    return { added: true };
  };

  const removeCompare = (id: string) => setCompareItems((prev) => prev.filter((p) => p._id !== id));
  const clearCompare = () => setCompareItems([]);
  const isInCompare = (id: string) => compareItems.some((p) => p._id === id);

  return (
    <CompareContext.Provider
      value={{ compareItems, toggleCompare, removeCompare, clearCompare, isInCompare }}
    >
      {children}
    </CompareContext.Provider>
  );
}

export function useCompare() {
  const ctx = useContext(CompareContext);
  if (!ctx) throw new Error('useCompare must be used within CompareProvider');
  return ctx;
}
