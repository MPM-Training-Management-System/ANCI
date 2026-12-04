const {
  app,
  BrowserWindow,
  Menu,
  dialog,
  ipcMain,
  shell,
} = require("electron");

const { spawn } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const crypto = require("node:crypto");

let mainWindow = null;
let adminServer = null;
let isQuitting = false;
let startupInProgress = false;
let serverReady = false;
let startupFailureShown = false;

// ============================================================
// GOOGLE DESKTOP OAUTH CONFIGURATION
// ============================================================

// Create this as an OAuth Client ID with application type
// Desktop app in Google Cloud Console.

const GOOGLE_DESKTOP_CLIENT_ID =
  "917191424749-e89d004k62hegdv20oaqvvkdrjlnsatv.apps.googleusercontent.com";

const GOOGLE_AUTH_URL =
  "https://accounts.google.com/o/oauth2/v2/auth";

const GOOGLE_TOKEN_URL =
  "https://oauth2.googleapis.com/token";

  

const PORT = app.isPackaged ? 3002 : 3001;
const HOST = "localhost";
const ADMIN_URL = `http://${HOST}:${PORT}`;

const STARTUP_TIMEOUT = 60000;
const REQUEST_TIMEOUT = 3000;
const RETRY_INTERVAL = 500;
const MAX_PORT_CHECKS = 5;

function log(...args) {
  console.log("[ANCI]", new Date().toISOString(), ...args);
}

function getServerPath() {
  const base = app.isPackaged
    ? path.join(process.resourcesPath, "admin-server")
    : path.join(__dirname, "..", "resources", "admin-server");

  return path.join(base, "apps", "admin", "server.js");
}

function getNodePath() {
  if (app.isPackaged) {
    return path.join(
      process.resourcesPath,
      "admin-server",
      "runtime",
      "node.exe"
    );
  }

  return process.execPath;
}

function getServerDirectory() {
  return path.dirname(getServerPath());
}

function checkUrl(url) {
  return new Promise((resolve, reject) => {
    const request = http.get(url, (response) => {
      const status = response.statusCode || 0;
      response.resume();

      resolve({
        status,
        ok: status >= 200 && status < 500,
      });
    });

    request.setTimeout(REQUEST_TIMEOUT, () => {
      request.destroy(new Error("HTTP request timed out."));
    });

    request.on("error", reject);
  });
}

async function isAdminServerReady() {
  try {
    const result = await checkUrl(ADMIN_URL);

    if (result.ok) {
      log("Existing Admin server detected.", {
        url: ADMIN_URL,
        status: result.status,
      });

      return true;
    }
  } catch {
    // No server response yet.
  }

  return false;
}

function startAdminServer() {
  const serverPath = getServerPath();
  const serverDirectory = getServerDirectory();
  const nodePath = getNodePath();

  log("Preparing Admin server.");
  log("Packaged:", app.isPackaged);
  log("Resources:", process.resourcesPath);
  log("Node executable:", nodePath);
  log("Server path:", serverPath);
  log("Server directory:", serverDirectory);
  log("Admin URL:", ADMIN_URL);

  if (!fs.existsSync(nodePath)) {
    throw new Error(
      `Node.js executable was not found:\n${nodePath}`
    );
  }

  if (!fs.existsSync(serverPath)) {
    throw new Error(
      `Next.js server.js was not found:\n${serverPath}`
    );
  }

  const child = spawn(nodePath, [serverPath], {
    cwd: serverDirectory,
    env: {
      ...process.env,
      NODE_ENV: "production",
      PORT: String(PORT),
      HOSTNAME: HOST,
    },
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });

  adminServer = child;

  child.stdout.on("data", (data) => {
    log("[Admin stdout]", data.toString().trimEnd());
  });

  child.stderr.on("data", (data) => {
    log("[Admin stderr]", data.toString().trimEnd());
  });

  child.on("error", (error) => {
    log("[Admin process error]", {
      message: error.message,
      stack: error.stack,
      nodePath,
      serverPath,
    });
  });

  child.on("exit", (code, signal) => {
    log("[Admin process exit]", {
      code,
      signal,
      pid: child.pid,
      killed: child.killed,
      serverPath,
      nodePath,
      serverDirectory,
      port: PORT,
      url: ADMIN_URL,
    });

    if (adminServer === child) {
      adminServer = null;
    }

    if (!isQuitting && !serverReady) {
      log("Admin process exited before server startup completed.");
    }
  });

  log("Admin server launch requested.", {
    pid: child.pid,
    nodePath,
    serverPath,
  });

  return child;
}

