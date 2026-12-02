declare module 'node:os' {
  export interface NetworkInterfaceInfo {
    address: string;
    family: string;
    internal: boolean;
  }
  export function networkInterfaces(): Record<string, NetworkInterfaceInfo[] | undefined>;
}

declare function setInterval(handler: () => void, timeout?: number): unknown;
declare function clearInterval(id: unknown): void;
