
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  platform: process.platform,

  // Open external HTTPS links
  openExternal: (url) => {
    return ipcRenderer.invoke("app:open-external", url);
  },

  // Google Desktop OAuth
  googleLogin: () => {
    return ipcRenderer.invoke("auth:google-login");
  },
});
