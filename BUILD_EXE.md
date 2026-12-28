# Building Portable NerdCalci (`.exe`) with GitHub Actions

NerdCalci is configured as a **portable Tauri v2 app** (`src-tauri/`) with a GitHub Actions workflow (`.github/workflows/build-windows.yml`) that builds **`NerdCalci-Portable.exe`**.

## Where your data is saved

When you run `NerdCalci-Portable.exe`, it creates a **`data\`** folder **right next to the `.exe`** and keeps all sheets, settings, theme, and WebView2 storage inside it instead of `%LOCALAPPDATA%\com.nerdcalci.desktop\EBWebView\`.

> Note: Keep it in a writable folder (like `Desktop`, `Documents`, `D:\Apps\NerdCalci`, or a USB drive). If placed inside a read-only folder such as `C:\Program Files\`, it automatically falls back to Windows default app storage so it doesn't crash.

## Steps to build

1. Push or sync this project to your GitHub repository.
2. Open your repository on GitHub and click the **Actions** tab.
3. The **Build Windows EXE** workflow runs automatically on every push to `main`/`master` (or click **Build Windows EXE → Run workflow**).
4. Once it finishes with a green checkmark, download **`NerdCalci-Portable-Windows-exe`** from the run's **Artifacts** section.
5. Unzip it into any folder you like and double-click **`NerdCalci-Portable.exe`**.
