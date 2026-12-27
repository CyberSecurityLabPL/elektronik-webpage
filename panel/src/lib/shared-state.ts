/**
 * Next bundluje proxy.ts i trasy API osobno, więc zwykła zmienna modułu istnieje
 * w dwóch kopiach. Stan, który musi być wspólny dla całego procesu (blokada
 * odświeżania tokenów, kolejka zapisów sesji), trzymamy na globalThis.
 */
export function sharedState<T>(name: string, create: () => T): T {
  const key = Symbol.for(`elektronik.panel.${name}`)
  const store = globalThis as unknown as Record<symbol, T | undefined>
  return (store[key] ??= create())
}
