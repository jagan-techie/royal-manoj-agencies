import React, { createContext, useContext, useState, useEffect } from 'react';

export interface SelectedVehicle {
  category?: string;
  brand?: string;
  slug?: string;
  name?: string;
  variant?: string;
}

interface VehicleContextValue {
  myVehicle: SelectedVehicle | null;
  setMyVehicle: (v: SelectedVehicle | null) => void;
  clearMyVehicle: () => void;
  compatibleOnly: boolean;
  setCompatibleOnly: (val: boolean) => void;
}

const STORAGE_KEY = 'rma_my_vehicle_v1';
const VehicleContext = createContext<VehicleContextValue | null>(null);

export function VehicleProvider({ children }: { children: React.ReactNode }) {
  const [myVehicle, setMyVehicleState] = useState<SelectedVehicle | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SelectedVehicle) : null;
    } catch {
      return null;
    }
  });
  const [compatibleOnly, setCompatibleOnly] = useState<boolean>(false);

  useEffect(() => {
    try {
      if (myVehicle) localStorage.setItem(STORAGE_KEY, JSON.stringify(myVehicle));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }, [myVehicle]);

  const setMyVehicle = (v: SelectedVehicle | null) => {
    setMyVehicleState(v);
    if (v) setCompatibleOnly(true);
    else setCompatibleOnly(false);
  };

  const clearMyVehicle = () => {
    setMyVehicleState(null);
    setCompatibleOnly(false);
  };

  return (
    <VehicleContext.Provider
      value={{ myVehicle, setMyVehicle, clearMyVehicle, compatibleOnly, setCompatibleOnly }}
    >
      {children}
    </VehicleContext.Provider>
  );
}

export function useMyVehicle() {
  const ctx = useContext(VehicleContext);
  if (!ctx) throw new Error('useMyVehicle must be used within VehicleProvider');
  return ctx;
}
