# Remote OCP 2.2.1

[English](README.md) | [한국어](README.ko.md)

## Download

**[Download the latest release](https://github.com/myoh0623/openocp/releases/latest)** — no GitHub account or sign-in required.

Choose the installer for your OS:

| OS | Download |
| --- | --- |
| macOS (Apple Silicon and Intel) | [Universal DMG](https://github.com/myoh0623/openocp/releases/latest/download/Remote-OCP-macOS-universal.dmg) |
| Windows x64 | [EXE installer](https://github.com/myoh0623/openocp/releases/latest/download/Remote-OCP-Windows-x64-setup.exe) · [MSI installer](https://github.com/myoh0623/openocp/releases/latest/download/Remote-OCP-Windows-x64.msi) |

Open the downloaded installer directly. Release assets also include `SHA256SUMS.txt` for file verification; the source-code ZIP/TAR files are not installers.

Development builds remain available in [GitHub Actions](https://github.com/myoh0623/openocp/actions/workflows/build-desktop.yml?query=branch%3Amain). Those artifacts require GitHub sign-in and expire after 14 days.

## About

Remote OCP opens OpenShift/RHOAI dashboards, SSH terminals, and VS Code Remote - SSH sessions through either an IP/SSH connection or a Red Hat Training Lab Connector (`rhtlc://`) URL. One Rust + Tauri codebase builds the macOS and Windows desktop apps.

## App language

Use **App language** in the sidebar to switch between **English** and **한국어**. English is the default. The choice is remembered for the next launch and applies to the interface, validation, and new connection messages. It is independent of the browser language in each connection profile.

## First-time setup tutorial

The four-step tutorial opens automatically when there are no saved profiles and it has not been dismissed. Reopen it at any time while disconnected with **Setup tutorial** in the sidebar. It supports English and Korean, including a language selector inside the tutorial.

1. **Connection:** In [ROL](https://rol.redhat.com/rol/app/), open your class → **Labs** → your own lab → **Red Hat Training Lab Connector (RHTLC)** → **Copy RHTLC URL**. For self-paced courses, look in **Lab Environment**. Paste the complete address, or choose IP/SSH for a directly reachable SSH IP. ROL's public jump-host IP is not necessarily the workstation; jump-host-only environments should use the RHTLC flow.
2. **Workstation:** New profiles start with `workstation.lab.example.com`, user `student`, port `22`, and remote folder `/home/student`. Edit these to match your course. Look in the course book's **Introduction → Orientation to the Classroom Environment → Classroom Environment** machine table. Class dashboards link to the book from **Resources → Access Bookshelf**. Section titles can vary. You can also run `hostname -f` in the workstation's **Open Console**.
3. **Dashboard:** Look under **Accessing the OpenShift Web Console** in the introduction, or the relevant OpenShift AI exercise. Copy the lab dashboard's HTTPS address, not the ROL page address. A blank RHTLC dashboard uses `https://console-openshift-console.apps.ocp4.example.com/`; IP/SSH mode attempts route discovery. A different cluster or OpenShift AI needs its own URL.
4. **Review & save:** Save the profile, then select **Connect** on the main screen and open your tool. The tutorial itself does not start a connection. RHTLC tokens are masked in the review.

**Skip** clears the current connection address, workstation host, or dashboard URL. Skipping the workstation keeps the folder setting and configures dashboard-only access. You can save a draft without a connection address; Connect remains unavailable until that address is supplied. **Back** preserves your edits. Closing the tutorial or pressing Escape discards tutorial edits. Existing profiles and explicit custom or empty folder/host values are preserved unless you edit and save them.

## Features

- Choose IP/SSH or RHTLC URL connection mode.
- Connect to training labs without a VPN or a separately installed RHTLC client.
- Launch Chrome, Chromium, or Edge with the correct SOCKS5 proxy and an isolated browser profile.
- Open multiple isolated browser sessions on one connection, for example admin and developer logins.
- Save connection profiles, IP addresses, full RHTLC URLs, and browser language preferences (English by default).
- Keep passwords and private-key passphrases out of saved profiles.
- Detect OpenShift/RHOAI routes through SSH when the dashboard URL is blank.
- Open the native Terminal or VS Code against the same lab connection.
- Keep the connection alive when browser windows close; Disconnect or app exit stops the tunnel and forwarded SSH sessions.

## Connect with an RHTLC URL

1. Start your lab in the Red Hat training portal and select **Copy RHTLC URL**.
2. In Remote OCP, choose **RHTLC URL** connection mode and paste the complete address.
3. Enter the dashboard URL, or leave it blank to open the default training console: `https://console-openshift-console.apps.ocp4.example.com/`. Enter the URL explicitly for RHOAI or a different cluster.
4. For Terminal or VS Code, enter the lab **SSH host**, user, and port under **Terminal & VS Code**. Use the host provided for your lab (for example, `workstation.lab.example.com`); leave it blank for dashboard access only.
5. Select **Connect**. Remote OCP verifies SSH access when an SSH host is supplied, otherwise it checks dashboard connectivity.
6. Choose **Dashboard**, **Terminal**, or **VS Code**. Each Dashboard click opens an independent browser session. **Disconnect** closes owned browsers, the tunnel, and forwarded SSH connections.

The desktop installer includes the small `rhtlc-wstunnel` transport engine. The official Python CLI/GUI, Firefox, and a VPN are not required. Dashboard browsing requires Chrome, Chromium, or Edge. Terminal and VS Code work without a browser. No system proxy settings, existing browser profiles, or official RHTLC/SSH configuration files are changed. Leave the browser profile folder blank to create a temporary profile automatically.

The Windows RHTLC engine depends on the Microsoft Visual C++ x64 runtime. If it cannot start, download and install the [Microsoft Visual C++ Redistributable x64](https://aka.ms/vc14/vc_redist.x64.exe), then retry. The RHTLC section also provides this official download link; installation is manual.

Select **Save profile** to store both the IP address and the complete RHTLC URL, including its token, in the app's local profile storage on this device. Connecting with a named profile also saves these fields. Selecting the profile or reopening the app restores the saved addresses. If a saved RHTLC URL expires or your lab changes, paste the new URL and save the profile again.

Following the official RHTLC 6.0.2 client's address handling, Remote OCP converts the lab endpoint to `wss://` and removes the portal query, including its token, before starting the transport. Although the complete URL is saved in the local profile, tokens are not passed in process arguments, written to transport configuration, or included in logs. The public gateway's TLS certificate is verified; private lab hostnames are resolved through the SOCKS tunnel.

This integration covers dashboard browsing and SSH access through external tools. VPN, RDP, and SFTP interfaces are outside its scope. See the [official RHTLC documentation](https://redhattraining.github.io/RHTLC_Docs/) for those workflows.

## Connect with IP/SSH

1. Choose **IP/SSH** and enter the SSH IP address and user.
2. Enter a password, or use an SSH private key. A private-key passphrase can be supplied in advanced settings.
3. Enter a dashboard URL, or leave it blank for remote route discovery.
4. Select **Connect**, then choose **Dashboard**, **Terminal**, or **VS Code**.

Each additional browser gets a separate temporary profile and independent cookies. Browser language preferences apply to new sessions. Advanced settings let you inspect the detected browser or select its executable manually. SSH mode still requires network access to the specified IP, including a VPN if the environment requires one.

## Terminal and VS Code

The **Tool installation status** panel checks OpenSSH, VS Code, and Remote - SSH before connecting. Installation-guide buttons open official instructions in your default browser. After installing a dependency or changing the VS Code path, select **Check again**; the app also rechecks when launching a tool. Extensions are read from `VSCODE_EXTENSIONS` when configured, or the standard extension folder, excluding extensions marked as uninstalled.

Connect first, then choose a tool. In IP/SSH mode, tools use the configured SSH IP, port, and user. In RHTLC mode, tools reach the configured lab host through the bundled SOCKS transport, with hostname resolution inside the lab. A local SSH relay listens only on `127.0.0.1` and is shared by the opened tools.

- **Terminal** opens macOS Terminal or Windows Terminal. Windows falls back to a separate PowerShell window when Windows Terminal is unavailable. Windows requires the **OpenSSH Client** optional feature.
- If OpenSSH is missing on Windows, select **Install OpenSSH** under Tool installation status and approve the Windows administrator prompt. The app checks for `ssh.exe` after installation. The optional feature may require Windows Update access; managed devices may need administrator assistance. OpenSSH is used by Terminal and VS Code, not to establish the initial RHTLC connection.
- **VS Code** requires the installed stable VS Code application and Microsoft's **Remote - SSH** extension. It opens a dedicated Remote OCP VS Code window, sharing installed extensions while keeping user settings separate. Advanced settings can specify the VS Code app or executable; use `Code.exe`, not `code.cmd`, on Windows. Portable installations are detected and rejected with a clear message because they override the isolated connection profile; choose a standard installation.
- **VS Code remote folder** defaults to `/home/student` in new profiles. Change it to another absolute Linux path such as `/home/student/project`, or clear it to connect without opening a folder. The target must meet [VS Code Remote - SSH requirements](https://code.visualstudio.com/docs/remote/ssh), including permission and network access for VS Code Server installation.
- Complete SSH authentication in the opened application. Passwords and passphrases supplied to Remote OCP are not transferred to external tools. Set a private-key path in advanced settings if needed; encrypted keys are unlocked in the external application.

Remote OCP creates private, session-specific SSH configuration files and uses a dedicated known-hosts file in its app data directory. OpenSSH asks before accepting an unknown host key and rejects changed keys. Host identities stay stable across local port changes and are separated by lab gateway and target. Existing `~/.ssh/config` files are not modified or loaded by the generated configuration. Dedicated VS Code profiles are stored under `~/.remote-ocp/code-<app-id-hash>` (a short path compatible with macOS socket limits); its `User/settings.json` supports VS Code JSONC, including comments and trailing commas. Remote OCP preserves comments and other settings when updating connection options. Invalid settings are left unchanged and reported.

Launcher failures appear in a dismissible error notice and the activity log. Immediate nonzero exits are detected before reporting a launch request, and later failures are reported while the connection remains active. A launch request is not a confirmation of successful SSH authentication.

Closing a browser, terminal, or editor does **not** end the connection. Select **Disconnect**, or exit Remote OCP, when finished. Disconnect closes the app-owned relay and active SSH streams and removes session launch files. Terminal and VS Code windows remain open so unsaved work is not discarded. Reconnect using the tool buttons in Remote OCP; old window connection targets belong to the previous session.

## Build locally

Requirements: Node.js 22+, Rust stable, and the platform's Tauri prerequisites (Xcode Command Line Tools on macOS; Microsoft C++ Build Tools and WebView2 on Windows).

Both platforms are built for pull requests and pushes to `main`. Windows may prompt about the bundled tunnel executable under local firewall/security policies.

To publish a stable release, keep the versions in `package.json`, `src-tauri/tauri.conf.json`, and `src-tauri/Cargo.toml` aligned, add English release notes at `docs/releases/v<version>.md`, and push the matching `v<version>` tag. The workflow publishes installers only after both platforms pass their tests and builds.

```bash
npm ci
npm run tauri build
```

The Tauri dev/build hooks run `npm run prepare:rhtlc` automatically. This downloads the pinned **rhtlc-wstunnel 6.0.1** release for the target, verifies a hardcoded SHA-256 checksum, and stages the transport as a Tauri sidecar. Universal macOS builds combine the verified ARM64 and x64 binaries using `lipo`. Downloads happen at build time only; installed apps use the bundled executable without downloading or searching for another client.

```bash
# macOS Universal
npm run tauri build -- --target universal-apple-darwin

# Prepare the host engine before invoking Cargo directly
npm run prepare:rhtlc
cargo test --manifest-path src-tauri/Cargo.toml
```

If project-local Rust tools are available in `.tools`, `./build-desktop.sh` uses them. Bundles are written under `src-tauri/target/<target>/release/bundle`, or `src-tauri/target/release/bundle` for a default-target build.

The transport adds approximately 9.6 MiB on macOS ARM64 and 9.9 MiB on Windows x64 before installer compression. Universal macOS includes both architectures. A single owned transport process is shared by all browser sessions and uses two worker threads. Actual memory use depends on traffic and browser sessions; no fixed RAM guarantee is made.

Source and redistribution notices are in [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt), which is included in the app bundle. Binary hashes and download URLs are pinned in [scripts/prepare-rhtlc.mjs](scripts/prepare-rhtlc.mjs). Remote OCP is an independent project.

## Project layout

- `src/`: Shared UI and connection profiles.
- `src-tauri/src/`: Rust SSH, SOCKS5, route discovery, and browser lifecycle management.
- `src-tauri/src/remote_tools.rs`: Loopback SSH forwarding, private OpenSSH configuration, and native tool launchers.
- `src-tauri/src/rhtlc.rs`: Bundled transport lifecycle, URL handling, and SOCKS connectivity checks.
- `scripts/prepare-rhtlc.mjs`: Verified transport preparation for macOS and Windows builds.
- `.github/workflows/`: Desktop builds and connection tests.

Training dashboard addresses under `*.example.com` automatically allow browser certificate errors. Other dashboard addresses require the explicit advanced setting. This browser setting does not disable TLS verification for the public RHTLC gateway.

## License

Remote OCP is licensed under the [MIT License](LICENSE). Third-party dependencies retain their respective licenses. The bundled `rhtlc-wstunnel` engine is distributed under BSD-3-Clause; its original copyright, license conditions, and disclaimer are preserved in [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt). Both files are included in the app bundle.