function waitForServer(child, timeoutMs = STARTUP_TIMEOUT) {
  return new Promise((resolve, reject) => {
    const startedAt = Date.now();
    let lastError = "No response received.";

    async function check() {
      if (isQuitting) {
        reject(new Error("Application is closing."));
        return;
      }

      if (child.exitCode !== null || child.signalCode !== null) {
        reject(
          new Error(
            "Admin server exited before becoming ready.\n" +
              `Exit code: ${child.exitCode}\n` +
              `Signal: ${child.signalCode}\n` +
              `Last error: ${lastError}`
          )
        );

        return;
      }

      try {
        const result = await checkUrl(ADMIN_URL);

        if (result.ok) {
          serverReady = true;

          log("Admin server is ready.", {
            url: ADMIN_URL,
            status: result.status,
            elapsedMs: Date.now() - startedAt,
          });

          resolve();
          return;
        }

        lastError = `Unexpected HTTP status ${result.status}`;
      } catch (error) {
        lastError = error.message;
      }

      if (Date.now() - startedAt >= timeoutMs) {
        reject(
          new Error(
            `Admin server did not become ready within ${
              timeoutMs / 1000
            } seconds.\n` +
              `URL: ${ADMIN_URL}\n` +
              `Last error: ${lastError}`
          )
        );

        return;
      }

      setTimeout(check, RETRY_INTERVAL);
    }

    check();
  });
}

function openConsoleDevTools(window) {
  if (!window || window.isDestroyed()) {
    return;
  }

  const contents = window.webContents;

  contents.once("devtools-opened", () => {
    log("Developer Tools opened.");

    const devTools = contents.devToolsWebContents;

    if (!devTools || devTools.isDestroyed()) {
      return;
    }

    const script = `
      (() => {
        const selectConsole = () => {
          const tabs = [
            ...document.querySelectorAll(
              '.tabbed-pane .tab, [role="tab"]'
            )
          ];

          const consoleTab = tabs.find(
            (tab) => tab.textContent.trim() === "Console"
          );

          if (consoleTab) {
            consoleTab.click();
            return true;
          }

          return false;
        };

        selectConsole();
        setTimeout(selectConsole, 300);
        setTimeout(selectConsole, 1000);
      })();
    `;

    devTools.executeJavaScript(script).catch((error) => {
      log("Unable to select Console tab automatically:", error.message);
    });
  });

  contents.openDevTools({
    mode: "detach",
  });
}

async function showStartupError(error) {
  log("Startup failed:", error.stack || error.message);

  if (isQuitting || startupFailureShown) {
    return;
  }

  startupFailureShown = true;

  await dialog.showMessageBox({
    type: "error",
    title: "ANCI Startup Error",
    message: "Unable to start ANCI Admin.",
    detail: error.message,
    buttons: ["Close"],
  });
}

// ============================================================
// GOOGLE OAUTH - PKCE
// ============================================================

function generateCodeVerifier() {
  return crypto.randomBytes(32).toString("base64url");
}

function generateCodeChallenge(verifier) {
  return crypto
    .createHash("sha256")
    .update(verifier)
    .digest("base64url");
}

// ============================================================
// GOOGLE OAUTH - SYSTEM BROWSER
// ============================================================

function startGoogleOAuth() {
  return new Promise((resolve, reject) => {
    if (
      !GOOGLE_DESKTOP_CLIENT_ID ||
      GOOGLE_DESKTOP_CLIENT_ID.startsWith("YOUR_")
    ) {
      reject(new Error("Google Desktop Client ID is not configured."));
      return;
    }

    const state = crypto.randomBytes(32).toString("hex");
    const verifier = generateCodeVerifier();
    const challenge = generateCodeChallenge(verifier);

    let settled = false;
    let timeout;

    const finish = (error, result) => {
      if (settled) return;

      settled = true;

      clearTimeout(timeout);

      server.close(() => {
        if (error) {
          reject(error);
        } else {
          resolve(result);
        }
      });
    };

    const server = http.createServer(async (req, res) => {
      const callbackUrl = new URL(
        req.url,
        "http://127.0.0.1"
      );

      if (callbackUrl.pathname !== "/oauth2callback") {
        res.writeHead(404);
        res.end("Not found.");
        return;
      }

      const returnedState = callbackUrl.searchParams.get("state");

      if (returnedState !== state) {
        res.writeHead(400, {
          "Content-Type": "text/plain",
        });

        res.end("Invalid OAuth state.");

        finish(new Error("Google OAuth state validation failed."));
        return;
      }

      const oauthError = callbackUrl.searchParams.get("error");

      if (oauthError) {
        res.writeHead(400, {
          "Content-Type": "text/html",
        });

        res.end(`
          <h2>Google authentication failed.</h2>
          <p>You may close this window and return to ANCI.</p>
        `);

        finish(new Error(`Google OAuth error: ${oauthError}`));
        return;
      }

      const code = callbackUrl.searchParams.get("code");

      if (!code) {
        res.writeHead(400);
        res.end("Authorization code is missing.");

        finish(new Error("Google authorization code is missing."));
        return;
      }

      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
      });

      res.end(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>ANCI Authentication</title>
          </head>
          <body style="
            font-family: Arial;
            text-align: center;
            padding: 60px;
          ">
            <h2>Google authentication successful!</h2>
            <p>You may now return to ANCI Desktop.</p>
          </body>
        </html>
      `);

      try {
      const tokenResponse = await fetch(
  "https://oauth2.googleapis.com/token",
  {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: GOOGLE_DESKTOP_CLIENT_ID,
      code,
      code_verifier: codeVerifier,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
    }),
  }
);

const tokenData = await tokenResponse.json();

if (!tokenResponse.ok) {
  throw new Error(
    tokenData.error_description ||
    tokenData.error ||
    "Google token exchange failed."
  );
}

if (!tokenData.id_token) {
  throw new Error("Google did not return an ID token.");
}

return { idToken: tokenData.id_token };

        finish(null, {
          idToken: tokenData.id_token,
        });
      } catch (error) {
        finish(error);
      }
    });

    let redirectUri;

    server.on("error", (error) => {
      finish(error);
    });

    server.listen(0, "127.0.0.1", async () => {
      try {
        const address = server.address();

        if (!address || typeof address === "string") {
          throw new Error("Unable to create OAuth callback server.");
        }

        redirectUri =
          `http://127.0.0.1:${address.port}/oauth2callback`;

        const authUrl = new URL(GOOGLE_AUTH_URL);

        authUrl.searchParams.set(
          "client_id",
          GOOGLE_DESKTOP_CLIENT_ID
        );

        authUrl.searchParams.set(
          "redirect_uri",
          redirectUri
        );

        authUrl.searchParams.set(
          "response_type",
          "code"
        );

        authUrl.searchParams.set(
          "scope",
          "openid email profile"
        );

        authUrl.searchParams.set(
          "state",
          state
        );

        authUrl.searchParams.set(
          "code_challenge",
          challenge
        );

        authUrl.searchParams.set(
          "code_challenge_method",
          "S256"
        );

        authUrl.searchParams.set(
          "prompt",
          "select_account"
        );

        timeout = setTimeout(() => {
          finish(
            new Error("Google authentication timed out.")
          );
        }, 5 * 60 * 1000);

        await shell.openExternal(authUrl.toString());

        log("Google OAuth browser opened.");
        log("OAuth callback:", redirectUri);
      } catch (error) {
        finish(error);
      }
    });
  });
}

