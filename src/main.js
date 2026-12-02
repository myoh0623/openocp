import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import "./styles.css";
import { applyTranslations, normalizeLanguage, translate } from "./i18n.js";
import { version as appVersion } from "../package.json";
import { profileIssue } from "./profile-validation.js";
import { createTutorial } from "./tutorial.js";

const TUTORIAL_KEY = "remoteOcp.tutorial.v1";
const APP_LANGUAGE_KEY = "remoteOcp.appLanguage";
let appLanguage = normalizeLanguage(localStorage.getItem(APP_LANGUAGE_KEY));
const t = (key, values) => translate(appLanguage, key, values);
const PROFILE_KEY = "remoteOcp.connectionProfiles.v2";
const LAST_PROFILE_KEY = "remoteOcp.lastProfile.v2";
const fieldIds = [
  "connectionMode", "profileName", "sshIP", "rhtlcURL", "sshUser", "dashboardURL", "sshPort", "socksPort",
  "browserLanguage", "browserPath", "browserProfilePath", "privateKeyPath",
  "keepTemporaryProfile", "insecureTLS", "remoteHost", "remoteUser", "remotePort", "remoteFolder", "vscodePath"
];
const ephemeralIds = ["password", "privateKeyPassphrase"];
const $ = (id) => document.getElementById(id);
let profiles = loadProfiles();
let selectedProfileId = "";
let connected = false;
let connecting = false;
let disconnectRequested = false;
let browserSessionCount = 0;
let toastTimer;
let connectionState = "idle";
let activeSocksPort = null;
let hasLog = false;
const openingTools = new Set();
let connectionAttempt = 0;
let toolsCheck = 0;
let installingSsh = false;
const tutorial = createTutorial({
  document, t,
  onSave(profile) {
    if (connecting || connected) return false;
    for (const field of fieldIds) setField(field, profile[field]);
    const saved = saveProfile();
    if (saved) {
      void refreshBrowserDetection();
      void refreshToolsDetection();
      if (fieldValue("connectionMode") === "rhtlc") void refreshRhtlcDetection();
    }
    return saved;
  },
  onDismiss() { localStorage.setItem(TUTORIAL_KEY, "done"); }
});

function openTutorial(firstRun = false) {
  if (connecting || connected) return;
  const profile = Object.fromEntries(fieldIds.map((field) => [field, fieldValue(field)]));
  tutorial.open(profile, firstRun);
}

