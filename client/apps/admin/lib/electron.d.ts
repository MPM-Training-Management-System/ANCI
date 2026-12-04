
export {};

declare global {
  interface Window {
    electronAPI?: {
      platform: string;

      openExternal: (url: string) => Promise<boolean>;

      googleLogin: () => Promise<{
        idToken: string;
      }>;
    };
  }
}