// ============================================================
// GOOGLE OAUTH IPC
// ============================================================

ipcMain.handle("auth:google-login", async () => {
  try {
    log("Starting Google Desktop authentication.");

    return await startGoogleOAuth();
  } catch (error) {
    log("Google OAuth failed:", error.message);

    throw new Error(error.message);
  }
});

async function createWindow() {
  if (startupInProgress || isQuitting) {
    return;
  }

  startupInProgress = true;
  serverReady = false;
  startupFailureShown = false;

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1000,
    minHeight: 700,
    show: false,
    icon: path.join(__dirname, "../assets/icon.ico"),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      devTools: true,
    },
  });

  const window = mainWindow;

  window.once("ready-to-show", () => {
    if (!window.isDestroyed()) {
      window.show();
    }
  });

  window.webContents.on(
    "did-fail-load",
    (_event, code, description, url, isMainFrame) => {
      log("Page load failed:", {
        code,
        description,
        url,
        isMainFrame,
      });
    }
  );

  window.webContents.on("did-finish-load", () => {
    log("Page finished loading:", window.webContents.getURL());
  });

  window.webContents.on("render-process-gone", (_event, details) => {
    log("Renderer process terminated:", details);
  });

  window.on("closed", () => {
    if (mainWindow === window) {
      mainWindow = null;
    }
  });

  try {
    if (app.isPackaged) {
      // Avoid starting another server if the port is already responding.
      const existingServer = await isAdminServerReady();

      if (!existingServer) {
        const child = startAdminServer();
        await waitForServer(child);
      } else {
        serverReady = true;
      }
    } else {
      log("Development mode. Expecting Admin server at:", ADMIN_URL);

      const startedAt = Date.now();

      while (!(await isAdminServerReady())) {
        if (Date.now() - startedAt >= STARTUP_TIMEOUT) {
          throw new Error(
            `Development Admin server was not found.\nURL: ${ADMIN_URL}`
          );
        }

        await new Promise((resolve) =>
          setTimeout(resolve, RETRY_INTERVAL)
        );
      }

      serverReady = true;
    }

    if (isQuitting || window.isDestroyed()) {
      return;
    }

    // Load Next.js Admin after the server is ready.
    await window.loadURL(ADMIN_URL);

    log("ANCI Admin loaded successfully:", ADMIN_URL);

    // Open DevTools automatically for debugging.
    openConsoleDevTools(window);
  } catch (error) {
    await showStartupError(error);

    if (!window.isDestroyed()) {
      window.destroy();
    }

    if (mainWindow === window) {
      mainWindow = null;
    }
  } finally {
    startupInProgress = false;
  }
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);

  log("Application ready.");
  log("Version:", app.getVersion());
  log("Packaged:", app.isPackaged);
  log("Resources:", process.resourcesPath);
  log("Executable:", app.getPath("exe"));
  log("User data:", app.getPath("userData"));

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("before-quit", () => {
  isQuitting = true;

  if (adminServer) {
    const child = adminServer;
    adminServer = null;

    if (child.exitCode === null && !child.killed) {
      log("Stopping bundled Admin server.", child.pid);
      child.kill();
    }
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});