function loadProfiles() {
  try {
    const parsed = JSON.parse(localStorage.getItem(PROFILE_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistProfiles() {
  profiles.sort((a, b) => a.name.localeCompare(b.name, appLanguage, { sensitivity: "base" }));
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profiles));
}

function fieldValue(id) {
  const element = $(id);
  return element.type === "checkbox" ? element.checked : element.value.trim();
}

function setField(id, value) {
  const element = $(id);
  if (element.type === "checkbox") element.checked = Boolean(value);
  else element.value = value ?? "";
}

function currentProfile(id = selectedProfileId || crypto.randomUUID()) {
  const profile = { id };
  for (const field of fieldIds) profile[field] = fieldValue(field);
  profile.name = profile.profileName || t("profileDefaultName", { number: profiles.length + 1 });
  delete profile.profileName;
  return profile;
}

function refreshProfileSelect() {
  const select = $("profileSelect");
  select.replaceChildren(new Option(t("newProfile"), ""));
  for (const profile of profiles) select.add(new Option(profile.name, profile.id));
  select.value = selectedProfileId;
  $("deleteProfileButton").disabled = connecting || connected || !selectedProfileId;
}

function applyProfile(profile) {
  selectedProfileId = profile.id;
  setField("profileName", profile.name);
  for (const field of fieldIds.filter((name) => name !== "profileName")) {
    const defaults = { browserLanguage: "en-US", connectionMode: "ssh", remoteUser: "student", remotePort: "22", remoteFolder: "/home/student" };
    const value = profile[field] ?? defaults[field];
    setField(field, value);
  }
  for (const field of ephemeralIds) setField(field, "");
  localStorage.setItem(LAST_PROFILE_KEY, profile.id);
  refreshProfileSelect();
  showProfileMessage(t("profileLoaded", { name: profile.name }));
  validate();
}

function resetForm() {
  selectedProfileId = "";
  for (const id of fieldIds) setField(id, "");
  setField("connectionMode", "ssh");
  setField("sshUser", "student");
  setField("sshPort", "22");
  setField("remoteHost", "workstation.lab.example.com");
  setField("remoteUser", "student");
  setField("remotePort", "22");
  setField("remoteFolder", "/home/student");
  setField("socksPort", "1080");
  setField("browserLanguage", "en-US");
  for (const id of ephemeralIds) setField(id, "");
  refreshProfileSelect();
  showProfileMessage(t("profileNewHint"));
  validate();
  $("sshIP").focus();
}

function saveProfile(silent = false) {
  if (connecting || connected) return false;
  const issue = validate(true);
  if (issue) {
    if (!silent) showToast(issue);
    return false;
  }
  const id = selectedProfileId || crypto.randomUUID();
  const profile = currentProfile(id);
  const index = profiles.findIndex((item) => item.id === id);
  if (index >= 0) profiles[index] = profile;
  else profiles.push(profile);
  selectedProfileId = id;
  persistProfiles();
  localStorage.setItem(LAST_PROFILE_KEY, id);
  refreshProfileSelect();
  showProfileMessage(t("profileSaved", { name: profile.name }));
  return true;
}

function deleteSelectedProfile() {
  if (connecting || connected || !selectedProfileId) return;
  const profile = profiles.find((item) => item.id === selectedProfileId);
  $("confirmText").textContent = t("deleteConfirm", { name: profile?.name || t("selected") });
  $("confirmDialog").showModal();
}

function validate(forSave = false) {
  const rhtlc = $("connectionMode").value === "rhtlc";
  $("sshFields").classList.toggle("hidden", rhtlc);
  $("rhtlcFields").classList.toggle("hidden", !rhtlc);
  $("privateKeyPassphraseField").classList.toggle("hidden", rhtlc);
  $("remoteTargetFields").classList.toggle("hidden", !rhtlc);
  $("developerToolsHint").textContent = t(rhtlc ? "toolsHintRhtlc" : "toolsHintSSH");
  $("dashboardHint").textContent = rhtlc
    ? t("dashboardHintRhtlc")
    : t("dashboardHintSSH");
  const profile = Object.fromEntries(fieldIds.map((field) => [field, fieldValue(field)]));
  const draftIssue = profileIssue(profile, false);
  const connectionIssue = profileIssue(profile);
  const issue = connectionIssue ? t(connectionIssue) : "";
  const saveIssue = draftIssue ? t(draftIssue) : "";
  $("validationMessage").textContent = issue;
  const locked = connecting || connected;
  for (const id of [...fieldIds, ...ephemeralIds, "profileSelect", "newProfileButton"]) {
    $(id).disabled = locked;
  }
  $("detectBrowserButton").disabled = locked;
  $("tutorialButton").disabled = locked;
  $("connectButton").disabled = Boolean(issue) || locked;
  $("saveProfileButton").disabled = Boolean(saveIssue) || locked;
  $("deleteProfileButton").disabled = locked || !selectedProfileId;
  updateToolButtons();
  updateTarget();
  return forSave ? saveIssue : issue;
}

function buildConnectionConfig() {
  return {
    connectionMode: fieldValue("connectionMode"),
    rhtlcUrl: fieldValue("rhtlcURL"),
    sshIp: fieldValue("sshIP"),
    sshPort: Number(fieldValue("sshPort")),
    sshUser: fieldValue("sshUser"),
    password: $("password").value,
    privateKeyPath: fieldValue("privateKeyPath"),
    privateKeyPassphrase: $("privateKeyPassphrase").value,
    firstSocksPort: Number(fieldValue("socksPort")),
    dashboardUrl: fieldValue("dashboardURL"),
    browserPath: fieldValue("browserPath"),
    browserProfilePath: fieldValue("browserProfilePath"),
    browserLanguage: fieldValue("browserLanguage"),
    keepTemporaryProfile: fieldValue("keepTemporaryProfile"),
    insecureTls: fieldValue("insecureTLS"),
    remoteHost: fieldValue("remoteHost"),
    remoteUser: fieldValue("remoteUser"),
    remotePort: Number(fieldValue("remotePort") || 22),
    remoteFolder: fieldValue("remoteFolder"),
    vscodePath: fieldValue("vscodePath")
  };
}

async function connect() {
  if (connecting || connected) return;
  if (validate()) return;
  const attempt = ++connectionAttempt;
  if ($("profileName").value.trim()) saveProfile(true);
  disconnectRequested = false;
  setConnectionState("connecting", t("connecting"));
  clearLog();
  appendLog(t("preparingLog"));
  try {
    const result = await invoke("start_connection", { config: buildConnectionConfig() });
    if (attempt !== connectionAttempt) return;
    $("password").value = "";
    $("privateKeyPassphrase").value = "";
    if (disconnectRequested) {
      await invoke("stop_connection");
      return;
    }
    activeSocksPort = result.socksPort;
    connected = true;
    connecting = false;
    setConnectionState("connected", t("connected", { port: result.socksPort }));
    appendLog(t("connectionLifetime"));
  } catch (error) {
    if (attempt !== connectionAttempt) return;
    connected = false;
    connecting = false;
    if (disconnectRequested) {
      setConnectionState("idle", t("disconnected"));
      appendLog(t("cancelled"));
      return;
    }
    setConnectionState("error", t("connectionFailed"));
    const message = String(error || t("unknownError"));
    showError(message);
    $("logPanel").open = true;
  }
}

async function disconnect() {
  disconnectRequested = true;
  updateToolButtons();
  $("disconnectButton").disabled = true;
  $("statusText").textContent = t("disconnecting");
  try { await invoke("stop_connection"); }
  catch (error) { showError(String(error)); }
}

function updateToolButtons() {
  const hasTarget = fieldValue("connectionMode") === "ssh" || Boolean(fieldValue("remoteHost"));
  $("connectedTools").classList.toggle("hidden", !connected);
  $("toolsAvailability").textContent = hasTarget ? t("externalAuthHint") : t("toolsTargetRequired");
  for (const [id, tool] of [["openSessionButton", "browser"], ["terminalButton", "terminal"], ["vscodeButton", "vscode"]]) {
    $(id).disabled = !connected || disconnectRequested || openingTools.has(tool) || (tool !== "browser" && !hasTarget);
  }
}

async function openTool(tool) {
  if (!connected || disconnectRequested || openingTools.has(tool)) return;
  openingTools.add(tool);
  updateToolButtons();
  try {
    if (tool === "browser") await invoke("open_browser_session");
    else await invoke("open_external_tool", { tool });
    if (connected && !disconnectRequested) showToast(t(tool === "browser" ? "sessionOpened" : "toolOpened"));
  } catch (error) {
    showError(String(error));
  } finally {
    openingTools.delete(tool);
    if (tool !== "browser") void refreshToolsDetection();
    updateToolButtons();
  }
}

async function refreshBrowserDetection(showResultToast = false) {
  const hint = $("browserDetection");
  if (!window.__TAURI_INTERNALS__) {
    hint.textContent = t("detectBrowserPreview");
    hint.className = "field-hint";
    return;
  }

  hint.textContent = t("detectingBrowser");
  hint.className = "field-hint";
  try {
    const browser = await invoke("detect_browser", { requested: fieldValue("browserPath") });
    hint.textContent = `${browser.name} · ${browser.path}`;
    hint.className = "field-hint success";
    if (showResultToast) showToast(t("browserAvailable", { name: browser.name }));
  } catch (error) {
    hint.textContent = String(error);
    hint.className = "field-hint error";
    if (showResultToast) showError(String(error));
  }
}

async function refreshToolsDetection() {
  const attempt = ++toolsCheck;
  const rows = [["sshReadiness", "ssh"], ["vscodeReadiness", "vscode"], ["remoteSshReadiness", "remoteSsh"]];
  $("installSshButton").classList.add("hidden");
  for (const [id] of rows) { $(id).textContent = t("checkingTools"); $(id).className = ""; }
  if (!window.__TAURI_INTERNALS__) {
    for (const [id] of rows) $(id).textContent = t("toolsPreview");
    return;
  }
  $("checkToolsButton").disabled = true;
  const requested = fieldValue("vscodePath");
  try {
    const result = await invoke("detect_tools", { requested });
    if (attempt !== toolsCheck || requested !== fieldValue("vscodePath")) return;
    $("vcRuntimeHelp").classList.toggle("hidden", !result.isWindows);
    for (const [id, key] of rows) {
      $(id).textContent = result[key].message;
      $(id).className = result[key].available ? "ready" : "missing";
    }
    $("installSshButton").classList.toggle("hidden", !result.sshInstallSupported || result.ssh.available || installingSsh);
  } catch (error) {
    if (attempt === toolsCheck) {
      for (const [id] of rows) { $(id).textContent = String(error); $(id).className = "missing"; }
    }
  } finally {
    if (attempt === toolsCheck) $("checkToolsButton").disabled = false;
  }
}

async function installOpenSsh() {
  if (installingSsh) return;
  installingSsh = true;
  $("installSshButton").disabled = true;
  $("sshReadiness").textContent = t("installingOpenSsh");
  $("sshReadiness").className = "";
  try {
    await invoke("install_open_ssh");
    showToast(t("openSshInstalled"));
  } catch (error) {
    showError(String(error));
  } finally {
    installingSsh = false;
    $("installSshButton").disabled = false;
    await refreshToolsDetection();
  }
}

async function openInstallationGuide(topic) {
  try { await invoke("open_installation_guide", { topic }); }
  catch (error) { showError(String(error)); }
}

function showError(message) {
  $("errorMessage").textContent = message;
  $("errorNotice").classList.remove("hidden");
  $("toast").classList.add("hidden");
  appendLog(t("error", { message }));
}

async function refreshRhtlcDetection() {
  const hint = $("rhtlcDetection");
  if (!window.__TAURI_INTERNALS__) {
    hint.textContent = t("rhtlcPreview");
    return;
  }
  try {
    await invoke("detect_rhtlc");
    hint.textContent = t("rhtlcReady");
    hint.className = "field-hint success";
  } catch (error) {
    hint.textContent = String(error);
    hint.className = "field-hint error";
  }
}

function setConnectionState(state, text) {
  connectionState = state;
  connecting = state === "connecting";
  connected = state === "connected";
  $("statusIcon").className = `status-icon ${state === "idle" ? "" : state}`;
  $("statusText").textContent = text;
  $("connectButton").classList.toggle("hidden", connecting || connected);
  $("disconnectButton").classList.toggle("hidden", !connecting && !connected);
  $("disconnectButton").disabled = false;
  document.querySelector(".app-shell").classList.toggle("busy", connecting || connected);
  if (state === "idle" || state === "error") browserSessionCount = 0;
  validate();
}

function updateTarget() {
  const ip = $("sshIP").value.trim();
  const user = $("sshUser").value.trim() || "student";
  const sessions = connected && browserSessionCount ? t("browserCount", { count: browserSessionCount }) : "";
  $("statusTarget").textContent = $("connectionMode").value === "rhtlc"
    ? t("rhtlcTarget", { sessions })
    : ip ? `${user}@${ip}${sessions}` : t("enterIP");
}

function appendLog(text) {
  const output = $("logOutput");
  if (!hasLog) output.textContent = "";
  hasLog = true;
  const time = new Intl.DateTimeFormat(appLanguage, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(new Date());
  output.textContent += `[${time}] ${text}\n`;
  if (output.textContent.length > 80000) output.textContent = output.textContent.slice(-60000);
  output.scrollTop = output.scrollHeight;
}

function clearLog() { hasLog = false; $("logOutput").textContent = t("noLogs"); }

function showProfileMessage(message) {
  $("profileMessage").textContent = message;
  window.setTimeout(() => {
    if ($("profileMessage").textContent === message) $("profileMessage").textContent = "";
  }, 3500);
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.remove("hidden");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.add("hidden"), 6000);
}

function renderLanguage() {
  document.documentElement.lang = appLanguage;
  $("appLanguage").value = appLanguage;
  $("tutorialLanguage").value = appLanguage;
  applyTranslations(document, appLanguage);
  tutorial.render();
  refreshProfileSelect();
  if (!hasLog) clearLog();
  $("profileMessage").textContent = "";
  $("toast").classList.add("hidden");
  const status = disconnectRequested && (connected || connecting)
    ? t("disconnecting")
    : connected ? t("connected", { port: activeSocksPort })
    : connecting ? t("connecting")
    : connectionState === "error" ? t("connectionFailed") : t("disconnected");
  $("statusText").textContent = status;
  validate();
}

async function changeAppLanguage() {
  const select = $("appLanguage");
  const next = normalizeLanguage(select.value);
  select.disabled = true;
  $("tutorialLanguage").disabled = true;
  try {
    if (window.__TAURI_INTERNALS__) await invoke("set_app_language", { language: next });
    appLanguage = next;
    localStorage.setItem(APP_LANGUAGE_KEY, next);
    renderLanguage();
    await refreshBrowserDetection();
    await refreshToolsDetection();
    if (fieldValue("connectionMode") === "rhtlc") await refreshRhtlcDetection();
  } catch (error) {
    select.value = appLanguage;
    $("tutorialLanguage").value = appLanguage;
    showError(String(error));
  } finally {
    select.disabled = false;
    $("tutorialLanguage").disabled = false;
  }
}

async function initialize() {
  if (window.__TAURI_INTERNALS__) await invoke("set_app_language", { language: appLanguage });
  document.documentElement.lang = appLanguage;
  $("appLanguage").value = appLanguage;
  $("tutorialLanguage").value = appLanguage;
  applyTranslations(document, appLanguage);
  clearLog();
  $("statusText").textContent = t("disconnected");
  const platform = navigator.userAgent.includes("Windows") ? "Windows" : navigator.userAgent.includes("Mac") ? "macOS" : "Desktop";
  $("platformBadge").textContent = `${platform} · v${appVersion.replace(/\.0$/, "")}`;
  refreshProfileSelect();
  const lastId = localStorage.getItem(LAST_PROFILE_KEY);
  const profile = profiles.find((item) => item.id === lastId) || profiles[0];
  if (profile) applyProfile(profile);
  else resetForm();
  if (!profiles.length && !localStorage.getItem(TUTORIAL_KEY)) openTutorial(true);

  if (!window.__TAURI_INTERNALS__) {
    await refreshBrowserDetection();
    await refreshToolsDetection();
    return;
  }

  await listen("tool-error", (event) => showError(String(event.payload)));
  await listen("tunnel-log", (event) => appendLog(event.payload));
  await listen("browser-session-count", (event) => {
    browserSessionCount = Number(event.payload?.count || 0);
    updateTarget();
  });
  await listen("tunnel-status", (event) => {
    const { state, message } = event.payload;
    if (state === "stopped") {
      connectionAttempt++;
      setConnectionState("idle", t("disconnected"));
    }
    else if (state === "error") {
      connectionAttempt++;
      setConnectionState("error", t("connectionFailed"));
      showError(message);
      $("logPanel").open = true;
    } else if (state === "connecting") setConnectionState("connecting", message);
  });
  await refreshBrowserDetection();
  await refreshToolsDetection();
  if (fieldValue("connectionMode") === "rhtlc") await refreshRhtlcDetection();
}

$("profileSelect").addEventListener("change", (event) => {
  if (connecting || connected) return;
  const profile = profiles.find((item) => item.id === event.target.value);
  if (profile) applyProfile(profile);
  else resetForm();
  void refreshBrowserDetection();
  void refreshToolsDetection();
});
$("newProfileButton").addEventListener("click", () => {
  if (!connecting && !connected) {
    resetForm();
    void refreshBrowserDetection();
    void refreshToolsDetection();
  }
});
$("saveProfileButton").addEventListener("click", () => saveProfile(false));
$("deleteProfileButton").addEventListener("click", deleteSelectedProfile);
$("confirmDialog").addEventListener("close", () => {
  if ($("confirmDialog").returnValue !== "confirm") return;
  profiles = profiles.filter((item) => item.id !== selectedProfileId);
  persistProfiles();
  localStorage.removeItem(LAST_PROFILE_KEY);
  resetForm();
  void refreshBrowserDetection();
  void refreshToolsDetection();
  showProfileMessage(t("profileDeleted"));
});
$("appLanguage").addEventListener("change", changeAppLanguage);
$("tutorialLanguage").addEventListener("change", () => {
  $("appLanguage").value = $("tutorialLanguage").value;
  return changeAppLanguage();
});
$("tutorialButton").addEventListener("click", () => openTutorial());
$("tutorialRolLink").addEventListener("click", (event) => {
  if (!window.__TAURI_INTERNALS__) return;
  event.preventDefault();
  void openInstallationGuide("rol");
});
$("githubLink").addEventListener("click", (event) => {
  if (!window.__TAURI_INTERNALS__) return;
  event.preventDefault();
  void openInstallationGuide("github");
});
$("connectButton").addEventListener("click", connect);
$("openSessionButton").addEventListener("click", () => openTool("browser"));
$("terminalButton").addEventListener("click", () => openTool("terminal"));
$("vscodeButton").addEventListener("click", () => openTool("vscode"));
$("disconnectButton").addEventListener("click", disconnect);
$("detectBrowserButton").addEventListener("click", () => refreshBrowserDetection(true));
$("connectionMode").addEventListener("change", () => {
  validate();
  if (fieldValue("connectionMode") === "rhtlc") void refreshRhtlcDetection();
});
$("checkToolsButton").addEventListener("click", refreshToolsDetection);
$("installSshButton").addEventListener("click", installOpenSsh);
$("vcRuntimeButton").addEventListener("click", () => openInstallationGuide("vc-redist"));
$("dismissErrorButton").addEventListener("click", () => $("errorNotice").classList.add("hidden"));
for (const [id, topic] of [["sshHelpButton", "ssh"], ["vscodeHelpButton", "vscode"], ["remoteSshHelpButton", "remote-ssh"]]) {
  $(id).addEventListener("click", () => openInstallationGuide(topic));
}
$("vscodePath").addEventListener("input", () => {
  toolsCheck++;
  $("checkToolsButton").disabled = false;
  $("vscodeReadiness").textContent = t("toolsCheckNeeded");
  $("vscodeReadiness").className = "";
});
$("clearLogButton").addEventListener("click", clearLog);
for (const id of [...fieldIds, ...ephemeralIds]) $(id).addEventListener("input", validate);
$("browserPath").addEventListener("input", () => {
  $("browserDetection").textContent = t("checkPathHint");
  $("browserDetection").className = "field-hint";
});

initialize().catch((error) => showError(t("initializationError", { message: error })));
