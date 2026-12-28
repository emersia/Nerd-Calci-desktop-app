# Building the Windows `.exe` with GitHub Actions

NerdCalci is configured with **Tauri v2** (`src-tauri/`) and a ready-to-run **GitHub Actions** workflow (`.github/workflows/build-windows.yml`) that builds two tiny Windows `.exe` files automatically:

- **`NerdCalci-Setup.exe`** — standard Windows installer (creates Start Menu/Desktop shortcuts and installs WebView2 automatically if your PC needs it).
- **`NerdCalci-Portable.exe`** — standalone executable (works directly on Windows 11 and modern Windows 10 with WebView2 installed).

## Steps

1. Push or sync this project to a GitHub repository.
2. Open your repository on GitHub and click the **Actions** tab.
3. The **Build Windows EXE** workflow runs automatically on every push to `main`/`master` (or click **Build Windows EXE → Run workflow** to trigger it manually).
4. Once it finishes with a green checkmark (about 4–6 minutes on the first run), open the run and download **`NerdCalci-Windows-exe`** from the **Artifacts** section.
5. Unzip it and double-click **`NerdCalci-Setup.exe`** or **`NerdCalci-Portable.exe`**.

> Tip: Because the `.exe` is unsigned, Windows SmartScreen may show a warning on first launch—click **More info → Run anyway** if you built it yourself.
