import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { MainViewModel } from './mainViewModel';

const Ctx = createContext<MainViewModel | null>(null);

export function MainViewModelProvider({ vm, children }: { vm: MainViewModel; children: ReactNode }) {
  return <Ctx.Provider value={vm}>{children}</Ctx.Provider>;
}

/** Subscribes the component to view-model changes (the React equivalent of WPF data binding). */
export function useMainViewModel(): MainViewModel {
  const vm = useContext(Ctx);
  if (!vm) throw new Error('useMainViewModel must be used inside MainViewModelProvider');
  useSyncExternalStore(vm.subscribe, vm.getVersion);
  return vm;
}
