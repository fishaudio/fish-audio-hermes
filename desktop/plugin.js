// Generated from src/desktop by scripts/build-desktop.mjs. Do not edit by hand.

// src/desktop/plugin.tsx
import {
  host as host9,
  PALETTE_AREA,
  ROUTES_AREA,
  SIDEBAR_NAV_AREA,
  STATUSBAR_AREAS,
  usePluginI18n as usePluginI18n8,
  useValue as useValue8
} from "@hermes/plugin-sdk";

// src/desktop/audio.ts
import { atom as atom2, host as host3 } from "@hermes/plugin-sdk";

// src/desktop/api.ts
import { atom, host as host2, useValue as useValue2 } from "@hermes/plugin-sdk";

// src/desktop/strings.ts
import { host, usePluginI18n, useValue } from "@hermes/plugin-sdk";
var PLUGIN_ID = "fish-audio";
var PAGE_PATH = "/fish-audio";
var hasAgentSettings = () => !!host.state.activeOverviewKey;
function openSettings(pin, section) {
  if (!samePin(pin, currentPin()) || ambiguousRoute()) {
    return host.notify({ kind: "error", message: pluginCtx().i18n.t("agentChangedNothingSent") });
  }
  const scope = new URLSearchParams({ agentProfile: pin.profile || "default" });
  if (pin.connectionId) scope.set("connection", pin.connectionId);
  const legacy = pin.profile ? `&profile=${encodeURIComponent(pin.profile)}` : "";
  if (section === "plugins") {
    return host.navigate(hasAgentSettings() ? `/settings?panel=capabilities&tab=plugins&${scope}` : "/capabilities?tab=plugins&plugin=fish-audio");
  }
  const path = section === "key" ? "/settings?tab=plugins&agent=fish-audio" : "/settings?tab=config:voice&full=1";
  host.navigate(hasAgentSettings() ? `${path}&${scope}` : path + (section === "key" ? "&plugin=fish-audio" : "") + legacy);
}
function useAccountText(normal, operator) {
  const t = usePluginI18n(PLUGIN_ID);
  const available = useValue($available);
  return t(available && available.account === false ? operator : normal);
}
var LINKS = {
  keys: "https://fish.audio/app/api-keys",
  discovery: "https://fish.audio/discovery",
  account: "https://fish.audio/app/developers/billing"
};
var LANGUAGES = ["en", "zh", "ja", "ko", "es", "fr", "de", "it", "pt", "ru", "ar", "nl", "pl"];

// src/desktop/api.ts
var $available = atom(null);
var $account = atom(null);
var $availableError = atom(null);
var agentEpoch = 0;
var currentAgentEpoch = () => agentEpoch;
var endAgentOperations = () => {
  agentEpoch++;
};
var $tab = atom("library");
var ApiError = class extends Error {
  constructor(kind, message, detail) {
    super(message);
    this.kind = kind;
    this.detail = detail;
  }
  kind;
  detail;
};
var bound = null;
var refresher = null;
function setRefresher(probe) {
  refresher = probe;
}
var refreshAvailability = (wallet = true) => refresher?.(wallet);
function bindContext(ctx) {
  bound = ctx;
}
function pluginCtx() {
  if (!bound) throw new Error("Fish Audio is not registered");
  return bound;
}
async function call(path, opts) {
  if (ambiguousRoute()) throw new ApiError("agent_changed", pluginCtx().i18n.t("switchAgent"));
  const res = await pluginCtx().rest(path, opts);
  if (res && res.ok === false) throw new ApiError(res.kind ?? "error", res.message ?? "", res.detail);
  return res;
}
var post = (path, body, timeoutMs = 6e4) => call(path, { method: "POST", body, timeoutMs });
var query = (path, params) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== void 0 && value !== "") search.set(key, String(value));
  const text = search.toString();
  return text ? `${path}?${text}` : path;
};
function isNotFoundError(error) {
  return httpStatus(error) === 404;
}
function httpStatus(error) {
  const text = error instanceof Error ? error.message : String(error);
  const match = /^\s*(\d{3}):/.exec(text) ?? /Error: (\d{3}):/.exec(text);
  return match ? Number(match[1]) : null;
}
var FIXED_TEXT = /* @__PURE__ */ new Set(["no_key", "not_owner", "gone", "bad_upload_id", "consent", "managed", "io_error", "chunk_too_large", "offset", "size_mismatch", "limit"]);
var NAMED = {
  errors: /* @__PURE__ */ new Set([
    "credential",
    "credentialAccess",
    "credentialOperator",
    "quota",
    "quotaOperator",
    "rate_limit",
    "rateLimitOperator",
    "availability",
    "invalid_request",
    "not_found",
    "too_large",
    "unsupported_media",
    "voice_not_found"
  ]),
  refusals: /* @__PURE__ */ new Set(["no_key", "no_keyOperator"])
};
function errorText(error) {
  if (!(error instanceof ApiError)) return error instanceof Error ? error.message : String(error);
  const t = pluginCtx().i18n.t;
  if (error.kind === "bad_chunk_size") return t("errors.badChunkSize");
  const sentence = (key, url) => t(key, url) !== key ? t(key, url) : null;
  if (error.detail) {
    const group = FIXED_TEXT.has(error.kind) ? "refusals" : "errors";
    const name = error.detail.text;
    const url = error.kind === "credential" ? LINKS.keys : error.kind === "quota" ? LINKS.account : LINKS.discovery;
    const base = typeof name === "string" && NAMED[group].has(name) ? sentence(`${group}.${name}`, url) : null;
    if (base !== null) {
      let text = base;
      const { code, hint, request_id, trace_id } = error.detail;
      const append = (suffix) => {
        text += /[!-~]$/.test(text) && /^\S/.test(suffix) ? ` ${suffix}` : suffix;
      };
      if (code) append(t("errors.code", code));
      if (hint === "free_model") append(t("errors.freeEnded"));
      if (hint === "paid_model") append(t("errors.paidModel", LINKS.account));
      if (request_id) append(t("errors.requestId", request_id));
      if (trace_id) append(t("errors.fishTrace", trace_id));
      return text;
    }
  } else if (FIXED_TEXT.has(error.kind)) {
    const available = $available.get();
    const variant = `refusals.${error.kind}Operator`;
    const text = (available && available.account === false ? sentence(variant) : null) ?? sentence(`refusals.${error.kind}`);
    if (text !== null) return text;
  }
  return error.message || t("errors.error");
}
function currentPin() {
  const { connectionId, profile, focusedSessionOwner, gatewayProfile } = host2.state;
  const owner = gatewayProfile && focusedSessionOwner?.get();
  return { connectionId: owner?.connectionId || connectionId.get(), profile: profile.get() };
}
function useAgentPin() {
  useValue2(host2.state.connectionId);
  useValue2(host2.state.profile);
  useValue2(host2.state.focusedSessionOwner ?? host2.state.connectionId);
  useValue2(host2.state.focusedStoredSessionId ?? host2.state.activeSessionId);
  useValue2(host2.state.gatewayProfile ?? host2.state.profile);
  return currentPin();
}
function ambiguousRoute() {
  if (!host2.state.focusedStoredSessionId?.get()) return false;
  const owner = host2.state.focusedSessionOwner?.get();
  const pin = currentPin();
  if (!owner) {
    const { gatewayProfile } = host2.state;
    return !!gatewayProfile && (gatewayProfile.get() || "default") !== (pin.profile || "default");
  }
  return owner.profile !== pin.profile || (owner.connectionId || null) !== pin.connectionId;
}
var samePin = (a, b) => a.connectionId === b.connectionId && a.profile === b.profile;
function patchVoice(pin, id, fields) {
  if (!samePin(currentPin(), pin)) return Promise.reject(new ApiError("agent_changed", pluginCtx().i18n.t("agentChangedNothingSent")));
  return call(`/voices/${encodeURIComponent(id)}`, { method: "PATCH", body: fields, timeoutMs: 6e4 });
}
var agentKey = (pin) => `${pin.connectionId ?? "local"}::${pin.profile}`;
var postSettings = (body) => post("/settings", body);
var addAlias = (name, voice) => post("/aliases", { name, voice });
var removeAlias = (name) => call(`/aliases/${encodeURIComponent(name)}`, { method: "DELETE", timeoutMs: 6e4 });
function versionParts(version) {
  if (typeof version !== "string") return null;
  const core = version.split(/[-+]/)[0];
  return /^\d+\.\d+\.\d+$/.test(core) ? core.split(".").map(Number) : null;
}
function versionAtLeast(version, min) {
  const have = versionParts(version);
  const want = versionParts(min);
  if (!have || !want) return false;
  for (let i = 0; i < 3; i++) if (have[i] !== want[i]) return have[i] > want[i];
  return true;
}
function gatewayAtLeast(min) {
  const available = $available.get();
  return available ? versionAtLeast(available.version, min) : false;
}

// src/desktop/audio.ts
var $playing = atom2(null);
var element = null;
var objectUrl = null;
function base64ToBlob(data, mime) {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}
function bytesToBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(binary);
}
function play(key, data, mime) {
  stop();
  const mine = epoch;
  const failed = () => {
    if (mine !== epoch) return;
    stop();
    host3.notify({ kind: "error", message: pluginCtx().i18n.t("playbackFailed") });
  };
  try {
    objectUrl = URL.createObjectURL(base64ToBlob(data, mime));
    const audio = new Audio(objectUrl);
    element = audio;
    audio.onended = () => {
      if (mine === epoch) stop();
    };
    audio.onerror = failed;
    $playing.set(key);
    void audio.play().catch(failed);
  } catch {
    failed();
  }
}
var epoch = 0;
var playbackEpoch = () => epoch;
var releasePlayback = () => stop();
function stop(key) {
  if (key !== void 0 && $playing.get() !== key) return;
  epoch++;
  element?.pause();
  element = null;
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = null;
  if ($playing.get() !== null) $playing.set(null);
}
var previews = /* @__PURE__ */ new Map();
var $previewRevision = atom2(0);
function cachedPreview(key) {
  return previews.get(key);
}
function rememberPreview(key, value) {
  previews.delete(key);
  previews.set(key, value);
  while (previews.size > 24) previews.delete(previews.keys().next().value);
  $previewRevision.set($previewRevision.get() + 1);
}

// src/desktop/activation.tsx
import { atom as atom3, Checkbox, host as host5, usePluginI18n as usePluginI18n4, useValue as useValue4 } from "@hermes/plugin-sdk";

// src/desktop/providers.tsx
import { Button as Button2, host as host4, usePluginI18n as usePluginI18n3, useValue as useValue3 } from "@hermes/plugin-sdk";
import { useState } from "react";

// src/desktop/ui.tsx
import { Button, Codicon, ErrorState, Skeleton, usePluginI18n as usePluginI18n2 } from "@hermes/plugin-sdk";
import { jsx, jsxs } from "react/jsx-runtime";
var muted = { color: "var(--ui-text-tertiary)" };
var card = {
  background: "var(--ui-bg-card)",
  border: "1px solid var(--ui-stroke-tertiary)",
  borderRadius: 6,
  padding: 16
};
function Rows({ n = 4 }) {
  return /* @__PURE__ */ jsx("div", { "aria-busy": "true", style: { display: "grid", gap: 10, padding: "0 24px" }, children: Array.from({ length: n }, (_, i) => /* @__PURE__ */ jsx(Skeleton, { style: { height: 44 } }, i)) });
}
function BilledNote({ text }) {
  return /* @__PURE__ */ jsxs("p", { style: { ...muted, alignItems: "center", display: "flex", fontSize: 12, gap: 6, margin: 0 }, children: [
    /* @__PURE__ */ jsx(Codicon, { name: "info" }),
    text
  ] });
}
function LoadError({ error, onRetry }) {
  const t = usePluginI18n2(PLUGIN_ID);
  return /* @__PURE__ */ jsx(ErrorState, { description: errorText(error), title: t("loadFailed"), children: /* @__PURE__ */ jsx(Button, { onClick: onRetry, size: "xs", variant: "secondary", children: t("retry") }) });
}

// src/desktop/providers.tsx
import { Fragment, jsx as jsx2, jsxs as jsxs2 } from "react/jsx-runtime";
var providerName = (provider) => provider === "edge" ? "Edge" : provider;
var LIVE_VOICES = {
  "gpt-live": "GPT-Live",
  "grok-live": "Grok Voice",
  "gemini-live": "Gemini Live",
  "elevenlabs-live": "ElevenLabs Realtime"
};
function ConversationHint({ mode }) {
  const t = usePluginI18n3(PLUGIN_ID);
  return /* @__PURE__ */ jsx2(Fragment, { children: mode === "auto" ? t("autoVoiceHint") : t("liveVoiceHint", LIVE_VOICES[mode] ?? mode) });
}
function ProviderSummary({ pin, setup, expanded }) {
  const t = usePluginI18n3(PLUGIN_ID);
  const available = useValue3($available);
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const epoch2 = currentAgentEpoch();
  const current = () => epoch2 === currentAgentEpoch() && samePin(pin, currentPin()) && !ambiguousRoute();
  const change = async () => {
    if (!pending || busy || !current()) return;
    setBusy(true);
    const { service, previous } = pending;
    try {
      const response = await post("/settings", {
        select_provider: service,
        expected_provider: previous,
        confirm: true
      });
      const state = $available.get();
      if (!current() || !state) return;
      $available.set({ ...state, setup: response.setup });
      host4.notify({ kind: "success", message: pluginCtx().i18n.t(service === "tts" ? "speechEnabled" : "dictationEnabled") });
    } catch (failure) {
      if (current()) setError(failure);
    } finally {
      if (current()) {
        setPending(null);
        setBusy(false);
        void refreshAvailability(false);
      }
    }
  };
  const display = (provider) => {
    if (provider === "auto" || provider === "disabled" || provider === "chained") return t(provider);
    return LIVE_VOICES[provider] ?? providerName(provider);
  };
  const providerControl = (service) => {
    if (setup[`${service}_managed`]) {
      return /* @__PURE__ */ jsx2("span", { style: muted, children: expanded ? t("settings.managed") : t("useProviderByOperator", display(setup.tts)) });
    }
    if (setup[`fish_${service}`] || setup[service] === "disabled") return null;
    return /* @__PURE__ */ jsx2(
      Button2,
      {
        disabled: !!pending,
        size: expanded ? "xs" : "sm",
        variant: expanded ? "secondary" : "default",
        onClick: () => {
          setError(null);
          setPending({ service, previous: setup[service] });
        },
        children: t(service === "tts" ? "selectSpeech" : "selectDictation")
      }
    );
  };
  const item = (key, title) => {
    const fish = key !== "mode" && setup[`fish_${key}`];
    return /* @__PURE__ */ jsxs2("div", { style: { display: "grid", alignContent: "start", justifyItems: "start", gap: 4 }, children: [
      /* @__PURE__ */ jsx2("span", { style: muted, children: title }),
      /* @__PURE__ */ jsx2("strong", { style: { fontWeight: 550 }, children: /* @__PURE__ */ jsx2("bdi", { children: fish ? "Fish Audio" : display(setup[key]) }) }),
      expanded && (key === "mode" ? /* @__PURE__ */ jsx2(Button2, { size: "xs", variant: "secondary", onClick: () => openSettings(pin, "voice"), children: t("hermesVoice") }) : providerControl(key))
    ] });
  };
  const shortcut = !expanded && !pending && !setup.fish_tts && providerControl("tts");
  return /* @__PURE__ */ jsxs2("section", { "aria-label": t("voiceSettings"), style: { ...card, padding: "12px 14px", margin: "0 var(--fish-gutter) 16px", fontSize: 12 }, children: [
    /* @__PURE__ */ jsxs2("div", { style: { display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, " + (expanded ? 196 : 92) + "px), 1fr))" }, children: [
      item("tts", t("speech")),
      item("stt", t("dictation")),
      item("mode", t("conversation"))
    ] }),
    shortcut && /* @__PURE__ */ jsxs2("div", { style: { display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8, marginTop: 10 }, children: [
      shortcut,
      setup.voice && !setup.tts_managed && /* @__PURE__ */ jsx2("span", { style: muted, children: t("switchSpeech", display(setup.tts)) })
    ] }),
    (expanded || pending) && setup.mode !== "chained" && /* @__PURE__ */ jsx2("p", { style: { ...muted, marginBottom: 0 }, children: /* @__PURE__ */ jsx2(ConversationHint, { mode: setup.mode }) }),
    pending && /* @__PURE__ */ jsxs2("div", { style: { paddingTop: 12 }, role: "group", "aria-label": t("confirm"), children: [
      /* @__PURE__ */ jsxs2("p", { style: { margin: "0 0 8px" }, children: [
        t(pending.service === "tts" ? "replaceSpeech" : "replaceDictation", display(pending.previous), pin.profile),
        available && available.account && /* @__PURE__ */ jsxs2(Fragment, { children: [
          " ",
          t("providerCost")
        ] })
      ] }),
      /* @__PURE__ */ jsxs2("div", { style: { display: "flex", flexWrap: "wrap", gap: 6 }, children: [
        /* @__PURE__ */ jsx2(Button2, { loading: busy, size: "xs", onClick: () => void change(), children: t("confirm") }),
        /* @__PURE__ */ jsx2(Button2, { disabled: busy, size: "xs", variant: "ghost", onClick: () => setPending(null), children: t("cancel") })
      ] })
    ] }),
    error != null && /* @__PURE__ */ jsx2("p", { role: "alert", children: error instanceof ApiError && ["provider_changed", "stt_disabled"].includes(error.kind) ? t("providerChanged") : errorText(error) })
  ] });
}

// src/desktop/activation.tsx
import { jsx as jsx3, jsxs as jsxs3 } from "react/jsx-runtime";
var $choices = atom3(null);
var automatic = (s) => s.tts === "edge" && s.tts_explicit === false;
var selectable = (s, service) => !s[`fish_${service}`] && !s[`${service}_managed`] && s[service] !== "disabled";
function ActivationOptions() {
  const t = usePluginI18n4(PLUGIN_ID);
  const choices = useValue4($choices);
  if (!choices) return null;
  const { setup } = choices;
  const option = (key, label2, provider) => /* @__PURE__ */ jsxs3("label", { style: { display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }, children: [
    /* @__PURE__ */ jsx3(
      Checkbox,
      {
        "aria-label": label2,
        checked: choices[key],
        style: choices[key] ? void 0 : { borderColor: "var(--ui-text-tertiary)" },
        onCheckedChange: (checked) => {
          if ($choices.get() === choices) $choices.set({ ...choices, [key]: checked === true, editedAt: Date.now() });
        }
      }
    ),
    /* @__PURE__ */ jsxs3("span", { children: [
      label2,
      provider && /* @__PURE__ */ jsxs3("span", { style: muted, children: [
        " \xB7 ",
        t("replacesProvider", providerName(provider))
      ] })
    ] })
  ] });
  return /* @__PURE__ */ jsxs3("fieldset", { style: { border: 0, padding: 0, margin: "0 0 14px", display: "grid", gap: 8, fontSize: 13, minWidth: 0 }, children: [
    /* @__PURE__ */ jsx3("legend", { style: { padding: "0 0 8px", fontWeight: 550 }, children: t("afterVerification") }),
    selectable(setup, "tts") && option("speech", t("selectSpeech"), automatic(setup) ? null : setup.tts),
    selectable(setup, "stt") && option("dictation", t("selectDictation"), setup.stt === "auto" ? null : setup.stt),
    /* @__PURE__ */ jsx3("span", { style: { ...muted, fontSize: 12 }, children: t("providerCost") }),
    setup.mode !== "chained" && /* @__PURE__ */ jsx3("span", { style: muted, children: /* @__PURE__ */ jsx3(ConversationHint, { mode: setup.mode }) })
  ] });
}
var CHOICE_LIFETIME = 15 * 6e4;
function activationGate() {
  const seen = /* @__PURE__ */ new Set();
  let pending;
  let correction;
  let generation = 0;
  const reset = () => {
    generation++;
    pending = void 0;
    correction = void 0;
    $choices.set(null);
  };
  const observe = (state, settingsSaved) => {
    const pin = currentPin();
    const id = JSON.stringify([pin.connectionId, pin.profile]);
    const first = !seen.has(id);
    seen.add(id);
    const setup = state.setup;
    if (state.activation !== true || !setup || state.account !== true || typeof state.key !== "boolean") {
      reset();
      return;
    }
    const previous = $choices.get();
    if (!state.key) {
      if (!selectable(setup, "tts") && !selectable(setup, "stt")) {
        reset();
        return;
      }
      const old = previous?.setup;
      if (old && old.tts === setup.tts && old.stt === setup.stt && old.tts_explicit === setup.tts_explicit && old.tts_managed === setup.tts_managed && old.stt_managed === setup.stt_managed && old.mode === setup.mode) return;
      reset();
      $choices.set({ setup, speech: first && selectable(setup, "tts") && automatic(setup), dictation: false });
      return;
    }
    if (pending) return pending;
    const choice = previous ?? (settingsSaved ? correction : void 0);
    if (!choice) return;
    $choices.set(null);
    correction = void 0;
    if (!choice.speech && !choice.dictation) return;
    if (choice.editedAt && Date.now() - choice.editedAt > CHOICE_LIFETIME) return;
    const mine = generation;
    const current = () => generation === mine && samePin(pin, currentPin()) && !ambiguousRoute();
    const t = pluginCtx().i18n.t;
    const started = Date.now();
    pending = post("/activate", {
      speech: choice.speech ? automatic(choice.setup) ? "default" : "replace" : "keep",
      expected_tts: choice.setup.tts,
      expected_stt: choice.setup.stt,
      dictation: choice.dictation
    }).then((result) => {
      if (!current()) return;
      const message = [choice.speech && t("speechEnabled"), choice.dictation && t("dictationEnabled")].filter(Boolean).join(" ");
      host5.notify({ kind: "success", message });
      return result;
    }, (error) => {
      if (!current()) return;
      if (error instanceof ApiError && error.kind === "credential") {
        correction = { ...choice, editedAt: choice.editedAt ?? started };
      }
      const message = error instanceof ApiError && ["provider_changed", "stt_disabled"].includes(error.kind) ? t("providerChanged") : errorText(error);
      host5.notify({ kind: "error", message });
      return void 0;
    }).finally(() => {
      if (generation === mine) pending = void 0;
    });
    return pending;
  };
  return { reset, observe };
}

// src/desktop/limits.ts
var clamp = (value, limit) => value.length <= limit ? value : Array.from(value).slice(0, limit).join("");
var LIMITS = { title: 100, description: 500, instruction: 2e3, sampleText: 150, aliasName: 32, aliasVoice: 128, search: 100, previewText: 200 };

// src/desktop/page.tsx
import {
  atom as atom5,
  Badge,
  Button as Button5,
  Codicon as Codicon4,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState as ErrorState3,
  host as host8,
  Input as Input3,
  SearchField,
  Select as Select2,
  SelectContent as SelectContent2,
  SelectItem as SelectItem2,
  SelectTrigger as SelectTrigger2,
  SelectValue as SelectValue2,
  Textarea as Textarea2,
  SegmentedControl,
  useQuery as useQuery2,
  useQueryClient as useQueryClient2,
  usePluginI18n as usePluginI18n7,
  useValue as useValue7
} from "@hermes/plugin-sdk";
import { useEffect as useEffect3, useState as useState4 } from "react";

// src/desktop/create.tsx
import { Button as Button3, Checkbox as Checkbox2, Codicon as Codicon2, host as host6, Input, Textarea, useQueryClient, usePluginI18n as usePluginI18n5, useValue as useValue5 } from "@hermes/plugin-sdk";
import { useEffect, useRef, useState as useState2 } from "react";

// src/desktop/favourites.ts
import { atom as atom4 } from "@hermes/plugin-sdk";
var favouritesKey = (pin) => `favourites:${agentKey(pin)}`;
var $favouritesRevision = atom4(0);
function readFavourites(pin) {
  return pluginCtx().storage.get(favouritesKey(pin), []);
}
function writeFavourites(pin, list) {
  pluginCtx().storage.set(favouritesKey(pin), list);
  $favouritesRevision.set($favouritesRevision.get() + 1);
}
function forgetFavourite(pin, id) {
  const list = readFavourites(pin);
  if (list.some((f) => f.id === id)) writeFavourites(pin, list.filter((f) => f.id !== id));
}
function keepCreated(pin, voice) {
  const available = $available.get();
  if (!available || available.account !== false) return false;
  const list = readFavourites(pin);
  if (!list.some((f) => f.id === voice.id)) writeFavourites(pin, [...list, { id: voice.id, title: voice.title }]);
  return true;
}

// src/desktop/upload.ts
var MAX_FILES = 3;
var MAX_FILE_BYTES = 10 * 1024 * 1024;
var AgentChanged = class extends Error {
  constructor() {
    super("agent changed");
  }
};
var readChunk = async (slice) => bytesToBase64(new Uint8Array(await slice.arrayBuffer()));
async function cloneVoice(files, meta, pin, deps, onProgress) {
  const read = deps.readChunk ?? readChunk;
  const epoch2 = deps.epoch?.();
  const still = () => samePin(deps.current(), pin) && deps.epoch?.() === epoch2;
  const send = (path, body, timeoutMs) => {
    if (!still()) throw new AgentChanged();
    return deps.rest(path, { method: "POST", body, timeoutMs }).then((res) => {
      if (!still()) throw new AgentChanged();
      if (res && res.ok === false) throw new ApiError(res.kind ?? "error", res.message ?? "", res.detail);
      return res;
    });
  };
  const uploaded = [];
  const total = files.reduce((sum, file) => sum + file.size, 0);
  let sent = 0;
  let finishing = false;
  try {
    for (const [index, file] of files.entries()) {
      const start = await send("/clone/start", { size: file.size }, 3e4);
      uploaded.push({ upload_id: start.upload_id, size: file.size });
      if (!Number.isInteger(start.chunk_bytes) || start.chunk_bytes <= 0) throw new ApiError("bad_chunk_size", "");
      for (let offset = 0; offset < file.size; offset += start.chunk_bytes) {
        const data = await read(file.slice(offset, offset + start.chunk_bytes));
        await send("/clone/chunk", { upload_id: start.upload_id, offset, data }, 12e4);
        if (!still()) throw new AgentChanged();
        sent += Math.min(start.chunk_bytes, file.size - offset);
        onProgress?.(index + 1, sent, total);
      }
    }
    finishing = true;
    const done = await send(
      "/clone/finish",
      { files: uploaded, title: meta.title, description: meta.description || void 0, consent: meta.consent },
      6e5
    );
    return { ...done.voice, saved_name: done.saved_name, saved_name_note: done.saved_name_note };
  } catch (error) {
    if (!finishing && still()) {
      for (const item of uploaded) {
        void deps.rest("/clone/abort", { method: "POST", body: { upload_id: item.upload_id } }).catch(() => void 0);
      }
    }
    throw error;
  }
}

// src/desktop/create.tsx
import { Fragment as Fragment2, jsx as jsx4, jsxs as jsxs4 } from "react/jsx-runtime";
var label = { display: "grid", fontSize: 12, gap: 6, minWidth: 0 };
var panel = { ...card, minWidth: 0, overflowWrap: "anywhere" };
var DESIGN_TTL_MS = 60 * 6e4;
function CreateTab(props) {
  return /* @__PURE__ */ jsxs4("div", { style: { display: props.active ? "grid" : "none", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))", padding: "0 var(--fish-gutter, 24px)" }, children: [
    /* @__PURE__ */ jsx4(DesignCard, { ...props }),
    /* @__PURE__ */ jsx4(CloneCard, { ...props })
  ] });
}
function CloneCard({ active, pin }) {
  const t = usePluginI18n5(PLUGIN_ID);
  const billedNote = useAccountText("cloneBilled", "operatorCloneBilled");
  const client = useQueryClient();
  const input = useRef(null);
  const [files, setFiles] = useState2([]);
  const [title, setTitle] = useState2("");
  const [description, setDescription] = useState2("");
  const [consent, setConsent] = useState2(false);
  const [status, setStatus] = useState2(null);
  const [busy, setBusy] = useState2(false);
  const pick = (event) => {
    const chosen = Array.from(event.target.files ?? []);
    event.target.value = "";
    const tooBig = chosen.find((file) => file.size > MAX_FILE_BYTES);
    if (chosen.length > MAX_FILES) return setStatus({ key: "tooMany", args: [] });
    const empty = chosen.find((file) => file.size === 0);
    if (empty) return setStatus({ key: "emptyFile", args: [empty.name] });
    if (tooBig) return setStatus({ key: "tooLarge", args: [tooBig.name] });
    setStatus(null);
    setFiles(chosen);
  };
  const inFlight = useRef(false);
  const owner = currentAgentEpoch();
  const current = () => currentAgentEpoch() === owner && !ambiguousRoute() && samePin(currentPin(), pin);
  const submit = async () => {
    if (inFlight.current) return;
    if (!current()) return setStatus({ key: "agentChangedNothingSent", args: [] });
    inFlight.current = true;
    setBusy(true);
    try {
      const voice = await cloneVoice(
        files,
        { consent, description: description.trim(), title: title.trim() },
        pin,
        { current: currentPin, epoch: currentAgentEpoch, rest: (path, opts) => pluginCtx().rest(path, opts) },
        (n, sent, total) => setStatus({ key: "uploading", args: [n, files.length, Math.round(sent / Math.max(1, total) * 100)] })
      );
      if (!current()) return;
      setStatus({ key: keepCreated(pin, voice) ? "operatorCloned" : "cloned", args: [voice.title] });
      notifySavedName(voice);
      setFiles([]);
      setTitle("");
      setDescription("");
      setConsent(false);
      void client.invalidateQueries({ queryKey: ["fish-audio", agentKey(pin), "mine"] });
      void refreshAvailability();
    } catch (error) {
      if (!current()) return;
      setStatus(error instanceof AgentChanged ? { key: "agentChanged", args: [] } : errorText(error));
    } finally {
      inFlight.current = false;
      if (current()) setBusy(false);
    }
  };
  if (!active) return null;
  const ready = files.length > 0 && title.trim().length > 0 && consent && !busy;
  return /* @__PURE__ */ jsxs4("section", { style: panel, children: [
    /* @__PURE__ */ jsx4("h2", { style: { fontSize: 15, fontWeight: 600, margin: "0 0 4px" }, children: t("cloneTitle") }),
    /* @__PURE__ */ jsx4("p", { style: { ...muted, fontSize: 12, lineHeight: 1.5, margin: "0 0 12px" }, children: t("cloneBody") }),
    /* @__PURE__ */ jsxs4("div", { style: { display: "grid", gap: 10 }, children: [
      /* @__PURE__ */ jsx4("input", { accept: "audio/*,.mp3,.wav,.ogg,.webm,.flac,.m4a,.mp4", hidden: true, multiple: true, onChange: pick, ref: input, type: "file" }),
      /* @__PURE__ */ jsxs4("div", { style: { alignItems: "center", display: "flex", flexWrap: "wrap", gap: 8 }, children: [
        /* @__PURE__ */ jsxs4(Button3, { disabled: busy, onClick: () => input.current?.click(), size: "xs", variant: "secondary", children: [
          /* @__PURE__ */ jsx4(Codicon2, { name: "cloud-upload" }),
          t("chooseFiles")
        ] }),
        /* @__PURE__ */ jsx4("span", { style: { ...muted, fontSize: 12 }, children: files.map((file) => file.name).join(", ") })
      ] }),
      /* @__PURE__ */ jsxs4("label", { style: label, children: [
        t("voiceTitle"),
        /* @__PURE__ */ jsx4(Input, { disabled: busy, onChange: (e) => setTitle(clamp(e.target.value, LIMITS.title)), value: title })
      ] }),
      /* @__PURE__ */ jsxs4("label", { style: label, children: [
        t("descriptionOptional"),
        /* @__PURE__ */ jsx4(Input, { disabled: busy, onChange: (e) => setDescription(clamp(e.target.value, LIMITS.description)), value: description })
      ] }),
      /* @__PURE__ */ jsxs4("label", { style: { alignItems: "flex-start", display: "flex", fontSize: 12, gap: 8, lineHeight: 1.4 }, children: [
        /* @__PURE__ */ jsx4(
          Checkbox2,
          {
            "aria-label": t("consent"),
            checked: consent,
            disabled: busy,
            onCheckedChange: (value) => setConsent(value === true),
            style: consent ? void 0 : { borderColor: "var(--ui-text-tertiary)" }
          }
        ),
        /* @__PURE__ */ jsx4("span", { children: t("consent") })
      ] }),
      /* @__PURE__ */ jsx4(BilledNote, { text: billedNote }),
      /* @__PURE__ */ jsxs4("div", { style: { alignItems: "center", display: "flex", flexWrap: "wrap", gap: 10 }, children: [
        /* @__PURE__ */ jsx4(Button3, { disabled: !ready, loading: busy, onClick: () => void submit(), children: t("clone") }),
        status && /* @__PURE__ */ jsx4("span", { role: "status", style: { ...muted, fontSize: 12 }, children: typeof status === "string" ? status : t(status.key, ...status.args) })
      ] })
    ] })
  ] });
}
function DesignCard({ active, pin }) {
  const t = usePluginI18n5(PLUGIN_ID);
  const billedNote = useAccountText("designBilled", "operatorDesignBilled");
  const available = useValue5($available);
  const savedKey = available && available.account === false ? "operatorSaved" : "saved";
  const client = useQueryClient();
  const playing = useValue5($playing);
  const [instruction, setInstruction] = useState2("");
  const [candidates, setCandidates] = useState2([]);
  const [names, setNames] = useState2({});
  const [saved, setSaved] = useState2({});
  const [expiresAt, setExpiresAt] = useState2(0);
  const [expired, setExpired] = useState2(false);
  const [busy, setBusy] = useState2(null);
  const inFlight = useRef(false);
  const owner = currentAgentEpoch();
  const current = () => currentAgentEpoch() === owner && !ambiguousRoute() && samePin(currentPin(), pin);
  const expire = () => {
    for (const candidate of candidates) if (candidate) stop(`design:${candidate.design_token}`);
    if (candidates.some((c) => c && !saved[c.design_token])) setExpired(true);
    setExpiresAt(0);
    setCandidates([]);
    setNames({});
    setSaved({});
  };
  useEffect(() => {
    if (!expiresAt || busy) return;
    const timer = setTimeout(expire, Math.max(0, expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [expiresAt, busy, candidates, saved]);
  const design = async () => {
    if (inFlight.current) return;
    if (!current()) return host6.notify({ kind: "error", message: pluginCtx().i18n.t("agentChangedNothingSent") });
    inFlight.current = true;
    setBusy("design");
    stop();
    try {
      const res = await post("/design", { instruction: instruction.trim(), n: 2 }, 18e4);
      if (!current()) return;
      setCandidates(res.candidates);
      setExpiresAt(Date.now() + DESIGN_TTL_MS);
      setExpired(false);
      setNames({});
      setSaved({});
      void refreshAvailability();
    } catch (error) {
      if (current()) host6.notify({ kind: "error", message: errorText(error) });
    } finally {
      inFlight.current = false;
      if (current()) setBusy(null);
    }
  };
  const save = async (candidate) => {
    if (inFlight.current) return;
    if (!current()) return host6.notify({ kind: "error", message: pluginCtx().i18n.t("agentChangedNothingSent") });
    if (Date.now() >= expiresAt) return expire();
    const title = (names[candidate.design_token] ?? "").trim();
    inFlight.current = true;
    setBusy(candidate.design_token);
    try {
      const res = await post("/design/save", { design_token: candidate.design_token, title }, 12e4);
      if (!current()) return;
      setSaved({ ...saved, [candidate.design_token]: res.voice.title });
      host6.notify({ kind: "success", message: keepCreated(pin, res.voice) ? pluginCtx().i18n.t("operatorSaved", res.voice.title) : pluginCtx().i18n.t("saved", res.voice.title) });
      notifySavedName({ ...res.voice, saved_name: res.saved_name, saved_name_note: res.saved_name_note });
      void client.invalidateQueries({ queryKey: ["fish-audio", agentKey(pin), "mine"] });
    } catch (error) {
      if (!current()) return;
      if (error instanceof ApiError && error.kind === "invalid" && error.message.startsWith("Unknown or expired design")) {
        stop(`design:${candidate.design_token}`);
        setExpired(true);
        setCandidates(candidates.map((c) => c === candidate ? null : c));
        setNames((currentNames) => {
          const { [candidate.design_token]: removed, ...rest } = currentNames;
          return rest;
        });
      } else host6.notify({ kind: "error", message: errorText(error) });
    } finally {
      inFlight.current = false;
      if (current()) setBusy(null);
    }
  };
  if (!active) return null;
  return /* @__PURE__ */ jsxs4("section", { style: panel, children: [
    /* @__PURE__ */ jsx4("h2", { style: { fontSize: 15, fontWeight: 600, margin: "0 0 4px" }, children: t("designTitle") }),
    /* @__PURE__ */ jsx4("p", { style: { ...muted, fontSize: 12, lineHeight: 1.5, margin: "0 0 12px" }, children: t("designBody") }),
    /* @__PURE__ */ jsxs4("div", { style: { display: "grid", gap: 10 }, children: [
      /* @__PURE__ */ jsx4(
        Textarea,
        {
          "aria-label": t("designTitle"),
          disabled: busy !== null,
          onChange: (e) => setInstruction(clamp(e.target.value, LIMITS.instruction)),
          placeholder: t("designPlaceholder"),
          rows: 3,
          value: instruction
        }
      ),
      /* @__PURE__ */ jsx4(BilledNote, { text: billedNote }),
      /* @__PURE__ */ jsx4("div", { children: /* @__PURE__ */ jsx4(Button3, { disabled: !instruction.trim() || busy !== null, loading: busy === "design", onClick: () => void design(), children: busy === "design" ? t("designing") : t("design") }) }),
      expired && /* @__PURE__ */ jsx4("span", { role: "status", style: { ...muted, fontSize: 12 }, children: t("designExpired") }),
      candidates.map((candidate, i) => {
        if (!candidate) return null;
        const key = `design:${candidate.design_token}`;
        return /* @__PURE__ */ jsxs4(
          "div",
          {
            style: { alignItems: "center", borderTop: "1px solid var(--ui-stroke-tertiary)", display: "flex", flexWrap: "wrap", gap: 8, paddingTop: 10 },
            children: [
              /* @__PURE__ */ jsxs4(
                Button3,
                {
                  disabled: !candidate.audio,
                  onClick: () => current() && (playing === key ? stop() : candidate.audio && play(key, candidate.audio, candidate.mime)),
                  size: "xs",
                  variant: "secondary",
                  children: [
                    /* @__PURE__ */ jsx4(Codicon2, { name: playing === key ? "debug-stop" : "play" }),
                    t("candidate", i + 1)
                  ]
                }
              ),
              saved[candidate.design_token] ? /* @__PURE__ */ jsx4("span", { style: { ...muted, fontSize: 12 }, children: t(savedKey, saved[candidate.design_token]) }) : /* @__PURE__ */ jsxs4(Fragment2, { children: [
                /* @__PURE__ */ jsx4("div", { style: { flex: 1, minWidth: 140 }, children: /* @__PURE__ */ jsx4(
                  Input,
                  {
                    "aria-label": t("saveAsN", i + 1),
                    disabled: busy === candidate.design_token,
                    onChange: (e) => setNames({ ...names, [candidate.design_token]: clamp(e.target.value, LIMITS.title) }),
                    placeholder: t("saveAs"),
                    value: names[candidate.design_token] ?? ""
                  }
                ) }),
                /* @__PURE__ */ jsx4(
                  Button3,
                  {
                    disabled: !(names[candidate.design_token] ?? "").trim() || busy !== null,
                    loading: busy === candidate.design_token,
                    onClick: () => void save(candidate),
                    size: "xs",
                    children: t("save")
                  }
                )
              ] })
            ]
          },
          candidate.design_token
        );
      })
    ] })
  ] });
}
function notifySavedName(voice) {
  if (voice.saved_name) host6.notify({ kind: "info", message: pluginCtx().i18n.t("savedNameAdded", voice.saved_name, voice.title) });
  else if (voice.saved_name_note) host6.notify({ kind: "warning", message: voice.saved_name_note });
}

// src/desktop/settings-page.tsx
import {
  Button as Button4,
  Codicon as Codicon3,
  ErrorState as ErrorState2,
  host as host7,
  Input as Input2,
  ListRow,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  useQuery,
  usePluginI18n as usePluginI18n6,
  useValue as useValue6
} from "@hermes/plugin-sdk";
import { useEffect as useEffect2, useRef as useRef2, useState as useState3 } from "react";
import { Fragment as Fragment3, jsx as jsx5, jsxs as jsxs5 } from "react/jsx-runtime";
var SETTINGS_VERSION = "1.4.0";
var DEFAULT_MODEL = "__fish_default__";
var HEX32 = /^[0-9a-f]{32}$/;
var NAME = /^\p{L}[\p{L}\p{M}\p{N}_-]{0,31}$/u;
var RESERVED = ["add", "remove", "list", "current", "default"];
function badAliasName(raw) {
  const name = raw.trim().normalize("NFKC").toLowerCase();
  return [...name].length > LIMITS.aliasName || !NAME.test(name) || HEX32.test(name) || RESERVED.includes(name);
}
var shortId = (id) => id.slice(0, 8);
var CONTROL_HEIGHT = 32;
var control = { boxSizing: "border-box", height: CONTROL_HEIGHT, width: "100%" };
var TITLE_FETCHES = 50;
function VoiceTitle({ pin, id, known, fetch = true }) {
  const voice = useQuery({
    enabled: fetch && !known,
    queryFn: () => readFor(pin, `/voices/${encodeURIComponent(id)}`),
    queryKey: ["fish-audio", agentKey(pin), "voice", id],
    retry: false,
    staleTime: 3e5
  });
  return /* @__PURE__ */ jsx5("bdi", { children: known || voice.data?.voice?.title || shortId(id) });
}
function SettingsPage({ embedded = false }) {
  const t = usePluginI18n6(PLUGIN_ID);
  const available = useValue6($available);
  const availableError = useValue6($availableError);
  const pin = useAgentPin();
  const { profile } = pin;
  if (ambiguousRoute()) return /* @__PURE__ */ jsx5("p", { children: t("switchAgent") });
  let body;
  if (available === false) {
    body = /* @__PURE__ */ jsxs5(Notice, { text: t("checkPlugin"), children: [
      /* @__PURE__ */ jsx5(Button4, { onClick: () => openSettings(pin, "plugins"), size: "xs", variant: "secondary", children: t("openPlugins") }),
      /* @__PURE__ */ jsx5(Button4, { onClick: () => void refreshAvailability(), size: "xs", variant: "ghost", children: t("checkAgain") })
    ] });
  } else if (available === null) {
    body = availableError ? /* @__PURE__ */ jsx5(ErrorState2, { description: errorText(availableError), title: t("unreachable", profile), children: /* @__PURE__ */ jsx5(Button4, { onClick: () => void refreshAvailability(), size: "xs", variant: "secondary", children: t("checkAgain") }) }) : /* @__PURE__ */ jsx5(Rows, { n: 3 });
  } else if (!gatewayAtLeast(SETTINGS_VERSION)) {
    body = /* @__PURE__ */ jsx5(Notice, { text: t("settings.restart"), children: /* @__PURE__ */ jsx5(Button4, { onClick: () => openTab("library"), size: "xs", variant: "secondary", children: t("settings.voicesPage") }) });
  } else if (!available.key) {
    body = /* @__PURE__ */ jsx5(Onboarding, { operator: available.account === false, profile, freeModel: available.free_model });
  } else {
    body = /* @__PURE__ */ jsx5(Sections, { operator: available.account === false, pin }, agentKey(pin) + ":" + currentAgentEpoch());
  }
  return /* @__PURE__ */ jsxs5("div", { style: { display: "grid", gap: 8 }, children: [
    !embedded && /* @__PURE__ */ jsx5("p", { style: { ...muted, fontSize: 12, margin: 0 }, children: t("forAgent", profile) }),
    body
  ] });
}
function Notice({ text, children }) {
  return /* @__PURE__ */ jsxs5("div", { style: { display: "grid", gap: 10, justifyItems: "start" }, children: [
    /* @__PURE__ */ jsx5("p", { style: { ...muted, fontSize: 13, lineHeight: 1.5, margin: 0, maxWidth: 560 }, children: text }),
    children
  ] });
}
function Section({ title, children }) {
  return /* @__PURE__ */ jsxs5("section", { style: { marginTop: 12 }, children: [
    /* @__PURE__ */ jsx5("h3", { style: { color: "var(--ui-text-secondary)", fontSize: 12, fontWeight: 600, margin: 0 }, children: title }),
    children
  ] });
}
function Sections({ pin, operator }) {
  const t = usePluginI18n6(PLUGIN_ID);
  const available = useValue6($available);
  const setup = available ? available.setup : void 0;
  const [state, setState] = useState3(null);
  const [error, setError] = useState3(null);
  const [busy, setBusy] = useState3(null);
  const [name, setName] = useState3("");
  const [voice, setVoice] = useState3(null);
  const [speed, setSpeed] = useState3(1);
  const speedDirty = useRef2(false);
  const [badName, setBadName] = useState3(false);
  const generation = useRef2(0);
  useValue6($favouritesRevision);
  const favourites = readFavourites(pin);
  const load = () => {
    const mine = ++generation.current;
    setError(null);
    readFor(pin, "/settings").then(
      (res) => {
        if (mine !== generation.current) return;
        setState(res);
        if (!speedDirty.current || res.managed.includes("speed")) {
          setSpeed(res.speed ?? 1);
          speedDirty.current = false;
        }
      },
      (failure) => mine === generation.current && setError(failure)
    );
  };
  useEffect2(() => {
    load();
    return () => void generation.current++;
  }, []);
  const current = state?.voice ?? setup?.voice ?? null;
  const favouriteTitle = (id) => favourites.find((f) => f.id === id)?.title;
  const write = async (id, send, apply) => {
    const i18n = pluginCtx().i18n;
    if (!samePin(currentPin(), pin)) return host7.notify({ kind: "error", message: i18n.t("agentChangedNothingSent") });
    const epoch2 = currentAgentEpoch();
    const mine = ++generation.current;
    setBusy(id);
    try {
      const res = await send();
      if (!samePin(currentPin(), pin) || epoch2 !== currentAgentEpoch()) {
        return host7.notify({ kind: "error", message: i18n.t("settings.agentChangedAfterSend", pin.profile) });
      }
      if (mine === generation.current) apply(res);
    } catch (failure) {
      if (samePin(currentPin(), pin)) host7.notify({ kind: "error", message: errorText(failure) });
    } finally {
      if (samePin(currentPin(), pin)) setBusy((previous) => previous === id ? null : previous);
    }
  };
  const saved = (message) => host7.notify({ kind: "success", message });
  const applySettings = (res) => {
    const current2 = $available.get();
    if (current2) {
      const { voice: voice2, model, speed: speed2 } = res;
      $available.set({
        ...current2,
        lastSave: void 0,
        setup: current2.setup && { ...current2.setup, voice: voice2, model, speed: speed2 }
      });
      void refreshAvailability(false);
    }
    setState(res);
    if (!speedDirty.current && typeof res.speed === "number") setSpeed(res.speed);
  };
  if (error) {
    return /* @__PURE__ */ jsx5(ErrorState2, { description: errorText(error), title: t("settings.loadFailed"), children: /* @__PURE__ */ jsx5(Button4, { onClick: load, size: "xs", variant: "secondary", children: t("retry") }) });
  }
  if (!state) return /* @__PURE__ */ jsx5(Rows, { n: 3 });
  const managed = (key) => state.managed.includes(key);
  const managedNote = (key) => managed(key) ? /* @__PURE__ */ jsx5("div", { style: { ...muted, fontSize: 12, marginTop: 4 }, children: t("settings.managed") }) : void 0;
  const locked = busy !== null;
  const models = state.model && !state.models.some((m) => m.id === state.model) ? [...state.models, { id: state.model, display: state.model, deprecated: false }] : state.models;
  const setModel = (value) => {
    const model = value === DEFAULT_MODEL ? null : value;
    if (model === state.model) return;
    void write("model", () => postSettings({ model }), (res) => {
      applySettings(res);
      saved(pluginCtx().i18n.t("settings.modelSaved"));
    });
  };
  const aliasVoice = voice ?? current ?? "";
  const saveSpeed = (value) => void write("speed", () => postSettings({ speed: value }), (res) => {
    speedDirty.current = false;
    applySettings(res);
    saved(pluginCtx().i18n.t("settings.speedSaved"));
  });
  const add = () => {
    if (badAliasName(name)) return setBadName(true);
    const typed = name.trim();
    void write("add", () => addAlias(typed, aliasVoice.trim()), (res) => {
      setState((s) => s && { ...s, aliases: res.aliases });
      load();
      setName("");
      setVoice(null);
      saved(pluginCtx().i18n.t(res.updated ? "settings.updated" : "settings.added", typed.toLowerCase()));
    });
  };
  const remove = (alias) => void write(`remove:${alias}`, () => removeAlias(alias), (res) => {
    setState((s) => s && { ...s, aliases: res.aliases });
    load();
    saved(pluginCtx().i18n.t("settings.removed", alias));
  });
  return /* @__PURE__ */ jsxs5("div", { children: [
    /* @__PURE__ */ jsx5(Section, { title: t("settings.voiceSection"), children: /* @__PURE__ */ jsx5(
      ListRow,
      {
        action: /* @__PURE__ */ jsxs5(Fragment3, { children: [
          /* @__PURE__ */ jsx5(Button4, { disabled: managed("voice"), onClick: () => openTab("library"), size: "xs", variant: "secondary", children: t("settings.change") }),
          state.voice && /* @__PURE__ */ jsx5(
            Button4,
            {
              disabled: managed("voice") || locked,
              loading: busy === "reset",
              onClick: () => void write("reset", () => postSettings({ voice: null }), (res) => {
                applySettings(res);
                saved(pluginCtx().i18n.t("settings.resetDone"));
              }),
              size: "xs",
              variant: "ghost",
              children: t("settings.reset")
            }
          )
        ] }),
        below: managedNote("voice"),
        description: current ? /* @__PURE__ */ jsx5(VoiceTitle, { id: current, known: favouriteTitle(current), pin }) : t("settings.defaultVoice"),
        title: t(current && setup && !setup.fish_tts ? "savedForFish" : "settings.currentVoice")
      }
    ) }),
    /* @__PURE__ */ jsx5(Section, { title: t("settings.modelSection"), children: /* @__PURE__ */ jsx5(
      ListRow,
      {
        action: /* @__PURE__ */ jsx5("div", { style: { width: 220 }, children: /* @__PURE__ */ jsxs5(Select, { disabled: managed("model") || locked, onValueChange: setModel, value: state.model ?? DEFAULT_MODEL, children: [
          /* @__PURE__ */ jsx5(SelectTrigger, { "aria-label": t("settings.model"), children: /* @__PURE__ */ jsx5(SelectValue, {}) }),
          /* @__PURE__ */ jsxs5(SelectContent, { children: [
            /* @__PURE__ */ jsx5(SelectItem, { value: DEFAULT_MODEL, children: t("settings.defaultModel") }),
            models.map((model) => /* @__PURE__ */ jsx5(SelectItem, { value: model.id, children: model.display }, model.id))
          ] })
        ] }) }),
        below: managedNote("model"),
        description: setup && !setup.fish_tts ? void 0 : t("settings.modelHint"),
        title: t("settings.model")
      }
    ) }),
    typeof state.speed === "number" && /* @__PURE__ */ jsx5(Section, { title: t("settings.readingSpeed"), children: /* @__PURE__ */ jsx5(
      ListRow,
      {
        action: /* @__PURE__ */ jsxs5("div", { style: { alignItems: "center", display: "flex", flexWrap: "wrap", gap: 8 }, children: [
          /* @__PURE__ */ jsx5(
            "input",
            {
              "aria-label": t("settings.readingSpeed"),
              type: "range",
              min: 0.5,
              max: 2,
              step: 0.05,
              "aria-valuetext": `${speed.toFixed(2)}\xD7`,
              disabled: managed("speed") || locked,
              value: speed,
              onChange: (e) => {
                speedDirty.current = true;
                setSpeed(Number(e.target.value));
              }
            }
          ),
          /* @__PURE__ */ jsxs5("output", { children: [
            speed.toFixed(2),
            "\xD7"
          ] }),
          /* @__PURE__ */ jsx5(
            Button4,
            {
              disabled: managed("speed") || locked || speed === state.speed,
              onClick: () => saveSpeed(speed),
              size: "xs",
              variant: "secondary",
              children: t("settings.saveSpeed")
            }
          ),
          /* @__PURE__ */ jsx5(
            Button4,
            {
              "aria-label": t("settings.resetSpeed"),
              disabled: managed("speed") || locked,
              onClick: () => saveSpeed(null),
              size: "xs",
              variant: "ghost",
              children: t("settings.reset")
            }
          )
        ] }),
        below: managedNote("speed"),
        title: t("settings.readingSpeed")
      }
    ) }),
    /* @__PURE__ */ jsxs5(Section, { title: t("settings.namesSection"), children: [
      /* @__PURE__ */ jsx5("p", { style: { ...muted, fontSize: 12, lineHeight: 1.5, margin: "4px 0 0" }, children: t("settings.namesHint") }),
      managedNote("aliases"),
      state.aliases.length === 0 && /* @__PURE__ */ jsx5("p", { style: { ...muted, fontSize: 13, margin: "8px 0 0" }, children: t("settings.noNames") }),
      state.aliases.map((alias, index) => /* @__PURE__ */ jsx5(
        ListRow,
        {
          action: /* @__PURE__ */ jsx5(
            Button4,
            {
              "aria-label": t("settings.removeAlias", alias.name),
              disabled: managed("aliases") || locked,
              loading: busy === `remove:${alias.name}`,
              onClick: () => remove(alias.name),
              size: "xs",
              variant: "ghost",
              children: t("settings.remove")
            }
          ),
          description: /* @__PURE__ */ jsx5(VoiceTitle, { fetch: index < TITLE_FETCHES, id: alias.voice, known: favouriteTitle(alias.voice), pin }),
          title: /* @__PURE__ */ jsx5("bdi", { children: alias.name })
        },
        alias.name
      )),
      /* @__PURE__ */ jsx5(
        ListRow,
        {
          below: /* @__PURE__ */ jsxs5(Fragment3, { children: [
            /* @__PURE__ */ jsxs5("div", { style: { alignItems: "center", display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }, children: [
              /* @__PURE__ */ jsx5("div", { style: { flex: "0 1 140px", minWidth: 110 }, children: /* @__PURE__ */ jsx5(
                Input2,
                {
                  "aria-label": t("settings.name"),
                  disabled: managed("aliases"),
                  onChange: (e) => {
                    setName(e.target.value);
                    setBadName(false);
                  },
                  placeholder: t("settings.name"),
                  style: control,
                  value: name
                }
              ) }),
              /* @__PURE__ */ jsx5("div", { style: { flex: "1 1 260px", maxWidth: 380, minWidth: 200 }, children: /* @__PURE__ */ jsx5(
                Input2,
                {
                  "aria-label": t("settings.voice"),
                  maxLength: LIMITS.aliasVoice,
                  disabled: managed("aliases"),
                  onChange: (e) => setVoice(e.target.value),
                  placeholder: t("settings.voicePlaceholder"),
                  style: control,
                  value: aliasVoice
                }
              ) }),
              /* @__PURE__ */ jsx5(
                Button4,
                {
                  disabled: managed("aliases") || locked || !name.trim() || !aliasVoice.trim(),
                  loading: busy === "add",
                  onClick: add,
                  size: "sm",
                  style: { height: CONTROL_HEIGHT },
                  children: t("settings.add")
                }
              )
            ] }),
            badName && /* @__PURE__ */ jsx5("div", { role: "alert", style: { color: "var(--ui-orange)", fontSize: 12, marginTop: 4 }, children: t("settings.badName") }),
            favourites.length > 0 && !managed("aliases") && /* @__PURE__ */ jsxs5("div", { style: { alignItems: "center", display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }, children: [
              /* @__PURE__ */ jsx5("span", { style: { ...muted, fontSize: 12 }, children: t("favouritesOnly") }),
              favourites.slice(0, 8).map((f) => /* @__PURE__ */ jsx5(Button4, { onClick: () => setVoice(f.id), size: "xs", variant: "ghost", children: /* @__PURE__ */ jsx5("bdi", { children: f.title }) }, f.id))
            ] })
          ] }),
          title: t("settings.addName"),
          wide: true
        }
      )
    ] }),
    /* @__PURE__ */ jsxs5(Section, { title: t("settings.linksSection"), children: [
      /* @__PURE__ */ jsxs5("div", { style: { display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }, children: [
        /* @__PURE__ */ jsx5(Button4, { onClick: () => openTab("library"), size: "xs", variant: "secondary", children: t("settings.voicesPage") }),
        !operator && /* @__PURE__ */ jsx5(Button4, { onClick: () => openSettings(pin, "key"), size: "xs", variant: "ghost", children: t("enterKey") }),
        !operator && /* @__PURE__ */ jsxs5(Button4, { onClick: () => void pluginCtx().os.openExternal(LINKS.account), size: "xs", variant: "ghost", children: [
          /* @__PURE__ */ jsx5(Codicon3, { name: "link-external" }),
          t("settings.fishAccount")
        ] })
      ] }),
      /* @__PURE__ */ jsx5("p", { style: { ...muted, fontSize: 12, lineHeight: 1.5, margin: "8px 0 0" }, children: t("settings.agentSettingsNote") })
    ] })
  ] });
}

// src/desktop/page.tsx
import { Fragment as Fragment4, jsx as jsx6, jsxs as jsxs6 } from "react/jsx-runtime";
var pad = "0 var(--fish-gutter, 24px)";
function readFor(pin, path) {
  const changed = () => new ApiError("agent_changed", pluginCtx().i18n.t("agentChangedNothingSent"));
  const epoch2 = currentAgentEpoch();
  if (ambiguousRoute() || !samePin(currentPin(), pin)) return Promise.reject(changed());
  return call(path).then((res) => {
    if (epoch2 !== currentAgentEpoch() || !samePin(currentPin(), pin)) throw changed();
    return res;
  });
}
var renews = (plan) => plan.cancel_at_period_end === false && ["active", "trialing"].includes(plan.subscription_status ?? "");
function VoicesPage() {
  const t = usePluginI18n7(PLUGIN_ID);
  const available = useValue7($available);
  const availableError = useValue7($availableError);
  const pin = useAgentPin();
  const { profile } = pin;
  useEffect3(() => {
    if ($available.get() !== null) void refreshAvailability(false);
  }, []);
  if (ambiguousRoute()) {
    return /* @__PURE__ */ jsx6(Frame, { profile, children: /* @__PURE__ */ jsx6("p", { style: { ...muted, padding: pad }, children: t("switchAgent") }) });
  }
  if (available === false) {
    return /* @__PURE__ */ jsx6(Frame, { profile, children: /* @__PURE__ */ jsxs6("div", { style: { padding: pad, maxWidth: 580 }, children: [
      /* @__PURE__ */ jsx6("p", { style: { ...muted, fontSize: 13, lineHeight: 1.5 }, children: t("checkPlugin") }),
      /* @__PURE__ */ jsxs6("div", { style: { display: "flex", flexWrap: "wrap", gap: 8 }, children: [
        /* @__PURE__ */ jsx6(Button5, { onClick: () => openSettings(pin, "plugins"), children: t("openPlugins") }),
        /* @__PURE__ */ jsx6(Button5, { onClick: () => void refreshAvailability(), variant: "secondary", children: t("checkAgain") })
      ] })
    ] }) });
  }
  if (available === null) {
    return /* @__PURE__ */ jsx6(Frame, { profile, children: availableError ? /* @__PURE__ */ jsx6("div", { style: { padding: pad }, children: /* @__PURE__ */ jsx6(ErrorState3, { description: errorText(availableError), title: t("unreachable", profile), children: /* @__PURE__ */ jsx6(Button5, { onClick: () => void refreshAvailability(), size: "xs", variant: "secondary", children: t("checkAgain") }) }) }) : /* @__PURE__ */ jsx6(Rows, {}) });
  }
  if (!available.key) {
    return /* @__PURE__ */ jsx6(Frame, { profile, children: /* @__PURE__ */ jsx6(Onboarding, { profile, operator: available.account === false, freeModel: available.free_model }) });
  }
  return /* @__PURE__ */ jsx6(Body, { pin }, agentKey(pin) + ":" + currentAgentEpoch());
}
function Frame({ children, profile, tabs }) {
  const t = usePluginI18n7(PLUGIN_ID);
  const { connectionId } = useAgentPin();
  const selectedTab = useValue7($tab);
  const [machine, setMachine] = useState4();
  useEffect3(() => {
    let active = true;
    if (connectionId) void host8.connections?.().then((rows) => {
      const match = rows.find((row) => row.id === connectionId);
      if (active && match) setMachine({ id: match.id, label: match.label });
    }, () => void 0);
    return () => {
      active = false;
    };
  }, [connectionId]);
  return /* @__PURE__ */ jsxs6("div", { "data-fish-voices": "", style: { containerType: "inline-size", display: "flex", flexDirection: "column", height: "100%", minHeight: 0, minWidth: 0, maxWidth: 960, width: "100%", marginInline: "auto", overflowWrap: "anywhere" }, children: [
    /* @__PURE__ */ jsx6("style", { children: `
        [data-fish-voices] > * { --fish-gutter: clamp(12px, 4cqi, 24px) }
        [data-fish-voices] .fish-row { grid-template-columns: 36px minmax(0, 1fr) auto }
        [data-fish-voices] .fish-tabs { display: flex; flex-wrap: wrap; align-items: center; gap: 8px }
        [data-fish-voices] .fish-preview:not(:focus-within) > span { visibility: hidden }
        [data-fish-voices] .fish-actions button { min-height: 26px }
        [data-fish-voices] .fish-actions button[data-selected] { opacity: 1 !important; color: var(--ui-text-primary); white-space: normal; height: auto }
        @container (max-width: 36rem) {
          [data-fish-voices] .fish-row { grid-template-columns: 36px minmax(0, 1fr) }
          [data-fish-voices] .fish-actions { grid-column: 1 / -1; justify-content: flex-end }
        }
        @container (max-width: 30rem) {
          [data-fish-voices] .fish-tabs > div { width: 100%; display: flex; flex-wrap: wrap }
          [data-fish-voices] .fish-tabs > div button { flex: 1 0 auto; min-height: 28px; line-height: 1.3; max-width: 100%; white-space: normal }
        }
      ` }),
    /* @__PURE__ */ jsxs6("header", { style: { display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 12, padding: "16px var(--fish-gutter) 12px" }, children: [
      /* @__PURE__ */ jsxs6("div", { style: { alignItems: "center", display: "flex", flexWrap: "wrap", gap: 8 }, children: [
        /* @__PURE__ */ jsx6(Codicon4, { name: "unmute", size: 18 }),
        /* @__PURE__ */ jsx6("h1", { style: { fontSize: 18, fontWeight: 600, margin: 0 }, children: t("title") }),
        /* @__PURE__ */ jsx6(Badge, { variant: "muted", children: t("poweredBy") }),
        tabs && /* @__PURE__ */ jsxs6(
          Button5,
          {
            "aria-pressed": selectedTab === "setup",
            variant: selectedTab === "setup" ? "secondary" : "ghost",
            style: { marginInlineStart: "auto" },
            size: "xs",
            onClick: () => $tab.set("setup"),
            children: [
              /* @__PURE__ */ jsx6(Codicon4, { name: "settings-gear" }),
              t("voiceSettings")
            ]
          }
        )
      ] }),
      /* @__PURE__ */ jsxs6("div", { className: "fish-tabs", children: [
        tabs,
        /* @__PURE__ */ jsxs6("span", { style: { ...muted, fontSize: 12, marginInlineStart: "auto", minWidth: 0, maxWidth: "100%" }, children: [
          /* @__PURE__ */ jsx6("bdi", { children: profile || "default" }),
          connectionId && /* @__PURE__ */ jsxs6(Fragment4, { children: [
            " \xB7 ",
            /* @__PURE__ */ jsx6("bdi", { children: machine?.id === connectionId ? machine.label : connectionId })
          ] })
        ] })
      ] })
    ] }),
    /* @__PURE__ */ jsx6("div", { style: { flex: 1, minHeight: 0, overflowY: "auto", paddingBottom: 24 }, children })
  ] });
}
function Onboarding({ profile, operator, freeModel }) {
  const t = usePluginI18n7(PLUGIN_ID);
  const pin = useAgentPin();
  const open = (url) => void pluginCtx().os.openExternal(url);
  return /* @__PURE__ */ jsx6("div", { style: { padding: pad }, children: /* @__PURE__ */ jsxs6("div", { style: { ...card, maxWidth: 560 }, children: [
    /* @__PURE__ */ jsx6("h2", { style: { fontSize: 15, fontWeight: 600, margin: "0 0 6px" }, children: operator ? t("operatorOnboardTitle") : t("onboardTitle") }),
    /* @__PURE__ */ jsx6("p", { style: { ...muted, fontSize: 13, lineHeight: 1.5, margin: "0 0 12px" }, children: operator ? t("operatorOnboardBody") : /* @__PURE__ */ jsxs6(Fragment4, { children: [
      t("onboardBody", profile),
      freeModel !== "ended" && /* @__PURE__ */ jsxs6(Fragment4, { children: [
        " ",
        t("onboardFreeModel")
      ] })
    ] }) }),
    !operator && /* @__PURE__ */ jsxs6("ol", { style: { fontSize: 13, lineHeight: 1.8, listStyle: "decimal", margin: "0 0 14px", paddingInlineStart: 20 }, children: [
      /* @__PURE__ */ jsx6("li", { children: t("onboardStep1") }),
      /* @__PURE__ */ jsx6("li", { children: t(hasAgentSettings() ? "onboardAgentKey" : "onboardStep2") })
    ] }),
    !operator && /* @__PURE__ */ jsx6(ActivationOptions, {}),
    /* @__PURE__ */ jsxs6("div", { style: { display: "flex", flexWrap: "wrap", gap: 8 }, children: [
      !operator && /* @__PURE__ */ jsxs6(Fragment4, { children: [
        /* @__PURE__ */ jsx6(Button5, { onClick: () => openSettings(pin, "key"), children: t("enterKey") }),
        /* @__PURE__ */ jsx6(Button5, { onClick: () => open(LINKS.keys), variant: "secondary", children: t("getKey") })
      ] }),
      /* @__PURE__ */ jsx6(Button5, { onClick: () => void refreshAvailability(), variant: "ghost", children: t("checkAgain") })
    ] })
  ] }) });
}
function Body({ pin }) {
  const t = usePluginI18n7(PLUGIN_ID);
  const selected = useValue7($tab);
  const available = useValue7($available);
  const operator = available && available.account === false;
  const hidden = operator && (selected === "account" || selected === "mine");
  const tab = hidden ? "library" : selected;
  useEffect3(() => {
    if (hidden) $tab.set("library");
  }, [hidden]);
  const tabs = /* @__PURE__ */ jsx6(
    SegmentedControl,
    {
      sizing: "content",
      onChange: (id) => $tab.set(id),
      options: ["library", "mine", "create", "account"].filter((id) => !operator || id !== "account" && id !== "mine").map((id) => ({ id, label: t(`tabs.${id}`) })),
      value: tab
    }
  );
  useEffect3(() => () => releasePlayback(), [tab]);
  return /* @__PURE__ */ jsxs6(Frame, { profile: pin.profile, tabs, children: [
    available && available.setup && (tab === "library" || tab === "mine" || tab === "setup") && /* @__PURE__ */ jsx6(ProviderSummary, { pin, setup: available.setup, expanded: tab === "setup" }, tab),
    tab === "setup" && /* @__PURE__ */ jsx6("div", { style: { padding: pad }, children: /* @__PURE__ */ jsx6(SettingsPage, { embedded: true }) }),
    tab === "library" && /* @__PURE__ */ jsx6(Library, { pin }),
    tab === "mine" && /* @__PURE__ */ jsx6(MyVoices, { pin }),
    /* @__PURE__ */ jsx6(CreateTab, { active: tab === "create", pin }),
    tab === "account" && /* @__PURE__ */ jsx6(AccountTab, { pin })
  ] });
}
function useDebounced(value, ms) {
  const [settled, setSettled] = useState4(value);
  useEffect3(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}
function useFavourites(pin) {
  useValue7($favouritesRevision);
  const list = readFavourites(pin);
  const toggle = (voice) => {
    const current = readFavourites(pin);
    writeFavourites(
      pin,
      current.some((f) => f.id === voice.id) ? current.filter((f) => f.id !== voice.id) : [...current, { author: voice.author, id: voice.id, languages: voice.languages, title: voice.title }]
    );
  };
  return { has: (id) => list.some((f) => f.id === id), list, toggle };
}
function Library({ pin }) {
  const t = usePluginI18n7(PLUGIN_ID);
  const billedNote = useAccountText("billedNote", "operatorBilledNote");
  const [text, setText] = useState4("");
  const [language, setLanguage] = useState4("any");
  const [page, setPage] = useState4(1);
  const [favouritesOnly, setFavouritesOnly] = useState4(false);
  const q = useDebounced(text.trim(), 350);
  const favourites = useFavourites(pin);
  useEffect3(() => setPage(1), [q, language]);
  const voices = useQuery2({
    enabled: !favouritesOnly,
    queryFn: () => readFor(pin, query("/voices", { language: language === "any" ? void 0 : language, page, q })),
    queryKey: ["fish-audio", agentKey(pin), "voices", q, language, page],
    retry: false,
    staleTime: 6e4
  });
  const list = favouritesOnly ? favourites.list : voices.data?.items;
  const more = !favouritesOnly && hasMore(voices.data?.items.length, page, voices.data?.total);
  return /* @__PURE__ */ jsxs6("div", { style: { display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12, padding: pad }, children: [
    /* @__PURE__ */ jsxs6("div", { style: { alignItems: "center", display: "flex", flexWrap: "wrap", gap: 10 }, children: [
      /* @__PURE__ */ jsx6("div", { style: { flex: "1 1 190px", minWidth: 0 }, children: /* @__PURE__ */ jsx6(SearchField, { "aria-label": t("search"), variant: "box", escapeClears: true, onChange: (v) => setText(clamp(v, LIMITS.search)), placeholder: t("search"), value: text }) }),
      /* @__PURE__ */ jsx6("div", { style: { width: 160, maxWidth: "100%" }, children: /* @__PURE__ */ jsxs6(Select2, { onValueChange: setLanguage, value: language, children: [
        /* @__PURE__ */ jsx6(SelectTrigger2, { "aria-label": t("language"), children: /* @__PURE__ */ jsx6(SelectValue2, {}) }),
        /* @__PURE__ */ jsxs6(SelectContent2, { children: [
          /* @__PURE__ */ jsx6(SelectItem2, { value: "any", children: t("anyLanguage") }),
          LANGUAGES.map((code) => /* @__PURE__ */ jsx6(SelectItem2, { value: code, children: t(`languages.${code}`) }, code))
        ] })
      ] }) }),
      /* @__PURE__ */ jsxs6(Button5, { "aria-pressed": favouritesOnly, onClick: () => setFavouritesOnly(!favouritesOnly), size: "xs", variant: favouritesOnly ? "secondary" : "ghost", children: [
        /* @__PURE__ */ jsx6(Codicon4, { name: favouritesOnly ? "star-full" : "star-empty" }),
        t("favouritesOnly")
      ] })
    ] }),
    /* @__PURE__ */ jsx6(PreviewTextField, { pin }),
    /* @__PURE__ */ jsx6(BilledNote, { text: billedNote }),
    !favouritesOnly && voices.error ? /* @__PURE__ */ jsx6(LoadError, { error: voices.error, onRetry: () => void voices.refetch() }) : !list ? /* @__PURE__ */ jsx6(Rows, {}) : list.length === 0 ? favouritesOnly ? /* @__PURE__ */ jsx6(EmptyState, { description: t("noFavouritesHint"), title: t("noFavourites") }) : /* @__PURE__ */ jsx6(EmptyState, { title: t("noVoices") }) : /* @__PURE__ */ jsx6(VoiceList, { favourites, pin, voices: list }),
    !favouritesOnly && /* @__PURE__ */ jsx6(Pager, { more, page, setPage })
  ] });
}
function PreviewTextField({ pin }) {
  const t = usePluginI18n7(PLUGIN_ID);
  const text = useValue7($previewText)[agentKey(pin)] ?? "";
  return /* @__PURE__ */ jsxs6("div", { className: "fish-preview", style: { display: "grid", gap: 4 }, children: [
    /* @__PURE__ */ jsx6(
      Input3,
      {
        "aria-label": t("previewText"),
        onChange: (e) => $previewText.set({ ...$previewText.get(), [agentKey(pin)]: clamp(e.target.value, LIMITS.previewText) }),
        placeholder: t("previewTextPlaceholder"),
        value: text
      }
    ),
    /* @__PURE__ */ jsx6("span", { style: { ...muted, fontSize: 12 }, children: t("previewTextHint", LIMITS.previewText) })
  ] });
}
var PAGE_SIZE = 20;
var LAST_PAGE = 50;
var hasMore = (items, page, total) => {
  if (typeof total === "number" && Number.isFinite(total) || typeof total === "string" && /^\d+$/.test(total)) {
    return page * PAGE_SIZE < Number(total) && page < LAST_PAGE;
  }
  return (items ?? 0) >= PAGE_SIZE && page < LAST_PAGE;
};
function Pager({ page, more, setPage }) {
  const t = usePluginI18n7(PLUGIN_ID);
  if (page <= 1 && !more) return null;
  return /* @__PURE__ */ jsxs6("div", { style: { alignItems: "center", display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "flex-end" }, children: [
    /* @__PURE__ */ jsx6(Button5, { disabled: page <= 1, onClick: () => setPage(page - 1), size: "xs", variant: "ghost", children: t("prev") }),
    /* @__PURE__ */ jsx6("span", { style: { ...muted, fontSize: 12 }, children: t("pageOf", page) }),
    /* @__PURE__ */ jsx6(Button5, { disabled: !more, onClick: () => setPage(page + 1), size: "xs", variant: "ghost", children: t("next") })
  ] });
}
var inFlightPreviews = /* @__PURE__ */ new Map();
var $previewText = atom5({});
var previewTextFor = (pin) => ($previewText.get()[agentKey(pin)] ?? "").trim();
var previewBase = (pin, voiceId) => `preview:${agentKey(pin)}:${voiceId}`;
var previewKey = (base, text) => {
  const available = $available.get();
  const setup = available && available.setup;
  return setup ? `${base}#${JSON.stringify([setup.model, setup.speed, text])}` : text ? `${base}:${text}` : base;
};
var previewCached = (pin, voiceId) => !!cachedPreview(previewKey(previewBase(pin, voiceId), previewTextFor(pin)));
var playingFor = (playing, base) => playing === base || !!playing?.startsWith(`${base}:`) || !!playing?.startsWith(`${base}#`);
var $usePending = atom5({});
async function previewVoice(pin, voiceId) {
  if (ambiguousRoute() || !samePin(currentPin(), pin)) return host8.notify({ kind: "error", message: pluginCtx().i18n.t("agentChangedNothingSent") });
  const text = previewTextFor(pin);
  const base = previewBase(pin, voiceId);
  const key = previewKey(base, text);
  if (playingFor($playing.get(), base)) return stop();
  const cached = cachedPreview(key);
  const owner = currentAgentEpoch();
  const request = `${owner}:${base}`;
  const pending = inFlightPreviews.get(request);
  if (!cached && pending && pending.key !== key) return;
  stop();
  if (cached) return play(key, cached.audio, cached.mime);
  if (pending) {
    pending.epoch = playbackEpoch();
    return;
  }
  const choice = { key, epoch: playbackEpoch() };
  inFlightPreviews.set(request, choice);
  try {
    const res = await post("/preview", text ? { voice: voiceId, text } : { voice: voiceId });
    if (currentAgentEpoch() !== owner || ambiguousRoute() || !samePin(currentPin(), pin)) return;
    rememberPreview(key, res);
    if (playbackEpoch() === choice.epoch) play(key, res.audio, res.mime);
    void refreshAvailability();
  } catch (error) {
    if (currentAgentEpoch() === owner && playbackEpoch() === choice.epoch) throw error;
  } finally {
    inFlightPreviews.delete(request);
  }
}
function VoiceList({ voices, pin, favourites, onDelete, onEdit }) {
  const t = usePluginI18n7(PLUGIN_ID);
  const billedNote = useAccountText("billedNote", "operatorBilledNote");
  const playing = useValue7($playing);
  useValue7($previewRevision);
  useValue7($previewText);
  const [busy, setBusy] = useState4(null);
  const available = useValue7($available);
  const setup = available ? available.setup : void 0;
  const saved = available && (setup ? setup.voice : available.lastSave?.voice);
  const active = available && (setup ? setup.fish_tts : available.lastSave?.active);
  const pendingUse = useValue7($usePending)[agentKey(pin)];
  const run = async (id, action) => {
    if (!samePin(currentPin(), pin)) return host8.notify({ kind: "error", message: pluginCtx().i18n.t("agentChangedNothingSent") });
    setBusy(id);
    try {
      await action();
    } catch (error) {
      if (samePin(currentPin(), pin)) host8.notify({ kind: "error", message: errorText(error) });
    } finally {
      if (samePin(currentPin(), pin)) setBusy((previous) => previous === id ? null : previous);
    }
  };
  const use = async (voice) => {
    const agent = agentKey(pin);
    if ($usePending.get()[agent] || setup?.voice_managed || ambiguousRoute()) return;
    const epoch2 = currentAgentEpoch();
    $usePending.set({ ...$usePending.get(), [agent]: voice.id });
    try {
      await run(`use:${voice.id}`, async () => {
        const res = await post("/use", { voice: voice.id });
        const current = $available.get();
        if (!current || !samePin(currentPin(), pin) || epoch2 !== currentAgentEpoch()) return;
        const speaks = res.setup ? res.setup.fish_tts && res.setup.voice === voice.id : res.provider === null || res.provider === void 0 && res.message === "Saved.";
        $available.set(res.setup ? { ...current, setup: res.setup } : { ...current, setup: void 0, lastSave: { voice: voice.id, active: speaks } });
        void refreshAvailability(false);
        const i18n = pluginCtx().i18n;
        const note = res.provider ? ` ${i18n.t(
          res.operator_pinned || res.setup?.tts_managed ? "useProviderByOperator" : res.setup ? "switchSpeech" : "useOtherProvider",
          res.setup ? providerName(res.provider) : res.provider
        )}` : res.provider === void 0 && res.message && res.message !== "Saved." ? ` ${res.message.replace(/^Saved\.\s*/, "")}` : "";
        host8.notify({ kind: "success", message: (speaks ? i18n.t("usedVoice", voice.title, pin.profile) : i18n.t("savedVoice", voice.title)) + note });
      });
    } finally {
      const { [agent]: mine, ...rest } = $usePending.get();
      if (mine === voice.id) $usePending.set(rest);
    }
  };
  return /* @__PURE__ */ jsx6("div", { style: { border: "1px solid var(--ui-stroke-tertiary)", borderRadius: 6 }, children: voices.map((voice, i) => {
    const isPlaying = playingFor(playing, previewBase(pin, voice.id));
    const replay = previewCached(pin, voice.id);
    const selected = saved === voice.id;
    const parts = [voice.author, (voice.languages ?? []).join(", "), voice.task_count ? t("uses", voice.task_count) : "", voice.description].filter(Boolean).map((part, j, all) => /* @__PURE__ */ jsxs6("span", { children: [
      j ? j === all.length - 1 && voice.description ? " \u2014 " : " \xB7 " : "",
      /* @__PURE__ */ jsx6("bdi", { children: part })
    ] }, j));
    return /* @__PURE__ */ jsxs6(
      "div",
      {
        className: "fish-row",
        "data-fish-voice": voice.id,
        style: {
          alignItems: "center",
          borderTop: i ? "1px solid var(--ui-stroke-tertiary)" : 0,
          display: "grid",
          gap: 12,
          padding: "10px 12px"
        },
        children: [
          /* @__PURE__ */ jsx6(Avatar, { title: voice.title }),
          /* @__PURE__ */ jsxs6("div", { style: { minWidth: 0 }, children: [
            /* @__PURE__ */ jsx6("div", { style: { fontSize: 13, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: /* @__PURE__ */ jsx6("bdi", { children: voice.title }) }),
            /* @__PURE__ */ jsx6("div", { style: { ...muted, fontSize: 12, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }, children: parts })
          ] }),
          /* @__PURE__ */ jsxs6("div", { className: "fish-actions", style: { alignItems: "center", display: "flex", flexWrap: "wrap", gap: 6 }, children: [
            /* @__PURE__ */ jsxs6(
              Button5,
              {
                "aria-label": t(isPlaying ? "stopVoice" : replay ? "replayVoice" : "previewVoice", voice.title),
                loading: busy === `play:${voice.id}`,
                onClick: () => void run(`play:${voice.id}`, () => previewVoice(pin, voice.id)),
                size: "xs",
                title: isPlaying ? t("stop") : replay ? t("replayVoice", voice.title) : billedNote,
                variant: "secondary",
                children: [
                  /* @__PURE__ */ jsx6(Codicon4, { name: isPlaying ? "debug-stop" : "play" }),
                  t(isPlaying ? "stop" : replay ? "replay" : "preview")
                ]
              }
            ),
            /* @__PURE__ */ jsxs6(
              Button5,
              {
                disabled: selected || setup?.voice_managed || pendingUse !== void 0 && pendingUse !== voice.id,
                "data-selected": selected ? "true" : void 0,
                title: setup?.voice_managed ? t("settings.managed") : void 0,
                loading: pendingUse === voice.id,
                onClick: () => void use(voice),
                size: "xs",
                variant: selected ? "ghost" : "default",
                children: [
                  selected && active && /* @__PURE__ */ jsx6(Codicon4, { name: "check" }),
                  t(selected ? active ? "inUse" : "savedForFish" : "use")
                ]
              }
            ),
            favourites && /* @__PURE__ */ jsx6(
              Button5,
              {
                "aria-label": t(favourites.has(voice.id) ? "unfavouriteVoice" : "favouriteVoice", voice.title),
                onClick: () => favourites.toggle(voice),
                size: "icon-xs",
                style: { color: favourites.has(voice.id) ? "var(--ui-orange)" : void 0 },
                variant: "ghost",
                children: /* @__PURE__ */ jsx6(Codicon4, { name: favourites.has(voice.id) ? "star-full" : "star-empty" })
              }
            ),
            onEdit && /* @__PURE__ */ jsx6(Button5, { "aria-label": t("editVoice", voice.title), onClick: () => onEdit(voice), size: "icon-xs", variant: "ghost", children: /* @__PURE__ */ jsx6(Codicon4, { name: "edit" }) }),
            onDelete && /* @__PURE__ */ jsx6(Button5, { "aria-label": t("deleteVoice", voice.title), onClick: () => onDelete(voice), size: "icon-xs", variant: "ghost", children: /* @__PURE__ */ jsx6(Codicon4, { name: "trash" }) })
          ] })
        ]
      },
      voice.id
    );
  }) });
}
function Avatar({ title }) {
  const hue = [...title].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 360;
  return /* @__PURE__ */ jsx6(
    "div",
    {
      "aria-hidden": true,
      style: {
        alignItems: "center",
        background: `hsl(${hue} 55% 45% / 0.18)`,
        borderRadius: "50%",
        color: `hsl(${hue} 60% 55%)`,
        display: "flex",
        fontSize: 14,
        fontWeight: 600,
        height: 36,
        justifyContent: "center",
        width: 36
      },
      children: (title.trim()[0] ?? "?").toUpperCase()
    }
  );
}
function MyVoices({ pin }) {
  const t = usePluginI18n7(PLUGIN_ID);
  const billedNote = useAccountText("billedNote", "operatorBilledNote");
  const client = useQueryClient2();
  const [page, setPage] = useState4(1);
  const queryKey = ["fish-audio", agentKey(pin), "mine"];
  const voices = useQuery2({
    queryFn: () => readFor(pin, query("/voices", { page, self: "true" })),
    queryKey: [...queryKey, page],
    retry: false,
    staleTime: 3e4
  });
  const [target, setTarget] = useState4(null);
  const [editing, setEditing] = useState4(null);
  return /* @__PURE__ */ jsxs6("div", { style: { display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12, padding: pad }, children: [
    /* @__PURE__ */ jsx6(PreviewTextField, { pin }),
    /* @__PURE__ */ jsx6(BilledNote, { text: billedNote }),
    voices.error ? /* @__PURE__ */ jsx6(LoadError, { error: voices.error, onRetry: () => void voices.refetch() }) : !voices.data ? /* @__PURE__ */ jsx6(Rows, { n: 3 }) : voices.data.items.length === 0 ? /* @__PURE__ */ jsx6(EmptyState, { description: t("mineEmptyHint"), title: t("mineEmpty") }) : /* @__PURE__ */ jsx6(VoiceList, { onDelete: setTarget, onEdit: setEditing, pin, voices: voices.data.items }),
    /* @__PURE__ */ jsx6(Pager, { more: hasMore(voices.data?.items.length, page, voices.data?.total), page, setPage }),
    /* @__PURE__ */ jsx6(DeleteDialog, { pin, onClose: () => setTarget(null), onDeleted: () => void client.invalidateQueries({ queryKey }), voice: target }),
    editing && /* @__PURE__ */ jsx6(EditDialog, { pin, voice: editing, onClose: () => setEditing(null), onUpdated: () => void client.invalidateQueries({ queryKey: ["fish-audio", agentKey(pin)] }) }, editing.id)
  ] });
}
function EditDialog({ pin, voice, onClose, onUpdated }) {
  const t = usePluginI18n7(PLUGIN_ID);
  const [original, setOriginal] = useState4(voice);
  const [title, setTitle] = useState4(voice.title ?? "");
  const [description, setDescription] = useState4("");
  const [loading, setLoading] = useState4(true);
  const [loaded, setLoaded] = useState4(false);
  const [busy, setBusy] = useState4(false);
  const [error, setError] = useState4(null);
  const [loadError, setLoadError] = useState4(null);
  useEffect3(() => {
    let active = true;
    void readFor(pin, `/voices/${encodeURIComponent(voice.id)}`).then((res) => {
      if (!active) return;
      setOriginal(res.voice);
      setTitle(res.voice.title ?? "");
      setDescription(res.voice.description ?? "");
      setLoaded(true);
    }).catch((error2) => {
      if (active) setLoadError(error2);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [pin.connectionId, pin.profile, voice.id]);
  const fields = {
    ...title.trim() !== (original.title ?? "").trim() ? { title: title.trim() } : {},
    ...loaded && description !== (original.description ?? "") ? { description } : {}
  };
  const tooLong = "description" in fields && [...description].length > LIMITS.description;
  const disabled = loading || busy || !title.trim() || tooLong || !Object.keys(fields).length;
  const save = async () => {
    if (!samePin(currentPin(), pin)) return host8.notify({ kind: "error", message: pluginCtx().i18n.t("agentChangedNothingSent") });
    if (disabled) return;
    setBusy(true);
    try {
      const result = await patchVoice(pin, voice.id, fields);
      const updatedTitle = result.title ?? original.title;
      const favourites = readFavourites(pin);
      if (favourites.some((f) => f.id === voice.id)) writeFavourites(pin, favourites.map((f) => f.id === voice.id ? { ...f, title: updatedTitle } : f));
      onUpdated();
      if (!samePin(currentPin(), pin)) return;
      host8.notify({ kind: "success", message: pluginCtx().i18n.t("voiceUpdated", updatedTitle) });
      onClose();
    } catch (error2) {
      if (samePin(currentPin(), pin)) setError(error2);
    } finally {
      if (samePin(currentPin(), pin)) setBusy(false);
    }
  };
  return /* @__PURE__ */ jsx6(Dialog, { open: true, onOpenChange: (open) => !open && !busy && onClose(), children: /* @__PURE__ */ jsxs6(DialogContent, { children: [
    /* @__PURE__ */ jsx6(DialogHeader, { children: /* @__PURE__ */ jsx6(DialogTitle, { children: /* @__PURE__ */ jsx6("bdi", { children: t("editTitle", voice.title) }) }) }),
    loading && /* @__PURE__ */ jsx6(Rows, { n: 1 }),
    loadError !== null && /* @__PURE__ */ jsx6("p", { role: "alert", children: errorText(loadError) }),
    error !== null && /* @__PURE__ */ jsx6("p", { role: "alert", children: errorText(error) }),
    /* @__PURE__ */ jsxs6("label", { style: { display: "grid", fontSize: 12, gap: 6 }, children: [
      t("voiceTitle"),
      /* @__PURE__ */ jsx6(Input3, { required: true, disabled: loading || busy, value: title, onChange: (e) => {
        setError(null);
        setTitle(clamp(e.target.value, LIMITS.title));
      } })
    ] }),
    /* @__PURE__ */ jsxs6("label", { style: { display: "grid", fontSize: 12, gap: 6 }, children: [
      t("descriptionOptional"),
      /* @__PURE__ */ jsx6(Textarea2, { disabled: !loaded || busy, value: description, onChange: (e) => {
        setError(null);
        setDescription(e.target.value);
      } })
    ] }),
    tooLong && /* @__PURE__ */ jsx6("p", { role: "alert", style: { color: "var(--ui-orange)", fontSize: 12, margin: 0 }, children: t("descriptionTooLong", LIMITS.description) }),
    /* @__PURE__ */ jsxs6(DialogFooter, { children: [
      /* @__PURE__ */ jsx6(Button5, { disabled: busy, onClick: onClose, variant: "ghost", children: t("cancel") }),
      /* @__PURE__ */ jsx6(Button5, { disabled, loading: busy, onClick: () => void save(), children: t("save") })
    ] })
  ] }) });
}
function DeleteDialog({ pin, voice, onClose, onDeleted }) {
  const t = usePluginI18n7(PLUGIN_ID);
  const [typed, setTyped] = useState4("");
  const [busy, setBusy] = useState4(false);
  useEffect3(() => setTyped(""), [voice]);
  const confirm = async () => {
    if (!voice) return;
    if (!samePin(currentPin(), pin)) return host8.notify({ kind: "error", message: pluginCtx().i18n.t("agentChangedNothingSent") });
    setBusy(true);
    try {
      await call(`/voices/${encodeURIComponent(voice.id)}`, { method: "DELETE", timeoutMs: 6e4 });
      forgetFavourite(pin, voice.id);
      if (!samePin(currentPin(), pin)) return;
      host8.notify({ kind: "success", message: pluginCtx().i18n.t("deleted", voice.title) });
      onDeleted();
      onClose();
    } catch (error) {
      if (samePin(currentPin(), pin)) host8.notify({ kind: "error", message: errorText(error) });
    } finally {
      if (samePin(currentPin(), pin)) setBusy(false);
    }
  };
  return /* @__PURE__ */ jsx6(Dialog, { onOpenChange: (open) => !open && onClose(), open: voice !== null, children: /* @__PURE__ */ jsxs6(DialogContent, { children: [
    /* @__PURE__ */ jsx6(DialogHeader, { children: /* @__PURE__ */ jsx6(DialogTitle, { children: voice ? t("deleteTitle", voice.title) : "" }) }),
    /* @__PURE__ */ jsx6("p", { style: { ...muted, fontSize: 13, lineHeight: 1.5, margin: 0 }, children: t("deleteBody") }),
    /* @__PURE__ */ jsxs6("label", { style: { display: "grid", fontSize: 12, gap: 6 }, children: [
      voice ? t("deleteConfirmLabel", voice.title) : "",
      /* @__PURE__ */ jsx6(Input3, { "aria-label": voice ? t("deleteConfirmLabel", voice.title) : "", onChange: (e) => setTyped(e.target.value), value: typed })
    ] }),
    /* @__PURE__ */ jsxs6(DialogFooter, { children: [
      /* @__PURE__ */ jsx6(Button5, { onClick: onClose, variant: "ghost", children: t("cancel") }),
      /* @__PURE__ */ jsx6(Button5, { disabled: !voice || typed !== voice.title, loading: busy, onClick: () => void confirm(), variant: "destructive", children: t("delete") })
    ] })
  ] }) });
}
function AccountTab({ pin }) {
  const t = usePluginI18n7(PLUGIN_ID);
  const account = useQuery2({
    queryFn: () => readFor(pin, "/account"),
    queryKey: ["fish-audio", agentKey(pin), "account"],
    retry: false,
    staleTime: 3e4
  });
  useEffect3(() => {
    if (account.data && samePin(currentPin(), pin)) $account.set(account.data);
  }, [account.data]);
  const open = (url) => void pluginCtx().os.openExternal(url);
  if (account.error) return /* @__PURE__ */ jsx6("div", { style: { padding: pad }, children: /* @__PURE__ */ jsx6(LoadError, { error: account.error, onRetry: () => void account.refetch() }) });
  const data = account.data;
  if (!data) return /* @__PURE__ */ jsx6(Rows, { n: 2 });
  const plan = data.package;
  return /* @__PURE__ */ jsxs6("div", { style: { display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(min(260px, 100%), 1fr))", maxWidth: 820, padding: pad }, children: [
    /* @__PURE__ */ jsxs6("div", { style: card, children: [
      /* @__PURE__ */ jsx6("div", { style: { ...muted, fontSize: 12 }, children: t("apiCredit") }),
      /* @__PURE__ */ jsx6("div", { style: { color: data.low ? "var(--ui-orange)" : void 0, fontSize: 28, fontVariantNumeric: "tabular-nums", fontWeight: 600, margin: "4px 0 8px" }, children: t("usd", data.credit) }),
      data.low && /* @__PURE__ */ jsx6("p", { style: { color: "var(--ui-orange)", fontSize: 12, margin: "0 0 8px" }, children: t("lowCredit") }),
      /* @__PURE__ */ jsxs6("div", { style: { ...muted, fontSize: 12, lineHeight: 1.7 }, children: [
        /* @__PURE__ */ jsx6("div", { children: t("topUpsLine", data.cumulative_top_up) }),
        data.has_free_credit && /* @__PURE__ */ jsx6("div", { children: t("freeCredit") })
      ] }),
      /* @__PURE__ */ jsxs6("div", { style: { display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }, children: [
        /* @__PURE__ */ jsx6(Button5, { onClick: () => open(data.links.top_up), children: t("topUp") }),
        /* @__PURE__ */ jsx6(Button5, { onClick: () => open(data.links.keys), variant: "ghost", children: t("apiKeys") })
      ] })
    ] }),
    /* @__PURE__ */ jsxs6("div", { style: card, children: [
      /* @__PURE__ */ jsx6("div", { style: { ...muted, fontSize: 12 }, children: t("plan") }),
      /* @__PURE__ */ jsx6("div", { style: { fontSize: 20, fontWeight: 600, margin: "4px 0 8px", textTransform: !data.package_unavailable && plan?.type ? "capitalize" : "none" }, children: data.package_unavailable ? t("planUnavailable") : plan?.type ?? t("noPlan") }),
      plan && /* @__PURE__ */ jsxs6("div", { style: { ...muted, fontSize: 12, lineHeight: 1.7 }, children: [
        typeof plan.total === "number" && /* @__PURE__ */ jsx6("div", { children: t("planBalance", Number(plan.balance ?? 0), plan.total) }),
        plan.finished_at && /* @__PURE__ */ jsx6("div", { children: t(renews(plan) ? "renews" : "periodEnds", String(plan.finished_at).slice(0, 10)) })
      ] }),
      /* @__PURE__ */ jsx6("p", { style: { ...muted, fontSize: 12, lineHeight: 1.5 }, children: t("creditsSeparate") }),
      /* @__PURE__ */ jsx6(Button5, { onClick: () => open(data.links.plans), variant: "secondary", children: t("plans") })
    ] })
  ] });
}

// src/desktop/format.ts
var compact = (tag10, n) => new Intl.NumberFormat(tag10, { notation: "compact", maximumFractionDigits: 1 }).format(n);
var usd = (tag10, value) => new Intl.NumberFormat(tag10, { style: "currency", currency: "USD" }).format(Number(value));
var number = (tag10, n) => new Intl.NumberFormat(tag10).format(n);
var plural = (tag10, n, forms) => forms[new Intl.PluralRules(tag10).select(n >= 1e3 ? 1e3 : n)] ?? forms.other;

// src/desktop/locales/en.ts
var tag = "en";
var agentName = (profile) => profile && profile !== "default" ? profile : en.thisAgent;
var en = {
  thisAgent: "this agent",
  title: "Voices",
  navLabel: "Voices",
  paletteVoices: "Fish Audio: Voices",
  paletteAccount: "Fish Audio: Account",
  poweredBy: "Fish Audio",
  paletteSetup: "Fish Audio \xB7 Setup",
  voiceSettings: "Voice settings",
  speech: "Speech",
  dictation: "Dictation",
  conversation: "Conversation",
  auto: "Automatic",
  disabled: "Off",
  chained: "Chained",
  hermesVoice: "Hermes voice settings",
  afterVerification: "After your API key is verified",
  replacesProvider: (provider) => `replaces ${provider}`,
  selectSpeech: "Use Fish for speech",
  selectDictation: "Use Fish for dictation",
  speechEnabled: "Fish Audio now speaks replies.",
  dictationEnabled: "Fish Audio now transcribes dictation.",
  replaceSpeech: (provider, profile) => `Switch speech from ${provider} to Fish Audio for ${profile}?`,
  replaceDictation: (provider, profile) => `Switch dictation from ${provider} to Fish Audio for ${profile}?`,
  providerCost: "This sends future content to Fish Audio and may incur charges.",
  confirm: "Confirm",
  providerChanged: "Settings changed. Review the current providers and try again.",
  liveVoiceHint: (name) => `${name} uses its own voice. Select Chained in Hermes voice settings to use these providers in conversation.`,
  autoVoiceHint: "Automatic uses GPT-Live, Grok or Gemini with its own voice when one is set up. Select Chained in Hermes voice settings to use these providers in conversation.",
  switchAgent: "Select the same agent and machine in the chat and the sidebar to manage voices.",
  savedForFish: "Saved for Fish",
  savedVoice: (title) => `Saved ${title} for Fish Audio.`,
  switchSpeech: (provider) => `${provider} still speaks replies.`,
  replay: "Replay",
  replayVoice: (title) => `Replay ${title} from cache`,
  playbackFailed: "Couldn\u2019t play this sample. Check your audio output and try again.",
  designExpired: "A design expired. You can create new candidates.",
  checkPlugin: "Check that Fish Audio is installed and enabled for this agent. If you just enabled it, try again before restarting the gateway.",
  forAgent: (profile) => `For ${agentName(profile)}`,
  tabs: { library: "Library", mine: "My voices", create: "Create", account: "Account" },
  // Onboarding (no key)
  operatorOnboardTitle: "Voice isn't set up for this agent yet",
  operatorOnboardBody: "Ask the operator of this agent to finish the Fish Audio setup.",
  operatorBilledNote: "Preview plays a short sample.",
  operatorCloneBilled: "Cloning creates a new voice for this agent.",
  operatorDesignBilled: "Each design creates new candidate voices.",
  onboardTitle: "Connect your Fish Audio account",
  onboardBody: (profile) => `Voices need a Fish Audio API key on ${agentName(profile)}.`,
  onboardFreeModel: "New accounts can start on the free s3-pro-free model, subject to fair-use limits.",
  onboardStep1: "Create a free API key on fish.audio",
  onboardAgentKey: "Choose Enter API key, paste the key in the Fish Audio settings for this agent and save.",
  onboardStep2: "Choose Enter API key, paste the key into the Fish Audio API key field under Agent settings, and save it. Older Desktop has no Settings \u25B8 Plugins: there, use the gear on the fish-audio row in Capabilities \u25B8 Plugins.",
  getKey: "Get an API key",
  enterKey: "Enter API key",
  openPlugins: "Open Plugins",
  checkAgain: "Check again",
  unreachable: (profile) => `Couldn't reach Fish Audio on ${agentName(profile)}`,
  // Library
  search: "Search voices",
  language: "Language",
  anyLanguage: "Any language",
  languages: {
    en: "English",
    zh: "Chinese",
    ja: "Japanese",
    ko: "Korean",
    es: "Spanish",
    fr: "French",
    de: "German",
    it: "Italian",
    pt: "Portuguese",
    ru: "Russian",
    ar: "Arabic",
    nl: "Dutch",
    pl: "Polish"
  },
  favouritesOnly: "Favourites",
  billedNote: "Preview generates a billed sample. Replay uses the cached audio for free.",
  previewText: "Preview text",
  previewTextPlaceholder: "Type a passage to hear each voice read it",
  previewTextHint: (n) => `Optional, up to ${n} characters; empty plays a short default line.`,
  preview: "Preview",
  stop: "Stop",
  use: "Use",
  inUse: "In use",
  previewVoice: (title) => `Preview ${title}`,
  stopVoice: (title) => `Stop ${title}`,
  deleteVoice: (title) => `Delete ${title}`,
  favouriteVoice: (title) => `Favourite ${title}`,
  unfavouriteVoice: (title) => `Unfavourite ${title}`,
  saveAsN: (n) => `Name ${n}`,
  emptyFile: (name) => `${name} is empty.`,
  uses: (n) => `${compact(tag, n).replace("K", "k")} ${plural(tag, n, { one: "use", other: "uses" })}`,
  noVoices: "No voices match",
  noFavourites: "No favourites yet",
  noFavouritesHint: "Star a voice in the library to keep it here.",
  prev: "Previous",
  next: "Next",
  pageOf: (page) => `Page ${page}`,
  usedVoice: (title, profile) => `${title} is now ${agentName(profile)}'s voice`,
  useOtherProvider: (provider) => `Your current TTS provider is ${provider}. Switch with \`hermes tools\` \u25B8 Text-to-Speech \u25B8 Fish Audio.`,
  useProviderByOperator: (provider) => `This agent's speech provider (${provider}) is set by its operator.`,
  loadFailed: "Couldn't load voices",
  retry: "Retry",
  // My voices
  mineEmpty: "You haven't created any voices yet",
  mineEmptyHint: "Clone your voice or design a new one in Create.",
  delete: "Delete",
  editVoice: (title) => `Edit ${title}`,
  editTitle: (title) => `Edit "${title}"`,
  voiceUpdated: (title) => `Updated ${title}`,
  descriptionTooLong: (n) => `Shorten the description to ${n} characters to save.`,
  deleteTitle: (title) => `Delete "${title}"?`,
  deleteBody: "This removes the voice from your Fish Audio account. Agents using this voice will need another voice selected.",
  deleteConfirmLabel: (title) => `Type "${title}" to confirm`,
  cancel: "Cancel",
  deleted: (title) => `Deleted ${title}`,
  // Create
  cloneTitle: "Clone a voice",
  cloneBody: "Upload 1\u20133 clear recordings of one speaker (MP3, WAV, OGG, WebM, FLAC or MP4, up to 10 MB each).",
  chooseFiles: "Choose audio files",
  voiceTitle: "Voice name",
  descriptionOptional: "Description (optional)",
  consent: "I have the speaker's permission to clone this voice.",
  clone: "Clone voice",
  cloneBilled: "Cloning is billed to your Fish Audio account.",
  uploading: (n, total, percent) => `Uploading ${n} of ${total} \xB7 ${percent}%`,
  cloning: "Creating the voice\u2026",
  cloned: (title) => `Created ${title}. Find it in My voices.`,
  operatorCloned: (title) => `Created ${title}. Find it in the Library under Favourites.`,
  tooMany: "Choose up to 3 files.",
  tooLarge: (name) => `${name} is larger than 10 MB.`,
  agentChangedNothingSent: "The selected agent changed, so nothing was sent.",
  agentChanged: "The selected agent changed, so the upload stopped. Nothing was sent to the other agent.",
  designTitle: "Design a voice",
  designBody: "Describe the voice you want. Fish Audio makes a few candidates to choose from.",
  designPlaceholder: "A warm, unhurried British narrator in her forties, slightly husky",
  design: "Design voices",
  designing: "Designing\u2026",
  designBilled: "Each design is billed to your Fish Audio account.",
  candidate: (n) => `Candidate ${n}`,
  saveAs: "Name",
  save: "Save voice",
  saved: (title) => `Saved ${title}. Find it in My voices.`,
  operatorSaved: (title) => `Saved ${title}. Find it in the Library under Favourites.`,
  savedNameAdded: (name, title) => `Saved name ${name} now points to ${title}.`,
  // Account
  apiCredit: "API credit",
  lowCredit: "Low balance \u2014 top up to keep voice replies working.",
  topUpsLine: (amount) => `Lifetime top-ups: ${en.usd(amount)}`,
  freeCredit: "Free credit available",
  plan: "Plan",
  planBalance: (balance, total) => `${number(tag, balance)} of ${number(tag, total)} credits left`,
  renews: (date) => `Renews ${date}`,
  periodEnds: (date) => `Current period ends ${date}`,
  noPlan: "No app plan",
  planUnavailable: "Plan details are unavailable right now.",
  creditsSeparate: "App plan credits and API credits are separate. Voice replies use API credit.",
  topUp: "Top up API credit",
  plans: "Plans",
  apiKeys: "API keys",
  chip: (credit) => `Fish ${credit}`,
  chipTip: "Fish Audio API credit",
  usd: (value) => `$${Number(value).toFixed(2)}`,
  errors: {
    credential: (url) => `Set a valid Fish Audio API key: ${url}`,
    credentialAccess: (url) => `Check your Fish Audio API key and access: ${url}`,
    quota: (url) => `Top up Fish Audio API credits: ${url}; app plan credits are separate from API credits.`,
    rate_limit: `Fish Audio concurrency limit reached. Top-up tiers: <$100: 5, \u2265$100: 15, \u2265$1k: 50 concurrent requests. Retry later.`,
    availability: `Fish Audio is unavailable. Try again later.`,
    invalid_request: `Fish Audio rejected the synthesis request. Check the voice and settings.`,
    not_found: `Fish Audio could not find the requested voice or model.`,
    too_large: `The Fish Audio request is too large. Use less text or smaller references.`,
    unsupported_media: `Fish Audio does not support this audio format.`,
    voice_not_found: (url) => `The voice id was not found, or is private to another account. Browse voices at ${url}.`,
    credentialOperator: `The voice service's credentials were rejected. Contact the operator of this agent.`,
    quotaOperator: `The voice service is out of credit. Contact the operator of this agent.`,
    rateLimitOperator: `The voice service is busy. Try again shortly.`,
    error: `Something went wrong`,
    badChunkSize: `The gateway sent an invalid upload chunk size.`,
    code: (code) => ` Code: ${code}.`,
    freeEnded: " On a $0 balance, use s3-pro-free.",
    paidModel: (url) => ` Switch to s3-pro and top up: ${url}`,
    requestId: (id) => ` (request id ${id})`,
    fishTrace: (id) => ` (Fish trace ${id})`
  },
  refusals: {
    no_key: `Fish Audio isn't set up for this profile yet. Add a key in Settings \u25B8 Plugins \u25B8 Fish Audio \u25B8 Agent settings (on older Desktop, the gear on the fish-audio row in Capabilities \u25B8 Plugins), or run \`hermes fish login\` on the machine running Hermes.`,
    no_keyOperator: `Ask the operator of this agent to finish the Fish Audio setup.`,
    not_owner: `You can delete only voices your Fish Audio account created.`,
    gone: `The upload is no longer available; add the file again.`,
    bad_upload_id: `The upload identifier is invalid.`,
    consent: `Confirm that you have the speaker's permission to clone this voice.`,
    managed: `This setting is set by the operator of this agent.`,
    io_error: `The plugin's upload folder is not a plain folder.`,
    chunk_too_large: `The upload chunk is too large.`,
    offset: `The offset does not match the uploaded bytes.`,
    size_mismatch: `A sample did not finish uploading; add it again.`,
    limit: `At most 50 voice names can be saved per profile.`
  },
  settings: {
    restart: "Restart this agent's gateway to finish updating Fish Audio.",
    voicesPage: "Voices page",
    voiceSection: "Voice",
    currentVoice: "Current voice",
    defaultVoice: "Fish default voice",
    change: "Change",
    reset: "Reset",
    resetDone: "Voice reset to Fish's default",
    modelSection: "Speech model",
    model: "Model",
    modelHint: "Used for this agent's voice replies.",
    defaultModel: "Fish default",
    modelSaved: "Speech model saved",
    readingSpeed: "Reading speed",
    saveSpeed: "Save speed",
    resetSpeed: "Reset reading speed",
    speedSaved: "Reading speed saved",
    namesSection: "Voice names",
    namesHint: "Use a name in any script anywhere you would type a voice id, for example /fish use \u732B.",
    noNames: "No names yet",
    addName: "Add a name",
    name: "Name",
    voice: "Voice",
    voicePlaceholder: "Voice id or saved name",
    add: "Add",
    removeAlias: (name) => `Remove ${name}`,
    remove: "Remove",
    added: (name) => `Saved ${name}`,
    updated: (name) => `Updated ${name}`,
    removed: (name) => `Removed ${name}`,
    badName: "Use 1\u201332 letters (any script), digits, marks, - or _, starting with a letter. Voice ids and the words add, remove, list, current and default are not allowed.",
    linksSection: "Links",
    fishAccount: "Fish Audio account",
    agentSettingsNote: "API key, server address, streaming and transport are under Agent settings.",
    managed: "Set by this agent's operator",
    loadFailed: "Couldn't load settings",
    agentChangedAfterSend: (profile) => `The selected agent changed before the answer arrived. The change was made for ${agentName(profile)}.`
  }
};

// src/desktop/locales/zh.ts
var tag2 = "zh-Hans";
var agentName2 = (profile) => profile && profile !== "default" ? profile : zh.thisAgent;
var zh = {
  thisAgent: "\u6B64\u667A\u80FD\u4F53",
  title: "\u58F0\u97F3",
  navLabel: "\u58F0\u97F3",
  paletteVoices: "Fish Audio\uFF1A\u58F0\u97F3",
  paletteAccount: "Fish Audio\uFF1A\u8D26\u6237",
  poweredBy: "Fish Audio",
  paletteSetup: "Fish Audio \xB7 \u8BBE\u7F6E",
  voiceSettings: "\u8BED\u97F3\u8BBE\u7F6E",
  speech: "\u8BED\u97F3\u5408\u6210",
  dictation: "\u542C\u5199",
  conversation: "\u5BF9\u8BDD",
  auto: "\u81EA\u52A8",
  disabled: "\u5DF2\u505C\u7528",
  chained: "\u4E32\u8054",
  hermesVoice: "Hermes \u8BED\u97F3\u8BBE\u7F6E",
  afterVerification: "\u9A8C\u8BC1 API \u5BC6\u94A5\u540E",
  replacesProvider: (provider) => `\u66FF\u6362 ${provider}`,
  selectSpeech: "\u7528 Fish \u6717\u8BFB",
  selectDictation: "\u7528 Fish \u542C\u5199",
  speechEnabled: "\u73B0\u5DF2\u4F7F\u7528 Fish Audio \u6717\u8BFB\u56DE\u590D\u3002",
  dictationEnabled: "\u73B0\u5DF2\u4F7F\u7528 Fish Audio \u8FDB\u884C\u542C\u5199\u3002",
  replaceSpeech: (provider, profile) => `\u5C06 ${profile} \u7684\u6717\u8BFB\u670D\u52A1\u4ECE ${provider} \u5207\u6362\u5230 Fish Audio\uFF1F`,
  replaceDictation: (provider, profile) => `\u5C06 ${profile} \u7684\u542C\u5199\u670D\u52A1\u4ECE ${provider} \u5207\u6362\u5230 Fish Audio\uFF1F`,
  providerCost: "\u4ECA\u540E\u7684\u5185\u5BB9\u4F1A\u53D1\u9001\u81F3 Fish Audio\uFF0C\u53EF\u80FD\u4EA7\u751F\u8D39\u7528\u3002",
  confirm: "\u786E\u8BA4",
  providerChanged: "\u8BBE\u7F6E\u5DF2\u66F4\u6539\uFF0C\u8BF7\u68C0\u67E5\u5F53\u524D\u670D\u52A1\u5546\u5E76\u91CD\u8BD5\u3002",
  liveVoiceHint: (name) => `${name} \u4F7F\u7528\u81EA\u5DF1\u7684\u58F0\u97F3\u3002\u8981\u5728\u5BF9\u8BDD\u4E2D\u4F7F\u7528\u8FD9\u4E9B\u670D\u52A1\uFF0C\u8BF7\u5728 Hermes \u8BED\u97F3\u8BBE\u7F6E\u4E2D\u9009\u62E9\u4E32\u8054\u6A21\u5F0F\u3002`,
  autoVoiceHint: "\u5982\u679C\u8BBE\u7F6E\u4E86 GPT-Live\u3001Grok \u6216 Gemini\uFF0C\u81EA\u52A8\u6A21\u5F0F\u4F1A\u4F7F\u7528\u5176\u4E2D\u4E00\u4E2A\uFF0C\u5E76\u4F7F\u7528\u5B83\u81EA\u5DF1\u7684\u58F0\u97F3\u3002\u8981\u5728\u5BF9\u8BDD\u4E2D\u4F7F\u7528\u8FD9\u4E9B\u670D\u52A1\uFF0C\u8BF7\u5728 Hermes \u8BED\u97F3\u8BBE\u7F6E\u4E2D\u9009\u62E9\u4E32\u8054\u6A21\u5F0F\u3002",
  switchAgent: "\u8981\u7BA1\u7406\u58F0\u97F3\uFF0C\u8BF7\u5728\u804A\u5929\u548C\u4FA7\u8FB9\u680F\u4E2D\u9009\u62E9\u540C\u4E00\u4E2A\u667A\u80FD\u4F53\u548C\u8BBE\u5907\u3002",
  savedForFish: "\u5DF2\u4E3A Fish \u4FDD\u5B58",
  savedVoice: (title) => `\u5DF2\u4E3A Fish Audio \u4FDD\u5B58 ${title}\u3002`,
  switchSpeech: (provider) => `\u56DE\u590D\u4ECD\u7531 ${provider} \u6717\u8BFB\u3002`,
  replay: "\u91CD\u64AD",
  replayVoice: (title) => `\u4ECE\u7F13\u5B58\u91CD\u64AD ${title}`,
  playbackFailed: "\u65E0\u6CD5\u64AD\u653E\u8BE5\u793A\u4F8B\u3002\u8BF7\u68C0\u67E5\u97F3\u9891\u8F93\u51FA\u540E\u91CD\u8BD5\u3002",
  designExpired: "\u4E00\u4E2A\u8BBE\u8BA1\u5DF2\u8FC7\u671F\uFF0C\u53EF\u91CD\u65B0\u751F\u6210\u5019\u9009\u58F0\u97F3\u3002",
  checkPlugin: "\u8BF7\u68C0\u67E5\u6B64\u667A\u80FD\u4F53\u662F\u5426\u5DF2\u5B89\u88C5\u5E76\u542F\u7528 Fish Audio\u3002\u5982\u679C\u521A\u542F\u7528\uFF0C\u8BF7\u5148\u91CD\u8BD5\uFF0C\u518D\u8003\u8651\u91CD\u542F\u7F51\u5173\u3002",
  forAgent: (profile) => `\u7528\u4E8E${agentName2(profile)}`,
  tabs: { library: "\u58F0\u97F3\u5E93", mine: "\u6211\u7684\u58F0\u97F3", create: "\u521B\u5EFA", account: "\u8D26\u6237" },
  operatorOnboardTitle: "\u6B64\u667A\u80FD\u4F53\u5C1A\u672A\u8BBE\u7F6E\u8BED\u97F3\u529F\u80FD",
  operatorOnboardBody: "\u8BF7\u8054\u7CFB\u6B64\u667A\u80FD\u4F53\u7684\u7BA1\u7406\u5458\uFF0C\u5B8C\u6210 Fish Audio \u8BBE\u7F6E\u3002",
  operatorBilledNote: "\u8BD5\u542C\u4F1A\u64AD\u653E\u4E00\u5C0F\u6BB5\u6837\u672C\u3002",
  operatorCloneBilled: "\u514B\u9686\u4F1A\u4E3A\u6B64\u667A\u80FD\u4F53\u521B\u5EFA\u4E00\u4E2A\u65B0\u58F0\u97F3\u3002",
  operatorDesignBilled: "\u6BCF\u6B21\u8BBE\u8BA1\u90FD\u4F1A\u521B\u5EFA\u65B0\u7684\u5019\u9009\u58F0\u97F3\u3002",
  onboardTitle: "\u8FDE\u63A5\u4F60\u7684 Fish Audio \u8D26\u6237",
  onboardBody: (profile) => `\u58F0\u97F3\u529F\u80FD\u9700\u8981\u5728${agentName2(profile)}\u4E0A\u914D\u7F6E Fish Audio API \u5BC6\u94A5\u3002`,
  onboardFreeModel: "\u65B0\u8D26\u6237\u53EF\u4EE5\u5148\u4F7F\u7528\u514D\u8D39\u7684 s3-pro-free \u6A21\u578B\uFF0C\u4F46\u987B\u9075\u5B88\u5408\u7406\u4F7F\u7528\u9650\u5236\u3002",
  onboardStep1: "\u5728 fish.audio \u521B\u5EFA\u514D\u8D39 API \u5BC6\u94A5",
  onboardAgentKey: "\u9009\u62E9\u201C\u8F93\u5165 API \u5BC6\u94A5\u201D\uFF0C\u5728\u6B64\u667A\u80FD\u4F53\u7684 Fish Audio \u8BBE\u7F6E\u4E2D\u7C98\u8D34\u5BC6\u94A5\u5E76\u4FDD\u5B58\u3002",
  onboardStep2: "\u9009\u62E9\u201C\u8F93\u5165 API \u5BC6\u94A5\u201D\uFF0C\u5728\u201C\u667A\u80FD\u4F53\u8BBE\u7F6E\u201D\u7684 Fish Audio API key \u5B57\u6BB5\u4E2D\u7C98\u8D34\u5BC6\u94A5\u5E76\u4FDD\u5B58\u3002\u65E7\u7248 Desktop \u6CA1\u6709\u8BBE\u7F6E \u25B8 \u63D2\u4EF6\uFF1A\u8BF7\u4F7F\u7528\u6280\u80FD\u4E0E\u5DE5\u5177 \u25B8 \u63D2\u4EF6\u4E2D fish-audio \u884C\u7684\u9F7F\u8F6E\u56FE\u6807\u3002",
  getKey: "\u83B7\u53D6 API \u5BC6\u94A5",
  enterKey: "\u8F93\u5165 API \u5BC6\u94A5",
  openPlugins: "\u6253\u5F00\u63D2\u4EF6",
  checkAgain: "\u518D\u6B21\u68C0\u67E5",
  unreachable: (profile) => `\u65E0\u6CD5\u8FDE\u63A5${agentName2(profile)}\u4E0A\u7684 Fish Audio`,
  search: "\u641C\u7D22\u58F0\u97F3",
  language: "\u8BED\u8A00",
  anyLanguage: "\u6240\u6709\u8BED\u8A00",
  languages: {
    en: "\u82F1\u8BED",
    zh: "\u4E2D\u6587",
    ja: "\u65E5\u8BED",
    ko: "\u97E9\u8BED",
    es: "\u897F\u73ED\u7259\u8BED",
    fr: "\u6CD5\u8BED",
    de: "\u5FB7\u8BED",
    it: "\u610F\u5927\u5229\u8BED",
    pt: "\u8461\u8404\u7259\u8BED",
    ru: "\u4FC4\u8BED",
    ar: "\u963F\u62C9\u4F2F\u8BED",
    nl: "\u8377\u5170\u8BED",
    pl: "\u6CE2\u5170\u8BED"
  },
  favouritesOnly: "\u6536\u85CF",
  billedNote: "\u751F\u6210\u8BD5\u542C\u6837\u672C\u4F1A\u6536\u8D39\u3002\u91CD\u64AD\u7F13\u5B58\u7684\u97F3\u9891\u514D\u8D39\u3002",
  previewText: "\u8BD5\u542C\u6587\u672C",
  previewTextPlaceholder: "\u8F93\u5165\u4E00\u6BB5\u6587\u5B57\uFF0C\u542C\u6BCF\u4E2A\u58F0\u97F3\u6717\u8BFB",
  previewTextHint: (n) => `\u53EF\u9009\uFF0C\u6700\u591A ${n} \u4E2A\u5B57\u7B26\uFF1B\u7559\u7A7A\u5219\u64AD\u653E\u4E00\u53E5\u7B80\u77ED\u7684\u9ED8\u8BA4\u8BED\u53E5\u3002`,
  preview: "\u8BD5\u542C",
  stop: "\u505C\u6B62",
  use: "\u4F7F\u7528",
  inUse: "\u4F7F\u7528\u4E2D",
  previewVoice: (title) => `\u8BD5\u542C\u300C${title}\u300D`,
  stopVoice: (title) => `\u505C\u6B62\u300C${title}\u300D`,
  deleteVoice: (title) => `\u5220\u9664\u300C${title}\u300D`,
  favouriteVoice: (title) => `\u6536\u85CF\u300C${title}\u300D`,
  unfavouriteVoice: (title) => `\u53D6\u6D88\u6536\u85CF\u300C${title}\u300D`,
  saveAsN: (n) => `\u5019\u9009 ${n} \u7684\u540D\u79F0`,
  emptyFile: (name) => `${name} \u662F\u7A7A\u6587\u4EF6\u3002`,
  uses: (n) => `\u4F7F\u7528 ${compact(tag2, n)} ${plural(tag2, n, { other: "\u6B21" })}`,
  noVoices: "\u6CA1\u6709\u5339\u914D\u7684\u58F0\u97F3",
  noFavourites: "\u6682\u65E0\u6536\u85CF",
  noFavouritesHint: "\u5728\u58F0\u97F3\u5E93\u4E2D\u70B9\u51FB\u58F0\u97F3\u7684\u661F\u6807\uFF0C\u5373\u53EF\u5C06\u5176\u6536\u85CF\u5230\u8FD9\u91CC\u3002",
  prev: "\u4E0A\u4E00\u9875",
  next: "\u4E0B\u4E00\u9875",
  pageOf: (page) => `\u7B2C ${page} \u9875`,
  usedVoice: (title, profile) => `${agentName2(profile)}\u7684\u58F0\u97F3\u5DF2\u8BBE\u4E3A${title}\u3002`,
  useOtherProvider: (provider) => `\u5F53\u524D\u7684\u6587\u5B57\u8F6C\u8BED\u97F3\u63D0\u4F9B\u65B9\u662F ${provider}\u3002\u53EF\u901A\u8FC7 \`hermes tools\` \u25B8 Text-to-Speech \u25B8 Fish Audio \u5207\u6362\u3002`,
  useProviderByOperator: (provider) => `\u6B64\u667A\u80FD\u4F53\u7684\u6587\u5B57\u8F6C\u8BED\u97F3\u63D0\u4F9B\u65B9\uFF08${provider}\uFF09\u7531\u5176\u7BA1\u7406\u5458\u8BBE\u7F6E\u3002`,
  loadFailed: "\u65E0\u6CD5\u52A0\u8F7D\u58F0\u97F3",
  retry: "\u91CD\u8BD5",
  mineEmpty: "\u4F60\u5C1A\u672A\u521B\u5EFA\u4EFB\u4F55\u58F0\u97F3",
  mineEmptyHint: "\u5728\u201C\u521B\u5EFA\u201D\u4E2D\u514B\u9686\u4F60\u7684\u58F0\u97F3\uFF0C\u6216\u8BBE\u8BA1\u4E00\u4E2A\u65B0\u58F0\u97F3\u3002",
  delete: "\u5220\u9664",
  editVoice: (title) => `\u7F16\u8F91${title}`,
  editTitle: (title) => `\u7F16\u8F91\u201C${title}\u201D`,
  voiceUpdated: (title) => `\u5DF2\u66F4\u65B0${title}`,
  descriptionTooLong: (n) => `\u8BF7\u5C06\u8BF4\u660E\u7F29\u77ED\u5230 ${n} \u4E2A\u5B57\u7B26\u4EE5\u5185\u518D\u4FDD\u5B58\u3002`,
  deleteTitle: (title) => `\u5220\u9664\u201C${title}\u201D\uFF1F`,
  deleteBody: "\u8FD9\u5C06\u4ECE\u4F60\u7684 Fish Audio \u8D26\u6237\u4E2D\u79FB\u9664\u6B64\u58F0\u97F3\u3002\u4F7F\u7528\u6B64\u58F0\u97F3\u7684\u667A\u80FD\u4F53\u9700\u8981\u91CD\u65B0\u9009\u62E9\u5176\u4ED6\u58F0\u97F3\u3002",
  deleteConfirmLabel: (title) => `\u8F93\u5165\u201C${title}\u201D\u4EE5\u786E\u8BA4`,
  cancel: "\u53D6\u6D88",
  deleted: (title) => `\u5DF2\u5220\u9664${title}\u3002`,
  cloneTitle: "\u514B\u9686\u58F0\u97F3",
  cloneBody: "\u4E0A\u4F20\u540C\u4E00\u4F4D\u8BF4\u8BDD\u8005\u7684 1\u20133 \u6BB5\u6E05\u6670\u5F55\u97F3\uFF08MP3\u3001WAV\u3001OGG\u3001WebM\u3001FLAC \u6216 MP4\uFF0C\u6BCF\u4E2A\u6587\u4EF6\u4E0D\u8D85\u8FC7 10 MB\uFF09\u3002",
  chooseFiles: "\u9009\u62E9\u97F3\u9891\u6587\u4EF6",
  voiceTitle: "\u58F0\u97F3\u540D\u79F0",
  descriptionOptional: "\u63CF\u8FF0\uFF08\u53EF\u9009\uFF09",
  consent: "\u6211\u5DF2\u83B7\u5F97\u8BF4\u8BDD\u8005\u7684\u8BB8\u53EF\uFF0C\u53EF\u4EE5\u514B\u9686\u6B64\u58F0\u97F3\u3002",
  clone: "\u514B\u9686\u58F0\u97F3",
  cloneBilled: "\u514B\u9686\u8D39\u7528\u8BA1\u5165\u4F60\u7684 Fish Audio \u8D26\u6237\u3002",
  uploading: (n, total, percent) => `\u6B63\u5728\u4E0A\u4F20\u7B2C ${n}/${total} \u4E2A\u6587\u4EF6 \xB7 ${percent}%`,
  cloning: "\u6B63\u5728\u521B\u5EFA\u58F0\u97F3\u2026",
  cloned: (title) => `\u5DF2\u521B\u5EFA${title}\u3002\u53EF\u5728\u201C\u6211\u7684\u58F0\u97F3\u201D\u4E2D\u627E\u5230\u3002`,
  operatorCloned: (title) => `\u5DF2\u521B\u5EFA${title}\u3002\u53EF\u5728\u58F0\u97F3\u5E93\u7684\u201C\u6536\u85CF\u201D\u4E2D\u627E\u5230\u3002`,
  tooMany: "\u6700\u591A\u9009\u62E9 3 \u4E2A\u6587\u4EF6\u3002",
  tooLarge: (name) => `${name}\u8D85\u8FC7 10 MB\u3002`,
  agentChangedNothingSent: "\u6240\u9009\u667A\u80FD\u4F53\u5DF2\u66F4\u6539\uFF0C\u56E0\u6B64\u672A\u53D1\u9001\u4EFB\u4F55\u5185\u5BB9\u3002",
  agentChanged: "\u6240\u9009\u667A\u80FD\u4F53\u5DF2\u66F4\u6539\uFF0C\u56E0\u6B64\u4E0A\u4F20\u5DF2\u505C\u6B62\u3002\u672A\u5411\u53E6\u4E00\u4E2A\u667A\u80FD\u4F53\u53D1\u9001\u4EFB\u4F55\u5185\u5BB9\u3002",
  designTitle: "\u8BBE\u8BA1\u58F0\u97F3",
  designBody: "\u63CF\u8FF0\u4F60\u60F3\u8981\u7684\u58F0\u97F3\u3002Fish Audio \u4F1A\u751F\u6210\u51E0\u4E2A\u5019\u9009\u58F0\u97F3\u4F9B\u4F60\u9009\u62E9\u3002",
  designPlaceholder: "\u4E00\u4F4D\u56DB\u5341\u591A\u5C81\u7684\u82F1\u56FD\u5973\u6027\u65C1\u767D\uFF0C\u58F0\u97F3\u6E29\u6696\u3001\u4ECE\u5BB9\uFF0C\u7565\u5E26\u6C99\u54D1",
  design: "\u8BBE\u8BA1\u58F0\u97F3",
  designing: "\u6B63\u5728\u8BBE\u8BA1\u2026",
  designBilled: "\u6BCF\u6B21\u8BBE\u8BA1\u7684\u8D39\u7528\u8BA1\u5165\u4F60\u7684 Fish Audio \u8D26\u6237\u3002",
  candidate: (n) => `\u5019\u9009\u58F0\u97F3 ${n}`,
  saveAs: "\u540D\u79F0",
  save: "\u4FDD\u5B58\u58F0\u97F3",
  saved: (title) => `\u5DF2\u4FDD\u5B58${title}\u3002\u53EF\u5728\u201C\u6211\u7684\u58F0\u97F3\u201D\u4E2D\u627E\u5230\u3002`,
  operatorSaved: (title) => `\u5DF2\u4FDD\u5B58${title}\u3002\u53EF\u5728\u58F0\u97F3\u5E93\u7684\u201C\u6536\u85CF\u201D\u4E2D\u627E\u5230\u3002`,
  savedNameAdded: (name, title) => `\u5DF2\u4FDD\u5B58\u7684\u540D\u79F0 ${name} \u73B0\u5728\u6307\u5411 ${title}\u3002`,
  apiCredit: "API \u989D\u5EA6",
  lowCredit: "\u4F59\u989D\u4E0D\u8DB3\u2014\u2014\u8BF7\u5145\u503C\u4EE5\u7EE7\u7EED\u4F7F\u7528\u8BED\u97F3\u56DE\u590D\u3002",
  topUpsLine: (amount) => `\u7D2F\u8BA1\u5145\u503C\uFF1A${usd(tag2, amount)}`,
  freeCredit: "\u53EF\u7528\u514D\u8D39\u989D\u5EA6",
  plan: "\u5957\u9910",
  planBalance: (balance, total) => `\u5269\u4F59 ${number(tag2, balance)} / ${number(tag2, total)} \u79EF\u5206`,
  renews: (date) => `\u7EED\u8BA2\u65E5\u671F\uFF1A${date}`,
  periodEnds: (date) => `\u5F53\u524D\u5468\u671F\u7ED3\u675F\u65E5\u671F\uFF1A${date}`,
  noPlan: "\u65E0\u5E94\u7528\u5957\u9910",
  planUnavailable: "\u6682\u65F6\u65E0\u6CD5\u83B7\u53D6\u5957\u9910\u8BE6\u60C5\u3002",
  creditsSeparate: "\u5E94\u7528\u5957\u9910\u79EF\u5206\u4E0E API \u989D\u5EA6\u76F8\u4E92\u72EC\u7ACB\u3002\u8BED\u97F3\u56DE\u590D\u4F7F\u7528 API \u989D\u5EA6\u3002",
  topUp: "\u5145\u503C API \u989D\u5EA6",
  plans: "\u5957\u9910",
  apiKeys: "API \u5BC6\u94A5",
  chip: (credit) => `Fish ${credit}`,
  chipTip: "Fish Audio API \u989D\u5EA6",
  usd: (value) => usd(tag2, value),
  errors: {
    credential: (url) => `\u8BF7\u8BBE\u7F6E\u6709\u6548\u7684 Fish Audio API \u5BC6\u94A5\uFF1A${url}`,
    credentialAccess: (url) => `\u8BF7\u68C0\u67E5 Fish Audio API \u5BC6\u94A5\u53CA\u5176\u8BBF\u95EE\u6743\u9650\uFF1A${url}`,
    quota: (url) => `\u8BF7\u5145\u503C Fish Audio API \u70B9\u6570\uFF1A${url}\uFF1B\u5E94\u7528\u5957\u9910\u70B9\u6570\u4E0E API \u70B9\u6570\u5206\u5F00\u8BA1\u7B97\u3002`,
    rate_limit: `\u5DF2\u8FBE\u5230 Fish Audio \u5E76\u53D1\u8BF7\u6C42\u4E0A\u9650\u3002\u6309\u7D2F\u8BA1\u5145\u503C\u989D\uFF1A\u4F4E\u4E8E $100 \u4E3A 5 \u4E2A\uFF0C\u8FBE\u5230 $100 \u4E3A 15 \u4E2A\uFF0C\u8FBE\u5230 $1k \u4E3A 50 \u4E2A\u5E76\u53D1\u8BF7\u6C42\u3002\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002`,
    availability: `Fish Audio \u6682\u65F6\u4E0D\u53EF\u7528\u3002\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002`,
    invalid_request: `Fish Audio \u62D2\u7EDD\u4E86\u8BED\u97F3\u5408\u6210\u8BF7\u6C42\u3002\u8BF7\u68C0\u67E5\u58F0\u97F3\u548C\u8BBE\u7F6E\u3002`,
    not_found: `Fish Audio \u627E\u4E0D\u5230\u6240\u8BF7\u6C42\u7684\u58F0\u97F3\u6216\u6A21\u578B\u3002`,
    too_large: `Fish Audio \u8BF7\u6C42\u8FC7\u5927\u3002\u8BF7\u51CF\u5C11\u6587\u672C\u6216\u7F29\u5C0F\u53C2\u8003\u97F3\u9891\u3002`,
    unsupported_media: `Fish Audio \u4E0D\u652F\u6301\u6B64\u97F3\u9891\u683C\u5F0F\u3002`,
    voice_not_found: (url) => `\u58F0\u97F3 ID \u4E0D\u5B58\u5728\uFF0C\u6216\u5C5E\u4E8E\u5176\u4ED6\u8D26\u6237\u7684\u79C1\u6709\u58F0\u97F3\u3002\u6D4F\u89C8\u58F0\u97F3\uFF1A${url}\u3002`,
    credentialOperator: `\u8BED\u97F3\u670D\u52A1\u7684\u51ED\u636E\u88AB\u62D2\u7EDD\u3002\u8BF7\u8054\u7CFB\u6B64\u667A\u80FD\u4F53\u7684\u8FD0\u8425\u8005\u3002`,
    quotaOperator: `\u8BED\u97F3\u670D\u52A1\u70B9\u6570\u4E0D\u8DB3\u3002\u8BF7\u8054\u7CFB\u6B64\u667A\u80FD\u4F53\u7684\u8FD0\u8425\u8005\u3002`,
    rateLimitOperator: `\u8BED\u97F3\u670D\u52A1\u7E41\u5FD9\u3002\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002`,
    error: `\u51FA\u73B0\u4E86\u95EE\u9898`,
    badChunkSize: `\u7F51\u5173\u8FD4\u56DE\u4E86\u65E0\u6548\u7684\u4E0A\u4F20\u5206\u5757\u5927\u5C0F\u3002`,
    code: (code) => `\u9519\u8BEF\u4EE3\u7801\uFF1A${code}\u3002`,
    freeEnded: "\u4F59\u989D\u4E3A 0 \u7F8E\u5143\u65F6\uFF0C\u8BF7\u4F7F\u7528 s3-pro-free\u3002",
    paidModel: (url) => `\u8BF7\u5207\u6362\u5230 s3-pro \u5E76\u5145\u503C\uFF1A${url}`,
    requestId: (id) => `\uFF08\u8BF7\u6C42 ID\uFF1A${id}\uFF09`,
    fishTrace: (id) => `\uFF08Fish \u8DDF\u8E2A\uFF1A${id}\uFF09`
  },
  refusals: {
    no_key: `\u6B64\u914D\u7F6E\u5C1A\u672A\u8BBE\u7F6E Fish Audio\u3002\u8BF7\u5728\u8BBE\u7F6E \u25B8 \u63D2\u4EF6 \u25B8 Fish Audio \u25B8 \u667A\u80FD\u4F53\u8BBE\u7F6E\uFF08\u65E7\u7248\u672C\u4E3A\u6280\u80FD\u4E0E\u5DE5\u5177 \u25B8 \u63D2\u4EF6\u4E2D fish-audio \u884C\u7684\u9F7F\u8F6E\u56FE\u6807\uFF09\u4E2D\u6DFB\u52A0\u5BC6\u94A5\uFF0C\u6216\u5728\u8FD0\u884C Hermes \u7684\u673A\u5668\u4E0A\u6267\u884C \`hermes fish login\`\u3002`,
    no_keyOperator: `\u8BF7\u8054\u7CFB\u6B64\u667A\u80FD\u4F53\u7684\u8FD0\u8425\u8005\u5B8C\u6210 Fish Audio \u8BBE\u7F6E\u3002`,
    not_owner: `\u53EA\u80FD\u5220\u9664\u60A8\u81EA\u5DF1\u7684 Fish Audio \u8D26\u6237\u521B\u5EFA\u7684\u58F0\u97F3\u3002`,
    gone: `\u4E0A\u4F20\u5DF2\u4E0D\u53EF\u7528\uFF1B\u8BF7\u91CD\u65B0\u6DFB\u52A0\u6587\u4EF6\u3002`,
    bad_upload_id: `\u4E0A\u4F20\u6807\u8BC6\u7B26\u65E0\u6548\u3002`,
    consent: `\u8BF7\u786E\u8BA4\u60A8\u5DF2\u83B7\u5F97\u8BF4\u8BDD\u8005\u7684\u58F0\u97F3\u514B\u9686\u8BB8\u53EF\u3002`,
    managed: `\u6B64\u8BBE\u7F6E\u7531\u667A\u80FD\u4F53\u7684\u8FD0\u8425\u8005\u7BA1\u7406\u3002`,
    io_error: `\u63D2\u4EF6\u7684\u4E0A\u4F20\u76EE\u5F55\u4E0D\u662F\u666E\u901A\u6587\u4EF6\u5939\u3002`,
    chunk_too_large: `\u4E0A\u4F20\u5206\u5757\u8FC7\u5927\u3002`,
    offset: `\u504F\u79FB\u91CF\u4E0E\u5DF2\u4E0A\u4F20\u7684\u5B57\u8282\u6570\u4E0D\u7B26\u3002`,
    size_mismatch: `\u4E00\u4E2A\u6837\u672C\u5C1A\u672A\u4E0A\u4F20\u5B8C\u6210\uFF1B\u8BF7\u91CD\u65B0\u6DFB\u52A0\u3002`,
    limit: `\u6BCF\u4E2A\u914D\u7F6E\u6700\u591A\u53EF\u4FDD\u5B58 50 \u4E2A\u58F0\u97F3\u540D\u79F0\u3002`
  },
  settings: {
    restart: "\u91CD\u542F\u6B64\u667A\u80FD\u4F53\u7684\u7F51\u5173\uFF0C\u4EE5\u5B8C\u6210 Fish Audio \u7684\u66F4\u65B0\u3002",
    voicesPage: "\u58F0\u97F3\u9875\u9762",
    voiceSection: "\u58F0\u97F3",
    currentVoice: "\u5F53\u524D\u58F0\u97F3",
    defaultVoice: "Fish \u9ED8\u8BA4\u58F0\u97F3",
    change: "\u66F4\u6539",
    reset: "\u91CD\u7F6E",
    resetDone: "\u58F0\u97F3\u5DF2\u91CD\u7F6E\u4E3A Fish \u9ED8\u8BA4\u503C",
    modelSection: "\u8BED\u97F3\u6A21\u578B",
    model: "\u6A21\u578B",
    modelHint: "\u7528\u4E8E\u6B64\u667A\u80FD\u4F53\u7684\u8BED\u97F3\u56DE\u590D\u3002",
    defaultModel: "Fish \u9ED8\u8BA4",
    modelSaved: "\u8BED\u97F3\u6A21\u578B\u5DF2\u4FDD\u5B58",
    readingSpeed: "\u6717\u8BFB\u901F\u5EA6",
    saveSpeed: "\u4FDD\u5B58\u901F\u5EA6",
    resetSpeed: "\u91CD\u7F6E\u6717\u8BFB\u901F\u5EA6",
    speedSaved: "\u6717\u8BFB\u901F\u5EA6\u5DF2\u4FDD\u5B58",
    namesSection: "\u58F0\u97F3\u540D\u79F0",
    namesHint: "\u5728\u4EFB\u4F55\u9700\u8981\u8F93\u5165\u58F0\u97F3 ID \u7684\u5730\u65B9\u90FD\u53EF\u4EE5\u4F7F\u7528\u4EFB\u610F\u6587\u5B57\u7CFB\u7EDF\u7684\u540D\u79F0\uFF0C\u4F8B\u5982 /fish use \u732B\u3002",
    noNames: "\u8FD8\u6CA1\u6709\u540D\u79F0",
    addName: "\u6DFB\u52A0\u540D\u79F0",
    name: "\u540D\u79F0",
    voice: "\u58F0\u97F3",
    voicePlaceholder: "\u58F0\u97F3 ID \u6216\u5DF2\u4FDD\u5B58\u7684\u540D\u79F0",
    add: "\u6DFB\u52A0",
    removeAlias: (name) => `\u79FB\u9664 ${name}`,
    remove: "\u79FB\u9664",
    added: (name) => `\u5DF2\u4FDD\u5B58 ${name}`,
    updated: (name) => `\u5DF2\u66F4\u65B0 ${name}`,
    removed: (name) => `\u5DF2\u79FB\u9664 ${name}`,
    badName: "\u8BF7\u4F7F\u7528 1\u201332 \u4E2A\u4EFB\u610F\u6587\u5B57\u7CFB\u7EDF\u7684\u5B57\u6BCD\u3001\u6570\u5B57\u3001\u7EC4\u5408\u6807\u8BB0\u3001- \u6216 _\uFF0C\u5E76\u4EE5\u5B57\u6BCD\u5F00\u5934\u3002\u4E0D\u80FD\u4F7F\u7528\u58F0\u97F3 ID\uFF0C\u4E5F\u4E0D\u80FD\u4F7F\u7528 add\u3001remove\u3001list\u3001current \u548C default\u3002",
    linksSection: "\u94FE\u63A5",
    fishAccount: "Fish Audio \u8D26\u6237",
    agentSettingsNote: "API \u5BC6\u94A5\u3001\u670D\u52A1\u5668\u5730\u5740\u3001\u6D41\u5F0F\u4F20\u8F93\u548C\u4F20\u8F93\u65B9\u5F0F\u4F4D\u4E8E\u201C\u667A\u80FD\u4F53\u8BBE\u7F6E\u201D\u4E2D\u3002",
    managed: "\u7531\u6B64\u667A\u80FD\u4F53\u7684\u8FD0\u8425\u8005\u8BBE\u7F6E",
    loadFailed: "\u65E0\u6CD5\u52A0\u8F7D\u8BBE\u7F6E",
    agentChangedAfterSend: (profile) => `\u5728\u6536\u5230\u56DE\u590D\u524D\uFF0C\u6240\u9009\u667A\u80FD\u4F53\u5DF2\u66F4\u6539\u3002\u6B64\u66F4\u6539\u5DF2\u5E94\u7528\u4E8E${agentName2(profile)}\u3002`
  }
};

// src/desktop/locales/zh-hant.ts
var tag3 = "zh-Hant";
var agentName3 = (profile) => profile && profile !== "default" ? profile : zhHant.thisAgent;
var zhHant = {
  thisAgent: "\u6B64\u4EE3\u7406",
  title: "\u8072\u97F3",
  navLabel: "\u8072\u97F3",
  paletteVoices: "Fish Audio\uFF1A\u8072\u97F3",
  paletteAccount: "Fish Audio\uFF1A\u5E33\u6236",
  poweredBy: "Fish Audio",
  paletteSetup: "Fish Audio \xB7 \u8A2D\u5B9A",
  voiceSettings: "\u8A9E\u97F3\u8A2D\u5B9A",
  speech: "\u8A9E\u97F3\u5408\u6210",
  dictation: "\u807D\u5BEB",
  conversation: "\u5C0D\u8A71",
  auto: "\u81EA\u52D5",
  disabled: "\u5DF2\u505C\u7528",
  chained: "\u4E32\u63A5",
  hermesVoice: "Hermes \u8A9E\u97F3\u8A2D\u5B9A",
  afterVerification: "\u9A57\u8B49 API \u91D1\u9470\u5F8C",
  replacesProvider: (provider) => `\u53D6\u4EE3 ${provider}`,
  selectSpeech: "\u4F7F\u7528 Fish \u6717\u8B80",
  selectDictation: "\u4F7F\u7528 Fish \u807D\u5BEB",
  speechEnabled: "\u5DF2\u6539\u7528 Fish Audio \u6717\u8B80\u56DE\u8986\u3002",
  dictationEnabled: "\u5DF2\u6539\u7528 Fish Audio \u9032\u884C\u807D\u5BEB\u3002",
  replaceSpeech: (provider, profile) => `\u5C07 ${profile} \u7684\u6717\u8B80\u670D\u52D9\u5F9E ${provider} \u5207\u63DB\u81F3 Fish Audio\uFF1F`,
  replaceDictation: (provider, profile) => `\u5C07 ${profile} \u7684\u807D\u5BEB\u670D\u52D9\u5F9E ${provider} \u5207\u63DB\u81F3 Fish Audio\uFF1F`,
  providerCost: "\u65E5\u5F8C\u7684\u5167\u5BB9\u6703\u50B3\u9001\u81F3 Fish Audio\uFF0C\u53EF\u80FD\u7522\u751F\u8CBB\u7528\u3002",
  confirm: "\u78BA\u8A8D",
  providerChanged: "\u8A2D\u5B9A\u5DF2\u8B8A\u66F4\uFF0C\u8ACB\u6AA2\u67E5\u76EE\u524D\u7684\u670D\u52D9\u4F9B\u61C9\u5546\u4E26\u91CD\u8A66\u3002",
  liveVoiceHint: (name) => `${name} \u4F7F\u7528\u81EA\u5DF1\u7684\u8072\u97F3\u3002\u82E5\u8981\u5728\u5C0D\u8A71\u4E2D\u4F7F\u7528\u9019\u4E9B\u670D\u52D9\uFF0C\u8ACB\u5728 Hermes \u8A9E\u97F3\u8A2D\u5B9A\u4E2D\u9078\u64C7\u4E32\u63A5\u6A21\u5F0F\u3002`,
  autoVoiceHint: "\u5982\u679C\u8A2D\u5B9A\u4E86 GPT-Live\u3001Grok \u6216 Gemini\uFF0C\u81EA\u52D5\u6A21\u5F0F\u6703\u4F7F\u7528\u5176\u4E2D\u4E00\u500B\uFF0C\u4E26\u4F7F\u7528\u5B83\u81EA\u5DF1\u7684\u8072\u97F3\u3002\u82E5\u8981\u5728\u5C0D\u8A71\u4E2D\u4F7F\u7528\u9019\u4E9B\u670D\u52D9\uFF0C\u8ACB\u5728 Hermes \u8A9E\u97F3\u8A2D\u5B9A\u4E2D\u9078\u64C7\u4E32\u63A5\u6A21\u5F0F\u3002",
  switchAgent: "\u82E5\u8981\u7BA1\u7406\u8072\u97F3\uFF0C\u8ACB\u5728\u804A\u5929\u8207\u5074\u908A\u6B04\u4E2D\u9078\u64C7\u76F8\u540C\u7684\u4EE3\u7406\u7A0B\u5F0F\u8207\u88DD\u7F6E\u3002",
  savedForFish: "\u5DF2\u70BA Fish \u5132\u5B58",
  savedVoice: (title) => `\u5DF2\u70BA Fish Audio \u5132\u5B58 ${title}\u3002`,
  switchSpeech: (provider) => `\u56DE\u8986\u4ECD\u7531 ${provider} \u6717\u8B80\u3002`,
  replay: "\u91CD\u64AD",
  replayVoice: (title) => `\u5F9E\u5FEB\u53D6\u91CD\u64AD ${title}`,
  playbackFailed: "\u7121\u6CD5\u64AD\u653E\u6B64\u7BC4\u4F8B\u3002\u8ACB\u6AA2\u67E5\u97F3\u8A0A\u8F38\u51FA\u4E26\u91CD\u8A66\u3002",
  designExpired: "\u4E00\u500B\u8A2D\u8A08\u5DF2\u904E\u671F\uFF0C\u60A8\u53EF\u4EE5\u91CD\u65B0\u7522\u751F\u5019\u9078\u8072\u97F3\u3002",
  checkPlugin: "\u8ACB\u6AA2\u67E5\u6B64\u4EE3\u7406\u7A0B\u5F0F\u662F\u5426\u5DF2\u5B89\u88DD\u4E26\u555F\u7528 Fish Audio\u3002\u5982\u679C\u525B\u555F\u7528\uFF0C\u8ACB\u5148\u91CD\u8A66\uFF0C\u518D\u8003\u616E\u91CD\u65B0\u555F\u52D5\u9598\u9053\u3002",
  forAgent: (profile) => `\u7528\u65BC${agentName3(profile)}`,
  tabs: { library: "\u8072\u97F3\u5EAB", mine: "\u6211\u7684\u8072\u97F3", create: "\u5EFA\u7ACB", account: "\u5E33\u6236" },
  operatorOnboardTitle: "\u6B64\u4EE3\u7406\u5C1A\u672A\u8A2D\u5B9A\u8A9E\u97F3\u529F\u80FD",
  operatorOnboardBody: "\u8ACB\u806F\u7D61\u6B64\u4EE3\u7406\u7684\u7BA1\u7406\u54E1\uFF0C\u5B8C\u6210 Fish Audio \u8A2D\u5B9A\u3002",
  operatorBilledNote: "\u8A66\u807D\u6703\u64AD\u653E\u4E00\u5C0F\u6BB5\u7BC4\u4F8B\u3002",
  operatorCloneBilled: "\u514B\u9686\u6703\u70BA\u6B64\u4EE3\u7406\u5EFA\u7ACB\u4E00\u500B\u65B0\u8072\u97F3\u3002",
  operatorDesignBilled: "\u6BCF\u6B21\u8A2D\u8A08\u90FD\u6703\u5EFA\u7ACB\u65B0\u7684\u5019\u9078\u8072\u97F3\u3002",
  onboardTitle: "\u9023\u63A5\u60A8\u7684 Fish Audio \u5E33\u6236",
  onboardBody: (profile) => `\u8072\u97F3\u529F\u80FD\u9700\u8981\u5728${agentName3(profile)}\u4E0A\u8A2D\u5B9A Fish Audio API \u91D1\u9470\u3002`,
  onboardFreeModel: "\u65B0\u5E33\u6236\u53EF\u4EE5\u5148\u4F7F\u7528\u514D\u8CBB\u7684 s3-pro-free \u6A21\u578B\uFF0C\u4F46\u9808\u9075\u5B88\u5408\u7406\u4F7F\u7528\u9650\u5236\u3002",
  onboardStep1: "\u5728 fish.audio \u5EFA\u7ACB\u514D\u8CBB API \u91D1\u9470",
  onboardAgentKey: "\u9078\u64C7\u300C\u8F38\u5165 API \u91D1\u9470\u300D\uFF0C\u5728\u6B64\u4EE3\u7406\u7A0B\u5F0F\u7684 Fish Audio \u8A2D\u5B9A\u4E2D\u8CBC\u4E0A\u91D1\u9470\u4E26\u5132\u5B58\u3002",
  onboardStep2: "\u9078\u64C7\u300C\u8F38\u5165 API \u91D1\u9470\u300D\uFF0C\u5728\u300C\u4EE3\u7406\u7A0B\u5F0F\u8A2D\u5B9A\u300D\u7684 Fish Audio API key \u6B04\u4F4D\u8CBC\u4E0A\u91D1\u9470\u4E26\u5132\u5B58\u3002\u820A\u7248 Desktop \u6C92\u6709\u8A2D\u5B9A \u25B8 \u5916\u639B\uFF1A\u8ACB\u4F7F\u7528\u6280\u80FD\u8207\u5DE5\u5177 \u25B8 \u5916\u639B\u4E2D fish-audio \u5217\u7684\u9F52\u8F2A\u5716\u793A\u3002",
  getKey: "\u53D6\u5F97 API \u91D1\u9470",
  enterKey: "\u8F38\u5165 API \u91D1\u9470",
  openPlugins: "\u958B\u555F\u5916\u639B",
  checkAgain: "\u518D\u6B21\u6AA2\u67E5",
  unreachable: (profile) => `\u7121\u6CD5\u9023\u7DDA\u81F3${agentName3(profile)}\u4E0A\u7684 Fish Audio`,
  search: "\u641C\u5C0B\u8072\u97F3",
  language: "\u8A9E\u8A00",
  anyLanguage: "\u6240\u6709\u8A9E\u8A00",
  languages: {
    en: "\u82F1\u6587",
    zh: "\u4E2D\u6587",
    ja: "\u65E5\u6587",
    ko: "\u97D3\u6587",
    es: "\u897F\u73ED\u7259\u6587",
    fr: "\u6CD5\u6587",
    de: "\u5FB7\u6587",
    it: "\u7FA9\u5927\u5229\u6587",
    pt: "\u8461\u8404\u7259\u6587",
    ru: "\u4FC4\u6587",
    ar: "\u963F\u62C9\u4F2F\u6587",
    nl: "\u8377\u862D\u6587",
    pl: "\u6CE2\u862D\u6587"
  },
  favouritesOnly: "\u6536\u85CF",
  billedNote: "\u7522\u751F\u8A66\u807D\u7BC4\u4F8B\u6703\u6536\u8CBB\u3002\u91CD\u64AD\u5FEB\u53D6\u7684\u97F3\u8A0A\u514D\u8CBB\u3002",
  previewText: "\u8A66\u807D\u6587\u5B57",
  previewTextPlaceholder: "\u8F38\u5165\u4E00\u6BB5\u6587\u5B57\uFF0C\u807D\u6BCF\u500B\u8072\u97F3\u6717\u8B80",
  previewTextHint: (n) => `\u9078\u586B\uFF0C\u6700\u591A ${n} \u500B\u5B57\u5143\uFF1B\u7559\u7A7A\u5247\u64AD\u653E\u4E00\u53E5\u7C21\u77ED\u7684\u9810\u8A2D\u8A9E\u53E5\u3002`,
  preview: "\u8A66\u807D",
  stop: "\u505C\u6B62",
  use: "\u4F7F\u7528",
  inUse: "\u4F7F\u7528\u4E2D",
  previewVoice: (title) => `\u8A66\u807D\u300C${title}\u300D`,
  stopVoice: (title) => `\u505C\u6B62\u300C${title}\u300D`,
  deleteVoice: (title) => `\u522A\u9664\u300C${title}\u300D`,
  favouriteVoice: (title) => `\u6536\u85CF\u300C${title}\u300D`,
  unfavouriteVoice: (title) => `\u53D6\u6D88\u6536\u85CF\u300C${title}\u300D`,
  saveAsN: (n) => `\u5019\u9078 ${n} \u7684\u540D\u7A31`,
  emptyFile: (name) => `${name} \u662F\u7A7A\u6A94\u6848\u3002`,
  uses: (n) => `\u4F7F\u7528 ${compact(tag3, n)} ${plural(tag3, n, { other: "\u6B21" })}`,
  noVoices: "\u6C92\u6709\u7B26\u5408\u7684\u8072\u97F3",
  noFavourites: "\u5C1A\u7121\u6536\u85CF",
  noFavouritesHint: "\u5728\u8072\u97F3\u5EAB\u4E2D\u9EDE\u9078\u8072\u97F3\u7684\u661F\u865F\uFF0C\u5373\u53EF\u5C07\u5176\u6536\u85CF\u5230\u9019\u88E1\u3002",
  prev: "\u4E0A\u4E00\u9801",
  next: "\u4E0B\u4E00\u9801",
  pageOf: (page) => `\u7B2C ${page} \u9801`,
  usedVoice: (title, profile) => `${agentName3(profile)}\u7684\u8072\u97F3\u5DF2\u8A2D\u70BA${title}\u3002`,
  useOtherProvider: (provider) => `\u76EE\u524D\u7684\u6587\u5B57\u8F49\u8A9E\u97F3\u63D0\u4F9B\u65B9\u662F ${provider}\u3002\u53EF\u900F\u904E \`hermes tools\` \u25B8 Text-to-Speech \u25B8 Fish Audio \u5207\u63DB\u3002`,
  useProviderByOperator: (provider) => `\u6B64\u4EE3\u7406\u7684\u6587\u5B57\u8F49\u8A9E\u97F3\u63D0\u4F9B\u65B9\uFF08${provider}\uFF09\u7531\u5176\u7BA1\u7406\u54E1\u8A2D\u5B9A\u3002`,
  loadFailed: "\u7121\u6CD5\u8F09\u5165\u8072\u97F3",
  retry: "\u91CD\u8A66",
  mineEmpty: "\u60A8\u5C1A\u672A\u5EFA\u7ACB\u4EFB\u4F55\u8072\u97F3",
  mineEmptyHint: "\u5728\u300C\u5EFA\u7ACB\u300D\u4E2D\u514B\u9686\u60A8\u7684\u8072\u97F3\uFF0C\u6216\u8A2D\u8A08\u4E00\u500B\u65B0\u8072\u97F3\u3002",
  delete: "\u522A\u9664",
  editVoice: (title) => `\u7DE8\u8F2F${title}`,
  editTitle: (title) => `\u7DE8\u8F2F\u300C${title}\u300D`,
  voiceUpdated: (title) => `\u5DF2\u66F4\u65B0${title}`,
  descriptionTooLong: (n) => `\u8ACB\u5C07\u8AAA\u660E\u7E2E\u77ED\u81F3 ${n} \u500B\u5B57\u5143\u4EE5\u5167\u518D\u5132\u5B58\u3002`,
  deleteTitle: (title) => `\u522A\u9664\u300C${title}\u300D\uFF1F`,
  deleteBody: "\u9019\u5C07\u5F9E\u60A8\u7684 Fish Audio \u5E33\u6236\u4E2D\u79FB\u9664\u6B64\u8072\u97F3\u3002\u4F7F\u7528\u6B64\u8072\u97F3\u7684\u4EE3\u7406\u9700\u8981\u91CD\u65B0\u9078\u64C7\u5176\u4ED6\u8072\u97F3\u3002",
  deleteConfirmLabel: (title) => `\u8F38\u5165\u300C${title}\u300D\u4EE5\u78BA\u8A8D`,
  cancel: "\u53D6\u6D88",
  deleted: (title) => `\u5DF2\u522A\u9664${title}\u3002`,
  cloneTitle: "\u514B\u9686\u8072\u97F3",
  cloneBody: "\u4E0A\u50B3\u540C\u4E00\u4F4D\u8AAA\u8A71\u8005\u7684 1\u20133 \u6BB5\u6E05\u6670\u9304\u97F3\uFF08MP3\u3001WAV\u3001OGG\u3001WebM\u3001FLAC \u6216 MP4\uFF0C\u6BCF\u500B\u6A94\u6848\u4E0D\u8D85\u904E 10 MB\uFF09\u3002",
  chooseFiles: "\u9078\u64C7\u97F3\u8A0A\u6A94\u6848",
  voiceTitle: "\u8072\u97F3\u540D\u7A31",
  descriptionOptional: "\u63CF\u8FF0\uFF08\u9078\u586B\uFF09",
  consent: "\u6211\u5DF2\u53D6\u5F97\u8AAA\u8A71\u8005\u7684\u8A31\u53EF\uFF0C\u53EF\u4EE5\u514B\u9686\u6B64\u8072\u97F3\u3002",
  clone: "\u514B\u9686\u8072\u97F3",
  cloneBilled: "\u514B\u9686\u8CBB\u7528\u8A08\u5165\u60A8\u7684 Fish Audio \u5E33\u6236\u3002",
  uploading: (n, total, percent) => `\u6B63\u5728\u4E0A\u50B3\u7B2C ${n}/${total} \u500B\u6A94\u6848 \xB7 ${percent}%`,
  cloning: "\u6B63\u5728\u5EFA\u7ACB\u8072\u97F3\u2026",
  cloned: (title) => `\u5DF2\u5EFA\u7ACB${title}\u3002\u53EF\u5728\u300C\u6211\u7684\u8072\u97F3\u300D\u4E2D\u627E\u5230\u3002`,
  operatorCloned: (title) => `\u5DF2\u5EFA\u7ACB${title}\u3002\u53EF\u5728\u8072\u97F3\u5EAB\u7684\u300C\u6536\u85CF\u300D\u4E2D\u627E\u5230\u3002`,
  tooMany: "\u6700\u591A\u9078\u64C7 3 \u500B\u6A94\u6848\u3002",
  tooLarge: (name) => `${name}\u8D85\u904E 10 MB\u3002`,
  agentChangedNothingSent: "\u6240\u9078\u4EE3\u7406\u5DF2\u8B8A\u66F4\uFF0C\u56E0\u6B64\u672A\u50B3\u9001\u4EFB\u4F55\u5167\u5BB9\u3002",
  agentChanged: "\u6240\u9078\u4EE3\u7406\u5DF2\u8B8A\u66F4\uFF0C\u56E0\u6B64\u4E0A\u50B3\u5DF2\u505C\u6B62\u3002\u672A\u5411\u53E6\u4E00\u500B\u4EE3\u7406\u50B3\u9001\u4EFB\u4F55\u5167\u5BB9\u3002",
  designTitle: "\u8A2D\u8A08\u8072\u97F3",
  designBody: "\u63CF\u8FF0\u60A8\u60F3\u8981\u7684\u8072\u97F3\u3002Fish Audio \u6703\u7522\u751F\u5E7E\u500B\u5019\u9078\u8072\u97F3\u4F9B\u60A8\u9078\u64C7\u3002",
  designPlaceholder: "\u4E00\u4F4D\u56DB\u5341\u591A\u6B72\u7684\u82F1\u570B\u5973\u6027\u65C1\u767D\uFF0C\u8072\u97F3\u6EAB\u6696\u3001\u5F9E\u5BB9\uFF0C\u7565\u5E36\u6C99\u555E",
  design: "\u8A2D\u8A08\u8072\u97F3",
  designing: "\u6B63\u5728\u8A2D\u8A08\u2026",
  designBilled: "\u6BCF\u6B21\u8A2D\u8A08\u7684\u8CBB\u7528\u8A08\u5165\u60A8\u7684 Fish Audio \u5E33\u6236\u3002",
  candidate: (n) => `\u5019\u9078\u8072\u97F3 ${n}`,
  saveAs: "\u540D\u7A31",
  save: "\u5132\u5B58\u8072\u97F3",
  saved: (title) => `\u5DF2\u5132\u5B58${title}\u3002\u53EF\u5728\u300C\u6211\u7684\u8072\u97F3\u300D\u4E2D\u627E\u5230\u3002`,
  operatorSaved: (title) => `\u5DF2\u5132\u5B58${title}\u3002\u53EF\u5728\u8072\u97F3\u5EAB\u7684\u300C\u6536\u85CF\u300D\u4E2D\u627E\u5230\u3002`,
  savedNameAdded: (name, title) => `\u5DF2\u5132\u5B58\u7684\u540D\u7A31 ${name} \u73FE\u5728\u6307\u5411 ${title}\u3002`,
  apiCredit: "API \u984D\u5EA6",
  lowCredit: "\u9918\u984D\u4E0D\u8DB3\u2014\u2014\u8ACB\u5132\u503C\u4EE5\u7E7C\u7E8C\u4F7F\u7528\u8A9E\u97F3\u56DE\u8986\u3002",
  topUpsLine: (amount) => `\u7D2F\u8A08\u5132\u503C\uFF1A${usd(tag3, amount)}`,
  freeCredit: "\u53EF\u7528\u514D\u8CBB\u984D\u5EA6",
  plan: "\u65B9\u6848",
  planBalance: (balance, total) => `\u5269\u9918 ${number(tag3, balance)} / ${number(tag3, total)} \u9EDE\u6578`,
  renews: (date) => `\u7E8C\u8A02\u65E5\u671F\uFF1A${date}`,
  periodEnds: (date) => `\u76EE\u524D\u9031\u671F\u7D50\u675F\u65E5\u671F\uFF1A${date}`,
  noPlan: "\u7121\u61C9\u7528\u7A0B\u5F0F\u65B9\u6848",
  planUnavailable: "\u76EE\u524D\u7121\u6CD5\u53D6\u5F97\u65B9\u6848\u8A73\u7D30\u8CC7\u8A0A\u3002",
  creditsSeparate: "\u61C9\u7528\u7A0B\u5F0F\u65B9\u6848\u9EDE\u6578\u8207 API \u984D\u5EA6\u4E92\u76F8\u7368\u7ACB\u3002\u8A9E\u97F3\u56DE\u8986\u4F7F\u7528 API \u984D\u5EA6\u3002",
  topUp: "\u5132\u503C API \u984D\u5EA6",
  plans: "\u65B9\u6848",
  apiKeys: "API \u91D1\u9470",
  chip: (credit) => `Fish ${credit}`,
  chipTip: "Fish Audio API \u984D\u5EA6",
  usd: (value) => usd(tag3, value),
  errors: {
    credential: (url) => `\u8ACB\u8A2D\u5B9A\u6709\u6548\u7684 Fish Audio API \u91D1\u9470\uFF1A${url}`,
    credentialAccess: (url) => `\u8ACB\u6AA2\u67E5 Fish Audio API \u91D1\u9470\u53CA\u5176\u5B58\u53D6\u6B0A\u9650\uFF1A${url}`,
    quota: (url) => `\u8ACB\u5132\u503C Fish Audio API \u9EDE\u6578\uFF1A${url}\uFF1B\u61C9\u7528\u7A0B\u5F0F\u65B9\u6848\u9EDE\u6578\u8207 API \u9EDE\u6578\u5206\u958B\u8A08\u7B97\u3002`,
    rate_limit: `\u5DF2\u9054\u5230 Fish Audio \u4E26\u884C\u8ACB\u6C42\u4E0A\u9650\u3002\u4F9D\u7D2F\u8A08\u5132\u503C\u984D\uFF1A\u4F4E\u65BC $100 \u70BA 5 \u500B\uFF0C\u9054\u5230 $100 \u70BA 15 \u500B\uFF0C\u9054\u5230 $1k \u70BA 50 \u500B\u4E26\u884C\u8ACB\u6C42\u3002\u8ACB\u7A0D\u5F8C\u91CD\u8A66\u3002`,
    availability: `Fish Audio \u66AB\u6642\u7121\u6CD5\u4F7F\u7528\u3002\u8ACB\u7A0D\u5F8C\u91CD\u8A66\u3002`,
    invalid_request: `Fish Audio \u62D2\u7D55\u4E86\u8A9E\u97F3\u5408\u6210\u8ACB\u6C42\u3002\u8ACB\u6AA2\u67E5\u8072\u97F3\u548C\u8A2D\u5B9A\u3002`,
    not_found: `Fish Audio \u627E\u4E0D\u5230\u6240\u8981\u6C42\u7684\u8072\u97F3\u6216\u6A21\u578B\u3002`,
    too_large: `Fish Audio \u8ACB\u6C42\u904E\u5927\u3002\u8ACB\u6E1B\u5C11\u6587\u5B57\u6216\u7E2E\u5C0F\u53C3\u8003\u97F3\u8A0A\u3002`,
    unsupported_media: `Fish Audio \u4E0D\u652F\u63F4\u6B64\u97F3\u8A0A\u683C\u5F0F\u3002`,
    voice_not_found: (url) => `\u8072\u97F3 ID \u4E0D\u5B58\u5728\uFF0C\u6216\u5C6C\u65BC\u5176\u4ED6\u5E33\u865F\u7684\u79C1\u4EBA\u8072\u97F3\u3002\u700F\u89BD\u8072\u97F3\uFF1A${url}\u3002`,
    credentialOperator: `\u8A9E\u97F3\u670D\u52D9\u7684\u6191\u8B49\u906D\u5230\u62D2\u7D55\u3002\u8ACB\u806F\u7D61\u6B64\u4EE3\u7406\u7684\u71DF\u904B\u8005\u3002`,
    quotaOperator: `\u8A9E\u97F3\u670D\u52D9\u9EDE\u6578\u4E0D\u8DB3\u3002\u8ACB\u806F\u7D61\u6B64\u4EE3\u7406\u7684\u71DF\u904B\u8005\u3002`,
    rateLimitOperator: `\u8A9E\u97F3\u670D\u52D9\u5FD9\u788C\u3002\u8ACB\u7A0D\u5F8C\u91CD\u8A66\u3002`,
    error: `\u767C\u751F\u4E86\u554F\u984C`,
    badChunkSize: `\u9598\u9053\u50B3\u56DE\u4E86\u7121\u6548\u7684\u4E0A\u50B3\u5340\u584A\u5927\u5C0F\u3002`,
    code: (code) => `\u932F\u8AA4\u4EE3\u78BC\uFF1A${code}\u3002`,
    freeEnded: "\u9918\u984D\u70BA 0 \u7F8E\u5143\u6642\uFF0C\u8ACB\u4F7F\u7528 s3-pro-free\u3002",
    paidModel: (url) => `\u8ACB\u5207\u63DB\u81F3 s3-pro \u4E26\u5132\u503C\uFF1A${url}`,
    requestId: (id) => `\uFF08\u8ACB\u6C42 ID\uFF1A${id}\uFF09`,
    fishTrace: (id) => `\uFF08Fish \u8FFD\u8E64\uFF1A${id}\uFF09`
  },
  refusals: {
    no_key: `\u6B64\u8A2D\u5B9A\u6A94\u5C1A\u672A\u8A2D\u5B9A Fish Audio\u3002\u8ACB\u5728\u8A2D\u5B9A \u25B8 \u5916\u639B \u25B8 Fish Audio \u25B8 \u4EE3\u7406\u7A0B\u5F0F\u8A2D\u5B9A\uFF08\u820A\u7248\u672C\u70BA\u6280\u80FD\u8207\u5DE5\u5177 \u25B8 \u5916\u639B\u4E2D fish-audio \u5217\u7684\u9F52\u8F2A\u5716\u793A\uFF09\u4E2D\u52A0\u5165\u91D1\u9470\uFF0C\u6216\u5728\u57F7\u884C Hermes \u7684\u6A5F\u5668\u4E0A\u57F7\u884C \`hermes fish login\`\u3002`,
    no_keyOperator: `\u8ACB\u806F\u7D61\u6B64\u4EE3\u7406\u7684\u71DF\u904B\u8005\u5B8C\u6210 Fish Audio \u8A2D\u5B9A\u3002`,
    not_owner: `\u53EA\u80FD\u522A\u9664\u60A8\u81EA\u5DF1\u7684 Fish Audio \u5E33\u865F\u5EFA\u7ACB\u7684\u8072\u97F3\u3002`,
    gone: `\u4E0A\u50B3\u5DF2\u7121\u6CD5\u4F7F\u7528\uFF1B\u8ACB\u91CD\u65B0\u52A0\u5165\u6A94\u6848\u3002`,
    bad_upload_id: `\u4E0A\u50B3\u8B58\u5225\u78BC\u7121\u6548\u3002`,
    consent: `\u8ACB\u78BA\u8A8D\u60A8\u5DF2\u53D6\u5F97\u8AAA\u8A71\u8005\u7684\u8072\u97F3\u8907\u88FD\u8A31\u53EF\u3002`,
    managed: `\u6B64\u8A2D\u5B9A\u7531\u4EE3\u7406\u7684\u71DF\u904B\u8005\u7BA1\u7406\u3002`,
    io_error: `\u5916\u639B\u7684\u4E0A\u50B3\u76EE\u9304\u4E0D\u662F\u4E00\u822C\u8CC7\u6599\u593E\u3002`,
    chunk_too_large: `\u4E0A\u50B3\u5340\u584A\u904E\u5927\u3002`,
    offset: `\u504F\u79FB\u91CF\u8207\u5DF2\u4E0A\u50B3\u7684\u4F4D\u5143\u7D44\u6578\u4E0D\u7B26\u3002`,
    size_mismatch: `\u4E00\u500B\u6A23\u672C\u5C1A\u672A\u4E0A\u50B3\u5B8C\u6210\uFF1B\u8ACB\u91CD\u65B0\u52A0\u5165\u3002`,
    limit: `\u6BCF\u500B\u8A2D\u5B9A\u6A94\u6700\u591A\u53EF\u5132\u5B58 50 \u500B\u8072\u97F3\u540D\u7A31\u3002`
  },
  settings: {
    restart: "\u91CD\u65B0\u555F\u52D5\u6B64\u4EE3\u7406\u7684\u9598\u9053\uFF0C\u4EE5\u5B8C\u6210 Fish Audio \u7684\u66F4\u65B0\u3002",
    voicesPage: "\u8072\u97F3\u9801\u9762",
    voiceSection: "\u8072\u97F3",
    currentVoice: "\u76EE\u524D\u8072\u97F3",
    defaultVoice: "Fish \u9810\u8A2D\u8072\u97F3",
    change: "\u8B8A\u66F4",
    reset: "\u91CD\u8A2D",
    resetDone: "\u8072\u97F3\u5DF2\u91CD\u8A2D\u70BA Fish \u9810\u8A2D\u503C",
    modelSection: "\u8A9E\u97F3\u6A21\u578B",
    model: "\u6A21\u578B",
    modelHint: "\u7528\u65BC\u6B64\u4EE3\u7406\u7684\u8A9E\u97F3\u56DE\u8986\u3002",
    defaultModel: "Fish \u9810\u8A2D",
    modelSaved: "\u8A9E\u97F3\u6A21\u578B\u5DF2\u5132\u5B58",
    readingSpeed: "\u6717\u8B80\u901F\u5EA6",
    saveSpeed: "\u5132\u5B58\u901F\u5EA6",
    resetSpeed: "\u91CD\u8A2D\u6717\u8B80\u901F\u5EA6",
    speedSaved: "\u6717\u8B80\u901F\u5EA6\u5DF2\u5132\u5B58",
    namesSection: "\u8072\u97F3\u540D\u7A31",
    namesHint: "\u5728\u4EFB\u4F55\u9700\u8981\u8F38\u5165\u8072\u97F3 ID \u7684\u5730\u65B9\u90FD\u80FD\u4F7F\u7528\u4EFB\u610F\u6587\u5B57\u7CFB\u7D71\u7684\u540D\u7A31\uFF0C\u4F8B\u5982 /fish use \u732B\u3002",
    noNames: "\u5C1A\u7121\u540D\u7A31",
    addName: "\u65B0\u589E\u540D\u7A31",
    name: "\u540D\u7A31",
    voice: "\u8072\u97F3",
    voicePlaceholder: "\u8072\u97F3 ID \u6216\u5DF2\u5132\u5B58\u7684\u540D\u7A31",
    add: "\u65B0\u589E",
    removeAlias: (name) => `\u79FB\u9664 ${name}`,
    remove: "\u79FB\u9664",
    added: (name) => `\u5DF2\u5132\u5B58 ${name}`,
    updated: (name) => `\u5DF2\u66F4\u65B0 ${name}`,
    removed: (name) => `\u5DF2\u79FB\u9664 ${name}`,
    badName: "\u8ACB\u4F7F\u7528 1\u201332 \u500B\u4EFB\u610F\u6587\u5B57\u7CFB\u7D71\u7684\u5B57\u6BCD\u3001\u6578\u5B57\u3001\u7D44\u5408\u6A19\u8A18\u3001- \u6216 _\uFF0C\u4E26\u4EE5\u5B57\u6BCD\u958B\u982D\u3002\u4E0D\u80FD\u4F7F\u7528\u8072\u97F3 ID\uFF0C\u4E5F\u4E0D\u80FD\u4F7F\u7528 add\u3001remove\u3001list\u3001current \u548C default\u3002",
    linksSection: "\u9023\u7D50",
    fishAccount: "Fish Audio \u5E33\u6236",
    agentSettingsNote: "API \u91D1\u9470\u3001\u4F3A\u670D\u5668\u4F4D\u5740\u3001\u4E32\u6D41\u548C\u50B3\u8F38\u65B9\u5F0F\u4F4D\u65BC\u300C\u4EE3\u7406\u7A0B\u5F0F\u8A2D\u5B9A\u300D\u4E2D\u3002",
    managed: "\u7531\u6B64\u4EE3\u7406\u7684\u71DF\u904B\u8005\u8A2D\u5B9A",
    loadFailed: "\u7121\u6CD5\u8F09\u5165\u8A2D\u5B9A",
    agentChangedAfterSend: (profile) => `\u5728\u6536\u5230\u56DE\u8986\u524D\uFF0C\u6240\u9078\u4EE3\u7406\u5DF2\u8B8A\u66F4\u3002\u6B64\u8B8A\u66F4\u5DF2\u5957\u7528\u81F3${agentName3(profile)}\u3002`
  }
};

// src/desktop/locales/ja.ts
var tag4 = "ja";
var agentName4 = (profile) => profile && profile !== "default" ? profile : ja.thisAgent;
var ja = {
  thisAgent: "\u3053\u306E\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8",
  title: "\u30DC\u30A4\u30B9",
  navLabel: "\u30DC\u30A4\u30B9",
  paletteVoices: "Fish Audio\uFF1A\u30DC\u30A4\u30B9",
  paletteAccount: "Fish Audio\uFF1A\u30A2\u30AB\u30A6\u30F3\u30C8",
  poweredBy: "Fish Audio",
  paletteSetup: "Fish Audio \xB7 \u30BB\u30C3\u30C8\u30A2\u30C3\u30D7",
  voiceSettings: "\u97F3\u58F0\u8A2D\u5B9A",
  speech: "\u8AAD\u307F\u4E0A\u3052",
  dictation: "\u97F3\u58F0\u5165\u529B",
  conversation: "\u4F1A\u8A71",
  auto: "\u81EA\u52D5",
  disabled: "\u30AA\u30D5",
  chained: "\u9023\u643A\u30E2\u30FC\u30C9",
  hermesVoice: "Hermes \u306E\u97F3\u58F0\u8A2D\u5B9A",
  afterVerification: "API \u30AD\u30FC\u306E\u78BA\u8A8D\u5F8C",
  replacesProvider: (provider) => `${provider} \u304B\u3089\u5207\u308A\u66FF\u3048`,
  selectSpeech: "Fish \u3067\u8AAD\u307F\u4E0A\u3052\u308B",
  selectDictation: "Fish \u3067\u97F3\u58F0\u5165\u529B",
  speechEnabled: "Fish Audio \u304C\u8FD4\u4FE1\u3092\u8AAD\u307F\u4E0A\u3052\u307E\u3059\u3002",
  dictationEnabled: "\u97F3\u58F0\u5165\u529B\u306B Fish Audio \u3092\u4F7F\u7528\u3057\u307E\u3059\u3002",
  replaceSpeech: (provider, profile) => `${profile} \u306E\u8AAD\u307F\u4E0A\u3052\u3092 ${provider} \u304B\u3089 Fish Audio \u306B\u5207\u308A\u66FF\u3048\u307E\u3059\u304B\uFF1F`,
  replaceDictation: (provider, profile) => `${profile} \u306E\u97F3\u58F0\u5165\u529B\u3092 ${provider} \u304B\u3089 Fish Audio \u306B\u5207\u308A\u66FF\u3048\u307E\u3059\u304B\uFF1F`,
  providerCost: "\u4ECA\u5F8C\u306E\u5185\u5BB9\u306F Fish Audio \u306B\u9001\u4FE1\u3055\u308C\u3001\u6599\u91D1\u304C\u767A\u751F\u3059\u308B\u5834\u5408\u304C\u3042\u308A\u307E\u3059\u3002",
  confirm: "\u78BA\u5B9A",
  providerChanged: "\u8A2D\u5B9A\u304C\u5909\u66F4\u3055\u308C\u307E\u3057\u305F\u3002\u73FE\u5728\u306E\u30D7\u30ED\u30D0\u30A4\u30C0\u30FC\u3092\u78BA\u8A8D\u3057\u3066\u518D\u8A66\u884C\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  liveVoiceHint: (name) => `${name} \u306F\u72EC\u81EA\u306E\u97F3\u58F0\u3092\u4F7F\u7528\u3057\u307E\u3059\u3002\u4F1A\u8A71\u306B\u3053\u308C\u3089\u306E\u30B5\u30FC\u30D3\u30B9\u3092\u4F7F\u3046\u306B\u306F\u3001Hermes \u306E\u97F3\u58F0\u8A2D\u5B9A\u3067\u9023\u643A\u30E2\u30FC\u30C9\u3092\u9078\u629E\u3057\u3066\u304F\u3060\u3055\u3044\u3002`,
  autoVoiceHint: "\u81EA\u52D5\u3067\u306F\u3001GPT-Live\u3001Grok\u3001Gemini \u306E\u3044\u305A\u308C\u304B\u304C\u8A2D\u5B9A\u3055\u308C\u3066\u3044\u308B\u5834\u5408\u3001\u305D\u306E\u3046\u3061\u306E 1 \u3064\u304C\u72EC\u81EA\u306E\u97F3\u58F0\u3067\u4F1A\u8A71\u3057\u307E\u3059\u3002\u4F1A\u8A71\u306B\u3053\u308C\u3089\u306E\u30B5\u30FC\u30D3\u30B9\u3092\u4F7F\u3046\u306B\u306F\u3001Hermes \u306E\u97F3\u58F0\u8A2D\u5B9A\u3067\u9023\u643A\u30E2\u30FC\u30C9\u3092\u9078\u629E\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  switchAgent: "\u97F3\u58F0\u3092\u7BA1\u7406\u3059\u308B\u306B\u306F\u3001\u30C1\u30E3\u30C3\u30C8\u3068\u30B5\u30A4\u30C9\u30D0\u30FC\u3067\u540C\u3058\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u3068\u30DE\u30B7\u30F3\u3092\u9078\u629E\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  savedForFish: "Fish \u7528\u306B\u4FDD\u5B58\u6E08\u307F",
  savedVoice: (title) => `\u300C${title}\u300D\u3092 Fish Audio \u7528\u306B\u4FDD\u5B58\u3057\u307E\u3057\u305F\u3002`,
  switchSpeech: (provider) => `\u8FD4\u4FE1\u306E\u8AAD\u307F\u4E0A\u3052\u306F\u5F15\u304D\u7D9A\u304D ${provider} \u3067\u3059\u3002`,
  replay: "\u518D\u751F",
  replayVoice: (title) => `\u30AD\u30E3\u30C3\u30B7\u30E5\u304B\u3089\u300C${title}\u300D\u3092\u518D\u751F`,
  playbackFailed: "\u30B5\u30F3\u30D7\u30EB\u3092\u518D\u751F\u3067\u304D\u307E\u305B\u3093\u3002\u97F3\u58F0\u51FA\u529B\u3092\u78BA\u8A8D\u3057\u3066\u518D\u8A66\u884C\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  designExpired: "\u30C7\u30B6\u30A4\u30F3\u306E\u6709\u52B9\u671F\u9650\u304C\u5207\u308C\u307E\u3057\u305F\u3002\u65B0\u3057\u3044\u5019\u88DC\u3092\u4F5C\u6210\u3067\u304D\u307E\u3059\u3002",
  checkPlugin: "\u3053\u306E\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306B Fish Audio \u304C\u30A4\u30F3\u30B9\u30C8\u30FC\u30EB\u3055\u308C\u3001\u6709\u52B9\u306B\u306A\u3063\u3066\u3044\u308B\u304B\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002\u6709\u52B9\u306B\u3057\u305F\u76F4\u5F8C\u306F\u3001\u30B2\u30FC\u30C8\u30A6\u30A7\u30A4\u3092\u518D\u8D77\u52D5\u3059\u308B\u524D\u306B\u518D\u8A66\u884C\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  forAgent: (profile) => `${agentName4(profile)}\u7528`,
  tabs: { library: "\u30E9\u30A4\u30D6\u30E9\u30EA", mine: "\u30DE\u30A4\u30DC\u30A4\u30B9", create: "\u4F5C\u6210", account: "\u30A2\u30AB\u30A6\u30F3\u30C8" },
  operatorOnboardTitle: "\u3053\u306E\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306E\u97F3\u58F0\u6A5F\u80FD\u306F\u307E\u3060\u8A2D\u5B9A\u3055\u308C\u3066\u3044\u307E\u305B\u3093",
  operatorOnboardBody: "\u3053\u306E\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306E\u904B\u7528\u8005\u306B Fish Audio \u306E\u8A2D\u5B9A\u3092\u5B8C\u4E86\u3059\u308B\u3088\u3046\u4F9D\u983C\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  operatorBilledNote: "\u8A66\u8074\u3067\u306F\u77ED\u3044\u30B5\u30F3\u30D7\u30EB\u304C\u518D\u751F\u3055\u308C\u307E\u3059\u3002",
  operatorCloneBilled: "\u30AF\u30ED\u30FC\u30F3\u4F5C\u6210\u3067\u306F\u3001\u3053\u306E\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u7528\u306E\u65B0\u3057\u3044\u30DC\u30A4\u30B9\u304C\u4F5C\u6210\u3055\u308C\u307E\u3059\u3002",
  operatorDesignBilled: "\u30C7\u30B6\u30A4\u30F3\u306E\u305F\u3073\u306B\u65B0\u3057\u3044\u30DC\u30A4\u30B9\u5019\u88DC\u304C\u4F5C\u6210\u3055\u308C\u307E\u3059\u3002",
  onboardTitle: "Fish Audio \u30A2\u30AB\u30A6\u30F3\u30C8\u3092\u63A5\u7D9A",
  onboardBody: (profile) => `\u30DC\u30A4\u30B9\u3092\u4F7F\u3046\u306B\u306F\u3001${agentName4(profile)}\u306B Fish Audio API \u30AD\u30FC\u304C\u5FC5\u8981\u3067\u3059\u3002`,
  onboardFreeModel: "\u65B0\u3057\u3044\u30A2\u30AB\u30A6\u30F3\u30C8\u3067\u306F\u3001\u30D5\u30A7\u30A2\u30E6\u30FC\u30B9\u5236\u9650\u306E\u7BC4\u56F2\u5185\u3067\u7121\u6599\u306E s3-pro-free \u30E2\u30C7\u30EB\u3092\u5229\u7528\u3067\u304D\u307E\u3059\u3002",
  onboardStep1: "fish.audio \u3067\u7121\u6599\u306E API \u30AD\u30FC\u3092\u4F5C\u6210",
  onboardAgentKey: "\u300CAPI \u30AD\u30FC\u3092\u5165\u529B\u300D\u3092\u9078\u3073\u3001\u3053\u306E\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306E Fish Audio \u8A2D\u5B9A\u306B\u30AD\u30FC\u3092\u8CBC\u308A\u4ED8\u3051\u3066\u4FDD\u5B58\u3057\u307E\u3059\u3002",
  onboardStep2: "\u300CAPI \u30AD\u30FC\u3092\u5165\u529B\u300D\u3092\u9078\u3073\u3001\u300C\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u8A2D\u5B9A\u300D\u306E Fish Audio API key \u6B04\u306B\u30AD\u30FC\u3092\u8CBC\u308A\u4ED8\u3051\u3066\u4FDD\u5B58\u3057\u307E\u3059\u3002\u8A2D\u5B9A \u25B8 \u30D7\u30E9\u30B0\u30A4\u30F3 \u304C\u306A\u3044\u65E7\u30D0\u30FC\u30B8\u30E7\u30F3\u3067\u306F\u3001\u30B9\u30AD\u30EB\u3068\u30C4\u30FC\u30EB \u25B8 \u30D7\u30E9\u30B0\u30A4\u30F3 \u306E fish-audio \u306E\u884C\u306E\u6B6F\u8ECA\u30A2\u30A4\u30B3\u30F3\u3092\u4F7F\u3044\u307E\u3059\u3002",
  getKey: "API \u30AD\u30FC\u3092\u53D6\u5F97",
  enterKey: "API \u30AD\u30FC\u3092\u5165\u529B",
  openPlugins: "\u30D7\u30E9\u30B0\u30A4\u30F3\u3092\u958B\u304F",
  checkAgain: "\u518D\u78BA\u8A8D",
  unreachable: (profile) => `${agentName4(profile)}\u306E Fish Audio \u306B\u63A5\u7D9A\u3067\u304D\u307E\u305B\u3093\u3067\u3057\u305F`,
  search: "\u30DC\u30A4\u30B9\u3092\u691C\u7D22",
  language: "\u8A00\u8A9E",
  anyLanguage: "\u3059\u3079\u3066\u306E\u8A00\u8A9E",
  languages: {
    en: "\u82F1\u8A9E",
    zh: "\u4E2D\u56FD\u8A9E",
    ja: "\u65E5\u672C\u8A9E",
    ko: "\u97D3\u56FD\u8A9E",
    es: "\u30B9\u30DA\u30A4\u30F3\u8A9E",
    fr: "\u30D5\u30E9\u30F3\u30B9\u8A9E",
    de: "\u30C9\u30A4\u30C4\u8A9E",
    it: "\u30A4\u30BF\u30EA\u30A2\u8A9E",
    pt: "\u30DD\u30EB\u30C8\u30AC\u30EB\u8A9E",
    ru: "\u30ED\u30B7\u30A2\u8A9E",
    ar: "\u30A2\u30E9\u30D3\u30A2\u8A9E",
    nl: "\u30AA\u30E9\u30F3\u30C0\u8A9E",
    pl: "\u30DD\u30FC\u30E9\u30F3\u30C9\u8A9E"
  },
  favouritesOnly: "\u304A\u6C17\u306B\u5165\u308A",
  billedNote: "\u8A66\u8074\u7528\u30B5\u30F3\u30D7\u30EB\u306E\u751F\u6210\u306F\u6709\u6599\u3067\u3059\u3002\u30AD\u30E3\u30C3\u30B7\u30E5\u304B\u3089\u306E\u518D\u751F\u306F\u7121\u6599\u3067\u3059\u3002",
  previewText: "\u8A66\u8074\u30C6\u30AD\u30B9\u30C8",
  previewTextPlaceholder: "\u5404\u30DC\u30A4\u30B9\u306B\u8AAD\u307E\u305B\u305F\u3044\u6587\u7AE0\u3092\u5165\u529B",
  previewTextHint: (n) => `\u4EFB\u610F\u3001\u6700\u5927 ${n} \u6587\u5B57\u3002\u7A7A\u6B04\u306E\u5834\u5408\u306F\u77ED\u3044\u65E2\u5B9A\u306E\u6587\u3092\u518D\u751F\u3057\u307E\u3059\u3002`,
  preview: "\u8A66\u8074",
  stop: "\u505C\u6B62",
  use: "\u4F7F\u7528",
  inUse: "\u4F7F\u7528\u4E2D",
  previewVoice: (title) => `\u300C${title}\u300D\u3092\u8A66\u8074`,
  stopVoice: (title) => `\u300C${title}\u300D\u3092\u505C\u6B62`,
  deleteVoice: (title) => `\u300C${title}\u300D\u3092\u524A\u9664`,
  favouriteVoice: (title) => `\u300C${title}\u300D\u3092\u304A\u6C17\u306B\u5165\u308A\u306B\u8FFD\u52A0`,
  unfavouriteVoice: (title) => `\u300C${title}\u300D\u3092\u304A\u6C17\u306B\u5165\u308A\u304B\u3089\u524A\u9664`,
  saveAsN: (n) => `\u5019\u88DC ${n} \u306E\u540D\u524D`,
  emptyFile: (name) => `${name} \u306F\u7A7A\u306E\u30D5\u30A1\u30A4\u30EB\u3067\u3059\u3002`,
  uses: (n) => `\u4F7F\u7528 ${compact(tag4, n)} ${plural(tag4, n, { other: "\u56DE" })}`,
  noVoices: "\u4E00\u81F4\u3059\u308B\u30DC\u30A4\u30B9\u304C\u3042\u308A\u307E\u305B\u3093",
  noFavourites: "\u304A\u6C17\u306B\u5165\u308A\u306F\u307E\u3060\u3042\u308A\u307E\u305B\u3093",
  noFavouritesHint: "\u30E9\u30A4\u30D6\u30E9\u30EA\u306E\u30DC\u30A4\u30B9\u306B\u661F\u3092\u4ED8\u3051\u308B\u3068\u3001\u3053\u3053\u306B\u4FDD\u5B58\u3055\u308C\u307E\u3059\u3002",
  prev: "\u524D\u3078",
  next: "\u6B21\u3078",
  pageOf: (page) => `${page} \u30DA\u30FC\u30B8`,
  usedVoice: (title, profile) => `${agentName4(profile)}\u306E\u30DC\u30A4\u30B9\u3092\u300C${title}\u300D\u306B\u8A2D\u5B9A\u3057\u307E\u3057\u305F\u3002`,
  useOtherProvider: (provider) => `\u73FE\u5728\u306E\u97F3\u58F0\u5408\u6210\u30D7\u30ED\u30D0\u30A4\u30C0\u30FC\u306F ${provider} \u3067\u3059\u3002\`hermes tools\` \u25B8 Text-to-Speech \u25B8 Fish Audio \u3067\u5207\u308A\u66FF\u3048\u3089\u308C\u307E\u3059\u3002`,
  useProviderByOperator: (provider) => `\u3053\u306E\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306E\u97F3\u58F0\u5408\u6210\u30D7\u30ED\u30D0\u30A4\u30C0\u30FC\uFF08${provider}\uFF09\u306F\u904B\u7528\u8005\u304C\u8A2D\u5B9A\u3057\u3066\u3044\u307E\u3059\u3002`,
  loadFailed: "\u30DC\u30A4\u30B9\u3092\u8AAD\u307F\u8FBC\u3081\u307E\u305B\u3093\u3067\u3057\u305F",
  retry: "\u518D\u8A66\u884C",
  mineEmpty: "\u30DC\u30A4\u30B9\u306F\u307E\u3060\u4F5C\u6210\u3055\u308C\u3066\u3044\u307E\u305B\u3093",
  mineEmptyHint: "\u300C\u4F5C\u6210\u300D\u3067\u81EA\u5206\u306E\u58F0\u3092\u30AF\u30ED\u30FC\u30F3\u3059\u308B\u304B\u3001\u65B0\u3057\u3044\u30DC\u30A4\u30B9\u3092\u30C7\u30B6\u30A4\u30F3\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  delete: "\u524A\u9664",
  editVoice: (title) => `${title}\u3092\u7DE8\u96C6`,
  editTitle: (title) => `\u300C${title}\u300D\u3092\u7DE8\u96C6`,
  voiceUpdated: (title) => `${title}\u3092\u66F4\u65B0\u3057\u307E\u3057\u305F`,
  descriptionTooLong: (n) => `\u4FDD\u5B58\u3059\u308B\u306B\u306F\u8AAC\u660E\u3092 ${n} \u6587\u5B57\u4EE5\u5185\u306B\u3057\u3066\u304F\u3060\u3055\u3044\u3002`,
  deleteTitle: (title) => `\u300C${title}\u300D\u3092\u524A\u9664\u3057\u307E\u3059\u304B\uFF1F`,
  deleteBody: "\u3053\u306E\u30DC\u30A4\u30B9\u306F Fish Audio \u30A2\u30AB\u30A6\u30F3\u30C8\u304B\u3089\u524A\u9664\u3055\u308C\u307E\u3059\u3002\u3053\u306E\u30DC\u30A4\u30B9\u3092\u4F7F\u7528\u3057\u3066\u3044\u308B\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306B\u306F\u3001\u5225\u306E\u30DC\u30A4\u30B9\u3092\u9078\u629E\u3059\u308B\u5FC5\u8981\u304C\u3042\u308A\u307E\u3059\u3002",
  deleteConfirmLabel: (title) => `\u78BA\u8A8D\u306E\u305F\u3081\u300C${title}\u300D\u3068\u5165\u529B`,
  cancel: "\u30AD\u30E3\u30F3\u30BB\u30EB",
  deleted: (title) => `\u300C${title}\u300D\u3092\u524A\u9664\u3057\u307E\u3057\u305F\u3002`,
  cloneTitle: "\u30DC\u30A4\u30B9\u3092\u30AF\u30ED\u30FC\u30F3",
  cloneBody: "\u540C\u3058\u8A71\u8005\u306E\u660E\u77AD\u306A\u9332\u97F3\u3092 1\uFF5E3 \u4EF6\u30A2\u30C3\u30D7\u30ED\u30FC\u30C9\u3057\u3066\u304F\u3060\u3055\u3044\uFF08MP3\u3001WAV\u3001OGG\u3001WebM\u3001FLAC\u3001MP4\u3002\u5404\u30D5\u30A1\u30A4\u30EB\u306F 10 MB \u4EE5\u4E0B\uFF09\u3002",
  chooseFiles: "\u97F3\u58F0\u30D5\u30A1\u30A4\u30EB\u3092\u9078\u629E",
  voiceTitle: "\u30DC\u30A4\u30B9\u540D",
  descriptionOptional: "\u8AAC\u660E\uFF08\u4EFB\u610F\uFF09",
  consent: "\u3053\u306E\u58F0\u3092\u30AF\u30ED\u30FC\u30F3\u3059\u308B\u8A31\u53EF\u3092\u8A71\u8005\u304B\u3089\u5F97\u3066\u3044\u307E\u3059\u3002",
  clone: "\u30DC\u30A4\u30B9\u3092\u30AF\u30ED\u30FC\u30F3",
  cloneBilled: "\u30AF\u30ED\u30FC\u30F3\u4F5C\u6210\u306F Fish Audio \u30A2\u30AB\u30A6\u30F3\u30C8\u306B\u8AB2\u91D1\u3055\u308C\u307E\u3059\u3002",
  uploading: (n, total, percent) => `\u30A2\u30C3\u30D7\u30ED\u30FC\u30C9\u4E2D ${n}/${total} \u4EF6 \xB7 ${percent}%`,
  cloning: "\u30DC\u30A4\u30B9\u3092\u4F5C\u6210\u4E2D\u2026",
  cloned: (title) => `\u300C${title}\u300D\u3092\u4F5C\u6210\u3057\u307E\u3057\u305F\u3002\u300C\u30DE\u30A4\u30DC\u30A4\u30B9\u300D\u3067\u78BA\u8A8D\u3067\u304D\u307E\u3059\u3002`,
  operatorCloned: (title) => `\u300C${title}\u300D\u3092\u4F5C\u6210\u3057\u307E\u3057\u305F\u3002\u30E9\u30A4\u30D6\u30E9\u30EA\u306E\u300C\u304A\u6C17\u306B\u5165\u308A\u300D\u3067\u78BA\u8A8D\u3067\u304D\u307E\u3059\u3002`,
  tooMany: "\u9078\u629E\u3067\u304D\u308B\u30D5\u30A1\u30A4\u30EB\u306F 3 \u4EF6\u307E\u3067\u3067\u3059\u3002",
  tooLarge: (name) => `${name} \u306F 10 MB \u3092\u8D85\u3048\u3066\u3044\u307E\u3059\u3002`,
  agentChangedNothingSent: "\u9078\u629E\u4E2D\u306E\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u304C\u5909\u66F4\u3055\u308C\u305F\u305F\u3081\u3001\u4F55\u3082\u9001\u4FE1\u3055\u308C\u307E\u305B\u3093\u3067\u3057\u305F\u3002",
  agentChanged: "\u9078\u629E\u4E2D\u306E\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u304C\u5909\u66F4\u3055\u308C\u305F\u305F\u3081\u3001\u30A2\u30C3\u30D7\u30ED\u30FC\u30C9\u3092\u505C\u6B62\u3057\u307E\u3057\u305F\u3002\u5225\u306E\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306B\u306F\u4F55\u3082\u9001\u4FE1\u3055\u308C\u3066\u3044\u307E\u305B\u3093\u3002",
  designTitle: "\u30DC\u30A4\u30B9\u3092\u30C7\u30B6\u30A4\u30F3",
  designBody: "\u5E0C\u671B\u3059\u308B\u58F0\u3092\u8AAC\u660E\u3057\u3066\u304F\u3060\u3055\u3044\u3002Fish Audio \u304C\u9078\u629E\u3067\u304D\u308B\u30DC\u30A4\u30B9\u5019\u88DC\u3092\u3044\u304F\u3064\u304B\u4F5C\u6210\u3057\u307E\u3059\u3002",
  designPlaceholder: "40 \u4EE3\u306E\u30A4\u30AE\u30EA\u30B9\u4EBA\u5973\u6027\u30CA\u30EC\u30FC\u30BF\u30FC\u3002\u6E29\u304B\u307F\u304C\u3042\u308A\u3001\u3086\u3063\u305F\u308A\u3068\u3057\u305F\u3001\u5C11\u3057\u304B\u3059\u308C\u305F\u58F0",
  design: "\u30DC\u30A4\u30B9\u3092\u30C7\u30B6\u30A4\u30F3",
  designing: "\u30C7\u30B6\u30A4\u30F3\u4E2D\u2026",
  designBilled: "\u30C7\u30B6\u30A4\u30F3\u306E\u305F\u3073\u306B Fish Audio \u30A2\u30AB\u30A6\u30F3\u30C8\u306B\u8AB2\u91D1\u3055\u308C\u307E\u3059\u3002",
  candidate: (n) => `\u5019\u88DC ${n}`,
  saveAs: "\u540D\u524D",
  save: "\u30DC\u30A4\u30B9\u3092\u4FDD\u5B58",
  saved: (title) => `\u300C${title}\u300D\u3092\u4FDD\u5B58\u3057\u307E\u3057\u305F\u3002\u300C\u30DE\u30A4\u30DC\u30A4\u30B9\u300D\u3067\u78BA\u8A8D\u3067\u304D\u307E\u3059\u3002`,
  operatorSaved: (title) => `\u300C${title}\u300D\u3092\u4FDD\u5B58\u3057\u307E\u3057\u305F\u3002\u30E9\u30A4\u30D6\u30E9\u30EA\u306E\u300C\u304A\u6C17\u306B\u5165\u308A\u300D\u3067\u78BA\u8A8D\u3067\u304D\u307E\u3059\u3002`,
  savedNameAdded: (name, title) => `\u4FDD\u5B58\u540D ${name} \u304C ${title} \u3092\u6307\u3059\u3088\u3046\u306B\u306A\u308A\u307E\u3057\u305F\u3002`,
  apiCredit: "API \u30AF\u30EC\u30B8\u30C3\u30C8",
  lowCredit: "\u6B8B\u9AD8\u304C\u5C11\u306A\u304F\u306A\u3063\u3066\u3044\u307E\u3059\u3002\u97F3\u58F0\u8FD4\u4FE1\u3092\u4F7F\u3044\u7D9A\u3051\u308B\u306B\u306F\u30C1\u30E3\u30FC\u30B8\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
  topUpsLine: (amount) => `\u7D2F\u8A08\u30C1\u30E3\u30FC\u30B8\u984D\uFF1A${usd(tag4, amount)}`,
  freeCredit: "\u5229\u7528\u53EF\u80FD\u306A\u7121\u6599\u30AF\u30EC\u30B8\u30C3\u30C8",
  plan: "\u30D7\u30E9\u30F3",
  planBalance: (balance, total) => `${number(tag4, total)} \u30AF\u30EC\u30B8\u30C3\u30C8\u4E2D\u3001\u6B8B\u308A ${number(tag4, balance)}`,
  renews: (date) => `\u66F4\u65B0\u65E5\uFF1A${date}`,
  periodEnds: (date) => `\u73FE\u5728\u306E\u671F\u9593\u306E\u7D42\u4E86\u65E5\uFF1A${date}`,
  noPlan: "\u30A2\u30D7\u30EA\u306E\u30D7\u30E9\u30F3\u306A\u3057",
  planUnavailable: "\u73FE\u5728\u3001\u30D7\u30E9\u30F3\u306E\u8A73\u7D30\u3092\u53D6\u5F97\u3067\u304D\u307E\u305B\u3093\u3002",
  creditsSeparate: "\u30A2\u30D7\u30EA\u306E\u30D7\u30E9\u30F3\u306E\u30AF\u30EC\u30B8\u30C3\u30C8\u3068 API \u30AF\u30EC\u30B8\u30C3\u30C8\u306F\u5225\u3067\u3059\u3002\u97F3\u58F0\u8FD4\u4FE1\u306B\u306F API \u30AF\u30EC\u30B8\u30C3\u30C8\u304C\u4F7F\u308F\u308C\u307E\u3059\u3002",
  topUp: "API \u30AF\u30EC\u30B8\u30C3\u30C8\u3092\u30C1\u30E3\u30FC\u30B8",
  plans: "\u30D7\u30E9\u30F3",
  apiKeys: "API \u30AD\u30FC",
  chip: (credit) => `Fish ${credit}`,
  chipTip: "Fish Audio API \u30AF\u30EC\u30B8\u30C3\u30C8",
  usd: (value) => usd(tag4, value),
  errors: {
    credential: (url) => `\u6709\u52B9\u306A Fish Audio API \u30AD\u30FC\u3092\u8A2D\u5B9A\u3057\u3066\u304F\u3060\u3055\u3044\uFF1A${url}`,
    credentialAccess: (url) => `Fish Audio API \u30AD\u30FC\u3068\u30A2\u30AF\u30BB\u30B9\u6A29\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\uFF1A${url}`,
    quota: (url) => `Fish Audio API \u30AF\u30EC\u30B8\u30C3\u30C8\u3092\u30C1\u30E3\u30FC\u30B8\u3057\u3066\u304F\u3060\u3055\u3044\uFF1A${url}\u3002\u30A2\u30D7\u30EA\u306E\u30D7\u30E9\u30F3\u3068 API \u306E\u30AF\u30EC\u30B8\u30C3\u30C8\u306F\u5225\u3067\u3059\u3002`,
    rate_limit: `Fish Audio \u306E\u540C\u6642\u30EA\u30AF\u30A8\u30B9\u30C8\u6570\u306E\u4E0A\u9650\u306B\u9054\u3057\u307E\u3057\u305F\u3002\u7D2F\u8A08\u30C1\u30E3\u30FC\u30B8\u984D\u304C $100 \u672A\u6E80\u306A\u3089 5 \u4EF6\u3001$100 \u4EE5\u4E0A\u306A\u3089 15 \u4EF6\u3001$1k \u4EE5\u4E0A\u306A\u3089 50 \u4EF6\u3067\u3059\u3002\u6642\u9593\u3092\u304A\u3044\u3066\u518D\u8A66\u884C\u3057\u3066\u304F\u3060\u3055\u3044\u3002`,
    availability: `Fish Audio \u3092\u5229\u7528\u3067\u304D\u307E\u305B\u3093\u3002\u6642\u9593\u3092\u304A\u3044\u3066\u518D\u8A66\u884C\u3057\u3066\u304F\u3060\u3055\u3044\u3002`,
    invalid_request: `Fish Audio \u304C\u97F3\u58F0\u5408\u6210\u30EA\u30AF\u30A8\u30B9\u30C8\u3092\u62D2\u5426\u3057\u307E\u3057\u305F\u3002\u30DC\u30A4\u30B9\u3068\u8A2D\u5B9A\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002`,
    not_found: `\u6307\u5B9A\u3055\u308C\u305F\u30DC\u30A4\u30B9\u307E\u305F\u306F\u30E2\u30C7\u30EB\u304C Fish Audio \u306B\u898B\u3064\u304B\u308A\u307E\u305B\u3093\u3002`,
    too_large: `Fish Audio \u3078\u306E\u30EA\u30AF\u30A8\u30B9\u30C8\u304C\u5927\u304D\u3059\u304E\u307E\u3059\u3002\u30C6\u30AD\u30B9\u30C8\u3084\u53C2\u7167\u97F3\u58F0\u3092\u77ED\u304F\u3057\u3066\u304F\u3060\u3055\u3044\u3002`,
    unsupported_media: `Fish Audio \u306F\u3053\u306E\u97F3\u58F0\u5F62\u5F0F\u306B\u5BFE\u5FDC\u3057\u3066\u3044\u307E\u305B\u3093\u3002`,
    voice_not_found: (url) => `\u30DC\u30A4\u30B9 ID \u304C\u898B\u3064\u304B\u3089\u306A\u3044\u304B\u3001\u5225\u306E\u30A2\u30AB\u30A6\u30F3\u30C8\u306E\u975E\u516C\u958B\u30DC\u30A4\u30B9\u3067\u3059\u3002\u30DC\u30A4\u30B9\u4E00\u89A7\uFF1A${url}\u3002`,
    credentialOperator: `\u97F3\u58F0\u30B5\u30FC\u30D3\u30B9\u306E\u8A8D\u8A3C\u60C5\u5831\u304C\u62D2\u5426\u3055\u308C\u307E\u3057\u305F\u3002\u3053\u306E\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306E\u904B\u7528\u8005\u306B\u9023\u7D61\u3057\u3066\u304F\u3060\u3055\u3044\u3002`,
    quotaOperator: `\u97F3\u58F0\u30B5\u30FC\u30D3\u30B9\u306E\u30AF\u30EC\u30B8\u30C3\u30C8\u304C\u4E0D\u8DB3\u3057\u3066\u3044\u307E\u3059\u3002\u3053\u306E\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306E\u904B\u7528\u8005\u306B\u9023\u7D61\u3057\u3066\u304F\u3060\u3055\u3044\u3002`,
    rateLimitOperator: `\u97F3\u58F0\u30B5\u30FC\u30D3\u30B9\u304C\u6DF7\u307F\u5408\u3063\u3066\u3044\u307E\u3059\u3002\u5C11\u3057\u5F85\u3063\u3066\u518D\u8A66\u884C\u3057\u3066\u304F\u3060\u3055\u3044\u3002`,
    error: `\u554F\u984C\u304C\u767A\u751F\u3057\u307E\u3057\u305F`,
    badChunkSize: `\u30B2\u30FC\u30C8\u30A6\u30A7\u30A4\u304B\u3089\u7121\u52B9\u306A\u30A2\u30C3\u30D7\u30ED\u30FC\u30C9\u30C1\u30E3\u30F3\u30AF\u30B5\u30A4\u30BA\u304C\u8FD4\u3055\u308C\u307E\u3057\u305F\u3002`,
    code: (code) => `\u30B3\u30FC\u30C9\uFF1A${code}\u3002`,
    freeEnded: "\u6B8B\u9AD8\u304C 0 \u30C9\u30EB\u306E\u5834\u5408\u306F s3-pro-free \u3092\u4F7F\u7528\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    paidModel: (url) => `s3-pro \u306B\u5207\u308A\u66FF\u3048\u3066\u30C1\u30E3\u30FC\u30B8\u3057\u3066\u304F\u3060\u3055\u3044\uFF1A${url}`,
    requestId: (id) => `\uFF08\u30EA\u30AF\u30A8\u30B9\u30C8 ID\uFF1A${id}\uFF09`,
    fishTrace: (id) => `\uFF08Fish \u30C8\u30EC\u30FC\u30B9\uFF1A${id}\uFF09`
  },
  refusals: {
    no_key: `\u3053\u306E\u30D7\u30ED\u30D5\u30A1\u30A4\u30EB\u306E Fish Audio \u306F\u672A\u8A2D\u5B9A\u3067\u3059\u3002\u8A2D\u5B9A \u25B8 \u30D7\u30E9\u30B0\u30A4\u30F3 \u25B8 Fish Audio \u25B8 \u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u8A2D\u5B9A\uFF08\u65E7\u30D0\u30FC\u30B8\u30E7\u30F3\u3067\u306F \u30B9\u30AD\u30EB\u3068\u30C4\u30FC\u30EB \u25B8 \u30D7\u30E9\u30B0\u30A4\u30F3 \u306E fish-audio \u306E\u884C\u306E\u6B6F\u8ECA\u30A2\u30A4\u30B3\u30F3\uFF09\u306B\u30AD\u30FC\u3092\u8FFD\u52A0\u3059\u308B\u304B\u3001Hermes \u304C\u52D5\u4F5C\u3059\u308B\u30DE\u30B7\u30F3\u3067 \`hermes fish login\` \u3092\u5B9F\u884C\u3057\u3066\u304F\u3060\u3055\u3044\u3002`,
    no_keyOperator: `\u3053\u306E\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306E\u904B\u7528\u8005\u306B Fish Audio \u306E\u8A2D\u5B9A\u3092\u5B8C\u4E86\u3059\u308B\u3088\u3046\u4F9D\u983C\u3057\u3066\u304F\u3060\u3055\u3044\u3002`,
    not_owner: `\u524A\u9664\u3067\u304D\u308B\u306E\u306F\u3001\u3054\u81EA\u8EAB\u306E Fish Audio \u30A2\u30AB\u30A6\u30F3\u30C8\u3067\u4F5C\u6210\u3057\u305F\u30DC\u30A4\u30B9\u3060\u3051\u3067\u3059\u3002`,
    gone: `\u30A2\u30C3\u30D7\u30ED\u30FC\u30C9\u304C\u5229\u7528\u3067\u304D\u306A\u304F\u306A\u308A\u307E\u3057\u305F\u3002\u30D5\u30A1\u30A4\u30EB\u3092\u8FFD\u52A0\u3057\u76F4\u3057\u3066\u304F\u3060\u3055\u3044\u3002`,
    bad_upload_id: `\u30A2\u30C3\u30D7\u30ED\u30FC\u30C9 ID \u304C\u7121\u52B9\u3067\u3059\u3002`,
    consent: `\u3053\u306E\u58F0\u3092\u30AF\u30ED\u30FC\u30F3\u3059\u308B\u8A31\u53EF\u3092\u8A71\u8005\u304B\u3089\u5F97\u3066\u3044\u308B\u3053\u3068\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002`,
    managed: `\u3053\u306E\u8A2D\u5B9A\u306F\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306E\u904B\u7528\u8005\u304C\u7BA1\u7406\u3057\u3066\u3044\u307E\u3059\u3002`,
    io_error: `\u30D7\u30E9\u30B0\u30A4\u30F3\u306E\u30A2\u30C3\u30D7\u30ED\u30FC\u30C9\u30D5\u30A9\u30EB\u30C0\u30FC\u304C\u901A\u5E38\u306E\u30D5\u30A9\u30EB\u30C0\u30FC\u3067\u306F\u3042\u308A\u307E\u305B\u3093\u3002`,
    chunk_too_large: `\u30A2\u30C3\u30D7\u30ED\u30FC\u30C9\u30C1\u30E3\u30F3\u30AF\u304C\u5927\u304D\u3059\u304E\u307E\u3059\u3002`,
    offset: `\u30AA\u30D5\u30BB\u30C3\u30C8\u304C\u30A2\u30C3\u30D7\u30ED\u30FC\u30C9\u6E08\u307F\u306E\u30D0\u30A4\u30C8\u6570\u3068\u4E00\u81F4\u3057\u307E\u305B\u3093\u3002`,
    size_mismatch: `\u30B5\u30F3\u30D7\u30EB\u306E\u30A2\u30C3\u30D7\u30ED\u30FC\u30C9\u304C\u5B8C\u4E86\u3057\u3066\u3044\u307E\u305B\u3093\u3002\u8FFD\u52A0\u3057\u76F4\u3057\u3066\u304F\u3060\u3055\u3044\u3002`,
    limit: `\u30D7\u30ED\u30D5\u30A1\u30A4\u30EB\u3054\u3068\u306B\u4FDD\u5B58\u3067\u304D\u308B\u30DC\u30A4\u30B9\u540D\u306F 50 \u4EF6\u307E\u3067\u3067\u3059\u3002`
  },
  settings: {
    restart: "Fish Audio \u306E\u66F4\u65B0\u3092\u5B8C\u4E86\u3059\u308B\u306B\u306F\u3001\u3053\u306E\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306E\u30B2\u30FC\u30C8\u30A6\u30A7\u30A4\u3092\u518D\u8D77\u52D5\u3057\u3066\u304F\u3060\u3055\u3044\u3002",
    voicesPage: "\u30DC\u30A4\u30B9\u30DA\u30FC\u30B8",
    voiceSection: "\u30DC\u30A4\u30B9",
    currentVoice: "\u73FE\u5728\u306E\u30DC\u30A4\u30B9",
    defaultVoice: "Fish \u306E\u65E2\u5B9A\u306E\u30DC\u30A4\u30B9",
    change: "\u5909\u66F4",
    reset: "\u30EA\u30BB\u30C3\u30C8",
    resetDone: "\u30DC\u30A4\u30B9\u3092 Fish \u306E\u65E2\u5B9A\u306B\u623B\u3057\u307E\u3057\u305F",
    modelSection: "\u97F3\u58F0\u30E2\u30C7\u30EB",
    model: "\u30E2\u30C7\u30EB",
    modelHint: "\u3053\u306E\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306E\u97F3\u58F0\u8FD4\u4FE1\u306B\u4F7F\u308F\u308C\u307E\u3059\u3002",
    defaultModel: "Fish \u306E\u65E2\u5B9A",
    modelSaved: "\u97F3\u58F0\u30E2\u30C7\u30EB\u3092\u4FDD\u5B58\u3057\u307E\u3057\u305F",
    readingSpeed: "\u8AAD\u307F\u4E0A\u3052\u901F\u5EA6",
    saveSpeed: "\u901F\u5EA6\u3092\u4FDD\u5B58",
    resetSpeed: "\u8AAD\u307F\u4E0A\u3052\u901F\u5EA6\u3092\u30EA\u30BB\u30C3\u30C8",
    speedSaved: "\u8AAD\u307F\u4E0A\u3052\u901F\u5EA6\u3092\u4FDD\u5B58\u3057\u307E\u3057\u305F",
    namesSection: "\u30DC\u30A4\u30B9\u540D",
    namesHint: "\u30DC\u30A4\u30B9 ID \u3092\u5165\u529B\u3059\u308B\u5834\u6240\u306A\u3089\u3069\u3053\u3067\u3082\u3001\u3069\u306E\u6587\u5B57\u4F53\u7CFB\u306E\u540D\u524D\u3082\u4F7F\u3048\u307E\u3059\u3002\u4F8B\uFF1A/fish use \u732B",
    noNames: "\u307E\u3060\u540D\u524D\u306F\u3042\u308A\u307E\u305B\u3093",
    addName: "\u540D\u524D\u3092\u8FFD\u52A0",
    name: "\u540D\u524D",
    voice: "\u30DC\u30A4\u30B9",
    voicePlaceholder: "\u30DC\u30A4\u30B9 ID \u307E\u305F\u306F\u4FDD\u5B58\u3057\u305F\u540D\u524D",
    add: "\u8FFD\u52A0",
    removeAlias: (name) => `${name} \u3092\u524A\u9664`,
    remove: "\u524A\u9664",
    added: (name) => `${name} \u3092\u4FDD\u5B58\u3057\u307E\u3057\u305F`,
    updated: (name) => `${name} \u3092\u66F4\u65B0\u3057\u307E\u3057\u305F`,
    removed: (name) => `${name} \u3092\u524A\u9664\u3057\u307E\u3057\u305F`,
    badName: "\u4EFB\u610F\u306E\u6587\u5B57\u4F53\u7CFB\u306E\u6587\u5B57\u3067\u59CB\u307E\u308B 1\u301C32 \u6587\u5B57\u306E\u540D\u524D\u3092\u4F7F\u3063\u3066\u304F\u3060\u3055\u3044\u3002\u6587\u5B57\u3001\u6570\u5B57\u3001\u7D50\u5408\u8A18\u53F7\u3001-\u3001_ \u304C\u4F7F\u3048\u307E\u3059\u3002\u30DC\u30A4\u30B9 ID \u3068 add\u3001remove\u3001list\u3001current\u3001default \u306F\u4F7F\u3048\u307E\u305B\u3093\u3002",
    linksSection: "\u30EA\u30F3\u30AF",
    fishAccount: "Fish Audio \u30A2\u30AB\u30A6\u30F3\u30C8",
    agentSettingsNote: "API \u30AD\u30FC\u3001\u30B5\u30FC\u30D0\u30FC\u30A2\u30C9\u30EC\u30B9\u3001\u30B9\u30C8\u30EA\u30FC\u30DF\u30F3\u30B0\u3001\u8EE2\u9001\u65B9\u5F0F\u306F\u300C\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u8A2D\u5B9A\u300D\u306B\u3042\u308A\u307E\u3059\u3002",
    managed: "\u3053\u306E\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u306E\u904B\u7528\u8005\u304C\u8A2D\u5B9A\u3057\u3066\u3044\u307E\u3059",
    loadFailed: "\u8A2D\u5B9A\u3092\u8AAD\u307F\u8FBC\u3081\u307E\u305B\u3093\u3067\u3057\u305F",
    agentChangedAfterSend: (profile) => `\u5FDC\u7B54\u304C\u5C4A\u304F\u524D\u306B\u9078\u629E\u4E2D\u306E\u30A8\u30FC\u30B8\u30A7\u30F3\u30C8\u304C\u5909\u66F4\u3055\u308C\u307E\u3057\u305F\u3002\u5909\u66F4\u306F${agentName4(profile)}\u306B\u9069\u7528\u3055\u308C\u3066\u3044\u307E\u3059\u3002`
  }
};

// src/desktop/locales/ar.ts
var isolate = (value) => `\u2068${value}\u2069`;
var tag5 = "ar";
var money = (value) => usd(tag5, value).replace("US$", isolate("US$"));
var agentName5 = (profile) => profile && profile !== "default" ? profile : ar.thisAgent;
var ar = {
  thisAgent: "\u0647\u0630\u0627 \u0627\u0644\u0648\u0643\u064A\u0644",
  title: "\u0627\u0644\u0623\u0635\u0648\u0627\u062A",
  navLabel: "\u0627\u0644\u0623\u0635\u0648\u0627\u062A",
  paletteVoices: "Fish Audio: \u0627\u0644\u0623\u0635\u0648\u0627\u062A",
  paletteAccount: "Fish Audio: \u0627\u0644\u062D\u0633\u0627\u0628",
  poweredBy: "Fish Audio",
  paletteSetup: "Fish Audio \xB7 \u0627\u0644\u0625\u0639\u062F\u0627\u062F",
  voiceSettings: "\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0635\u0648\u062A",
  speech: "\u0627\u0644\u0646\u0637\u0642",
  dictation: "\u0627\u0644\u0625\u0645\u0644\u0627\u0621",
  conversation: "\u0627\u0644\u0645\u062D\u0627\u062F\u062B\u0629",
  auto: "\u062A\u0644\u0642\u0627\u0626\u064A",
  disabled: "\u0645\u062A\u0648\u0642\u0641",
  chained: "\u0645\u062A\u0633\u0644\u0633\u0644",
  hermesVoice: "\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0635\u0648\u062A Hermes",
  afterVerification: "\u0628\u0639\u062F \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0645\u0641\u062A\u0627\u062D API",
  replacesProvider: (provider) => `\u0628\u062F\u0644\u0627\u064B \u0645\u0646 ${isolate(provider)}`,
  selectSpeech: "\u0627\u0633\u062A\u062E\u062F\u0627\u0645 Fish \u0644\u0644\u0646\u0637\u0642",
  selectDictation: "\u0627\u0633\u062A\u062E\u062F\u0627\u0645 Fish \u0644\u0644\u0625\u0645\u0644\u0627\u0621",
  speechEnabled: "\u064A\u0642\u0631\u0623 Fish Audio \u0627\u0644\u0631\u062F\u0648\u062F \u0627\u0644\u0622\u0646.",
  dictationEnabled: "\u064A\u0646\u0633\u062E Fish Audio \u0627\u0644\u0625\u0645\u0644\u0627\u0621 \u0627\u0644\u0622\u0646.",
  replaceSpeech: (provider, profile) => `\u0647\u0644 \u062A\u0631\u064A\u062F \u062A\u0628\u062F\u064A\u0644 \u062E\u062F\u0645\u0629 \u0627\u0644\u0646\u0637\u0642 \u0645\u0646 ${isolate(provider)} \u0625\u0644\u0649 Fish Audio \u0644\u0644\u0648\u0643\u064A\u0644 ${isolate(profile)}\u061F`,
  replaceDictation: (provider, profile) => `\u0647\u0644 \u062A\u0631\u064A\u062F \u062A\u0628\u062F\u064A\u0644 \u062E\u062F\u0645\u0629 \u0627\u0644\u0625\u0645\u0644\u0627\u0621 \u0645\u0646 ${isolate(provider)} \u0625\u0644\u0649 Fish Audio \u0644\u0644\u0648\u0643\u064A\u0644 ${isolate(profile)}\u061F`,
  providerCost: "\u0633\u064A\u064F\u0631\u0633\u0644 \u0627\u0644\u0645\u062D\u062A\u0648\u0649 \u0627\u0644\u0644\u0627\u062D\u0642 \u0625\u0644\u0649 Fish Audio \u0648\u0642\u062F \u062A\u064F\u0641\u0631\u0636 \u0631\u0633\u0648\u0645.",
  confirm: "\u062A\u0623\u0643\u064A\u062F",
  providerChanged: "\u062A\u063A\u064A\u0651\u0631\u062A \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A. \u0631\u0627\u062C\u0639 \u0645\u0632\u0648\u0651\u062F\u064A \u0627\u0644\u062E\u062F\u0645\u0629 \u0648\u062D\u0627\u0648\u0644 \u0645\u062C\u062F\u062F\u064B\u0627.",
  liveVoiceHint: (name) => `\u064A\u0633\u062A\u062E\u062F\u0645 ${name} \u0635\u0648\u062A\u0647 \u0627\u0644\u062E\u0627\u0635. \u0627\u062E\u062A\u0631 \u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u0645\u062A\u0633\u0644\u0633\u0644 \u0641\u064A \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0635\u0648\u062A Hermes \u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0647\u0630\u0647 \u0627\u0644\u062E\u062F\u0645\u0627\u062A \u0641\u064A \u0627\u0644\u0645\u062D\u0627\u062F\u062B\u0629.`,
  autoVoiceHint: "\u064A\u0633\u062A\u062E\u062F\u0645 \u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u062A\u0644\u0642\u0627\u0626\u064A GPT-Live \u0623\u0648 Grok \u0623\u0648 Gemini \u0628\u0635\u0648\u062A\u0647 \u0627\u0644\u062E\u0627\u0635 \u0639\u0646\u062F \u0625\u0639\u062F\u0627\u062F \u0623\u062D\u062F\u0647\u0627. \u0627\u062E\u062A\u0631 \u0627\u0644\u0648\u0636\u0639 \u0627\u0644\u0645\u062A\u0633\u0644\u0633\u0644 \u0641\u064A \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0635\u0648\u062A Hermes \u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0647\u0630\u0647 \u0627\u0644\u062E\u062F\u0645\u0627\u062A \u0641\u064A \u0627\u0644\u0645\u062D\u0627\u062F\u062B\u0629.",
  switchAgent: "\u0644\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0623\u0635\u0648\u0627\u062A\u060C \u0627\u062E\u062A\u0631 \u0627\u0644\u0648\u0643\u064A\u0644 \u0648\u0627\u0644\u062C\u0647\u0627\u0632 \u0646\u0641\u0633\u064A\u0647\u0645\u0627 \u0641\u064A \u0627\u0644\u0645\u062D\u0627\u062F\u062B\u0629 \u0648\u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u062C\u0627\u0646\u0628\u064A.",
  savedForFish: "\u0645\u062D\u0641\u0648\u0638 \u0644\u0640 Fish",
  savedVoice: (title) => `\u062D\u064F\u0641\u0638 ${isolate(title)} \u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645\u0647 \u0645\u0639 Fish Audio.`,
  switchSpeech: (provider) => `\u0645\u0627 \u0632\u0627\u0644 ${isolate(provider)} \u064A\u0642\u0631\u0623 \u0627\u0644\u0631\u062F\u0648\u062F.`,
  replay: "\u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u062A\u0634\u063A\u064A\u0644",
  replayVoice: (title) => `\u0625\u0639\u0627\u062F\u0629 \u062A\u0634\u063A\u064A\u0644 ${isolate(title)} \u0645\u0646 \u0627\u0644\u0630\u0627\u0643\u0631\u0629 \u0627\u0644\u0645\u0624\u0642\u062A\u0629`,
  playbackFailed: "\u062A\u0639\u0630\u0631 \u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u0639\u064A\u0646\u0629. \u062A\u062D\u0642\u0651\u0642 \u0645\u0646 \u0645\u062E\u0631\u062C \u0627\u0644\u0635\u0648\u062A \u0648\u062D\u0627\u0648\u0644 \u0645\u062C\u062F\u062F\u064B\u0627.",
  designExpired: "\u0627\u0646\u062A\u0647\u062A \u0635\u0644\u0627\u062D\u064A\u0629 \u0623\u062D\u062F \u0627\u0644\u062A\u0635\u0627\u0645\u064A\u0645. \u064A\u0645\u0643\u0646\u0643 \u0625\u0646\u0634\u0627\u0621 \u0623\u0635\u0648\u0627\u062A \u0645\u0631\u0634\u062D\u0629 \u062C\u062F\u064A\u062F\u0629.",
  checkPlugin: "\u062A\u0623\u0643\u0651\u062F \u0645\u0646 \u062A\u062B\u0628\u064A\u062A Fish Audio \u0648\u062A\u0641\u0639\u064A\u0644\u0647 \u0644\u0647\u0630\u0627 \u0627\u0644\u0648\u0643\u064A\u0644. \u0625\u0630\u0627 \u0641\u0639\u0651\u0644\u062A\u0647 \u0644\u0644\u062A\u0648 \u0641\u062D\u0627\u0648\u0644 \u0645\u062C\u062F\u062F\u064B\u0627 \u0642\u0628\u0644 \u0625\u0639\u0627\u062F\u0629 \u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u0628\u0648\u0627\u0628\u0629.",
  forAgent: (profile) => profile && profile !== "default" ? `\u0644\u0644\u0648\u0643\u064A\u0644 ${isolate(profile)}` : "\u0644\u0647\u0630\u0627 \u0627\u0644\u0648\u0643\u064A\u0644",
  tabs: { library: "\u0627\u0644\u0645\u0643\u062A\u0628\u0629", mine: "\u0623\u0635\u0648\u0627\u062A\u064A", create: "\u0625\u0646\u0634\u0627\u0621", account: "\u0627\u0644\u062D\u0633\u0627\u0628" },
  operatorOnboardTitle: "\u0644\u0645 \u064A\u062A\u0645 \u0625\u0639\u062F\u0627\u062F \u0627\u0644\u0635\u0648\u062A \u0644\u0647\u0630\u0627 \u0627\u0644\u0648\u0643\u064A\u0644 \u0628\u0639\u062F",
  operatorOnboardBody: "\u0627\u0637\u0644\u0628 \u0645\u0646 \u0645\u0634\u063A\u0651\u0644 \u0647\u0630\u0627 \u0627\u0644\u0648\u0643\u064A\u0644 \u0625\u0643\u0645\u0627\u0644 \u0625\u0639\u062F\u0627\u062F Fish Audio.",
  operatorBilledNote: "\u062A\u0634\u063A\u0651\u0644 \u0627\u0644\u0645\u0639\u0627\u064A\u0646\u0629 \u0639\u064A\u0646\u0629 \u0642\u0635\u064A\u0631\u0629.",
  operatorCloneBilled: "\u064A\u0646\u0634\u0626 \u0627\u0644\u0627\u0633\u062A\u0646\u0633\u0627\u062E \u0635\u0648\u062A\u064B\u0627 \u062C\u062F\u064A\u062F\u064B\u0627 \u0644\u0647\u0630\u0627 \u0627\u0644\u0648\u0643\u064A\u0644.",
  operatorDesignBilled: "\u064A\u0646\u0634\u0626 \u0643\u0644 \u062A\u0635\u0645\u064A\u0645 \u0623\u0635\u0648\u0627\u062A\u064B\u0627 \u0645\u0631\u0634\u062D\u0629 \u062C\u062F\u064A\u062F\u0629.",
  onboardTitle: "\u0627\u0631\u0628\u0637 \u062D\u0633\u0627\u0628\u0643 \u0641\u064A Fish Audio",
  onboardBody: (profile) => `\u062A\u062D\u062A\u0627\u062C \u0627\u0644\u0623\u0635\u0648\u0627\u062A \u0625\u0644\u0649 \u0645\u0641\u062A\u0627\u062D API \u0644\u0640 Fish Audio \u0644\u062F\u0649 ${isolate(agentName5(profile))}.`,
  onboardFreeModel: "\u064A\u0645\u0643\u0646 \u0644\u0644\u062D\u0633\u0627\u0628\u0627\u062A \u0627\u0644\u062C\u062F\u064A\u062F\u0629 \u0627\u0644\u0628\u062F\u0621 \u0628\u0627\u0644\u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0645\u062C\u0627\u0646\u064A s3-pro-free \u0636\u0645\u0646 \u062D\u062F\u0648\u062F \u0627\u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0627\u0644\u0639\u0627\u062F\u0644.",
  onboardStep1: "\u0623\u0646\u0634\u0626 \u0645\u0641\u062A\u0627\u062D API \u0645\u062C\u0627\u0646\u064A\u064B\u0627 \u0639\u0644\u0649 fish.audio",
  onboardAgentKey: "\u0627\u062E\u062A\u0631 \xAB\u0625\u062F\u062E\u0627\u0644 \u0645\u0641\u062A\u0627\u062D API\xBB\u060C \u0648\u0627\u0644\u0635\u0642 \u0627\u0644\u0645\u0641\u062A\u0627\u062D \u0641\u064A \u0625\u0639\u062F\u0627\u062F\u0627\u062A Fish Audio \u0644\u0647\u0630\u0627 \u0627\u0644\u0648\u0643\u064A\u0644 \u062B\u0645 \u0627\u062D\u0641\u0638\u0647.",
  onboardStep2: "\u0627\u062E\u062A\u0631 \xAB\u0625\u062F\u062E\u0627\u0644 \u0645\u0641\u062A\u0627\u062D API\xBB\u060C \u0648\u0627\u0644\u0635\u0642 \u0627\u0644\u0645\u0641\u062A\u0627\u062D \u0641\u064A \u062D\u0642\u0644 Fish Audio API key \u0636\u0645\u0646 \xAB\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0648\u0643\u064A\u0644\xBB \u062B\u0645 \u0627\u062D\u0641\u0638\u0647. \u0644\u0627 \u062A\u062D\u062A\u0648\u064A \u0625\u0635\u062F\u0627\u0631\u0627\u062A Desktop \u0627\u0644\u0623\u0642\u062F\u0645 \u0639\u0644\u0649 \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u25C2 \u0627\u0644\u0625\u0636\u0627\u0641\u0627\u062A: \u0627\u0633\u062A\u062E\u062F\u0645 \u0641\u064A\u0647\u0627 \u0631\u0645\u0632 \u0627\u0644\u062A\u0631\u0633 \u0641\u064A \u0635\u0641 fish-audio \u0636\u0645\u0646 \u0627\u0644\u0645\u0647\u0627\u0631\u0627\u062A \u25C2 \u0627\u0644\u0625\u0636\u0627\u0641\u0627\u062A.",
  getKey: "\u0627\u0644\u062D\u0635\u0648\u0644 \u0639\u0644\u0649 \u0645\u0641\u062A\u0627\u062D API",
  enterKey: "\u0625\u062F\u062E\u0627\u0644 \u0645\u0641\u062A\u0627\u062D API",
  openPlugins: "\u0641\u062A\u062D \u0627\u0644\u0625\u0636\u0627\u0641\u0627\u062A",
  checkAgain: "\u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u062C\u062F\u062F\u064B\u0627",
  unreachable: (profile) => `\u062A\u0639\u0630\u0631 \u0627\u0644\u0648\u0635\u0648\u0644 \u0625\u0644\u0649 Fish Audio \u0644\u062F\u0649 ${isolate(agentName5(profile))}`,
  search: "\u0627\u0644\u0628\u062D\u062B \u0639\u0646 \u0623\u0635\u0648\u0627\u062A",
  language: "\u0627\u0644\u0644\u063A\u0629",
  anyLanguage: "\u0623\u064A \u0644\u063A\u0629",
  languages: {
    en: "\u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A\u0629",
    zh: "\u0627\u0644\u0635\u064A\u0646\u064A\u0629",
    ja: "\u0627\u0644\u064A\u0627\u0628\u0627\u0646\u064A\u0629",
    ko: "\u0627\u0644\u0643\u0648\u0631\u064A\u0629",
    es: "\u0627\u0644\u0625\u0633\u0628\u0627\u0646\u064A\u0629",
    fr: "\u0627\u0644\u0641\u0631\u0646\u0633\u064A\u0629",
    de: "\u0627\u0644\u0623\u0644\u0645\u0627\u0646\u064A\u0629",
    it: "\u0627\u0644\u0625\u064A\u0637\u0627\u0644\u064A\u0629",
    pt: "\u0627\u0644\u0628\u0631\u062A\u063A\u0627\u0644\u064A\u0629",
    ru: "\u0627\u0644\u0631\u0648\u0633\u064A\u0629",
    ar: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629",
    nl: "\u0627\u0644\u0647\u0648\u0644\u0646\u062F\u064A\u0629",
    pl: "\u0627\u0644\u0628\u0648\u0644\u0646\u062F\u064A\u0629"
  },
  favouritesOnly: "\u0627\u0644\u0645\u0641\u0636\u0644\u0629",
  billedNote: "\u062A\u064F\u062D\u062A\u0633\u0628 \u062A\u0643\u0644\u0641\u0629 \u0639\u0646\u062F \u0625\u0646\u0634\u0627\u0621 \u0639\u064A\u0646\u0629 \u0644\u0644\u0645\u0639\u0627\u064A\u0646\u0629. \u0625\u0639\u0627\u062F\u0629 \u062A\u0634\u063A\u064A\u0644 \u0627\u0644\u0639\u064A\u0646\u0629 \u0627\u0644\u0645\u062D\u0641\u0648\u0638\u0629 \u0645\u0624\u0642\u062A\u064B\u0627 \u0645\u062C\u0627\u0646\u064A\u0629.",
  previewText: "\u0646\u0635 \u0627\u0644\u0645\u0639\u0627\u064A\u0646\u0629",
  previewTextPlaceholder: "\u0627\u0643\u062A\u0628 \u0646\u0635\u064B\u0627 \u0644\u062A\u0633\u0645\u0639 \u0643\u0644 \u0635\u0648\u062A \u064A\u0642\u0631\u0624\u0647",
  previewTextHint: (n) => `\u0627\u062E\u062A\u064A\u0627\u0631\u064A\u060C \u062D\u062A\u0649 ${isolate(n)} \u062D\u0631\u0641\u061B \u0625\u0630\u0627 \u062A\u064F\u0631\u0643 \u0641\u0627\u0631\u063A\u064B\u0627 \u062A\u064F\u0634\u063A\u064E\u0651\u0644 \u062C\u0645\u0644\u0629 \u0642\u0635\u064A\u0631\u0629 \u0627\u0641\u062A\u0631\u0627\u0636\u064A\u0629.`,
  preview: "\u0645\u0639\u0627\u064A\u0646\u0629",
  stop: "\u0625\u064A\u0642\u0627\u0641",
  use: "\u0627\u0633\u062A\u062E\u062F\u0627\u0645",
  inUse: "\u0642\u064A\u062F \u0627\u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645",
  previewVoice: (title) => `\u0645\u0639\u0627\u064A\u0646\u0629 ${isolate(title)}`,
  stopVoice: (title) => `\u0625\u064A\u0642\u0627\u0641 ${isolate(title)}`,
  deleteVoice: (title) => `\u062D\u0630\u0641 ${isolate(title)}`,
  favouriteVoice: (title) => `\u0625\u0636\u0627\u0641\u0629 ${isolate(title)} \u0625\u0644\u0649 \u0627\u0644\u0645\u0641\u0636\u0644\u0629`,
  unfavouriteVoice: (title) => `\u0625\u0632\u0627\u0644\u0629 ${isolate(title)} \u0645\u0646 \u0627\u0644\u0645\u0641\u0636\u0644\u0629`,
  saveAsN: (n) => `\u0627\u0633\u0645 \u0627\u0644\u0645\u0631\u0634\u062D ${isolate(n)}`,
  emptyFile: (name) => `\u0627\u0644\u0645\u0644\u0641 ${isolate(name)} \u0641\u0627\u0631\u063A.`,
  uses: (n) => `${isolate(compact(tag5, n))} ${plural(tag5, n, { zero: "\u0627\u0633\u062A\u062E\u062F\u0627\u0645", one: "\u0627\u0633\u062A\u062E\u062F\u0627\u0645", two: "\u0627\u0633\u062A\u062E\u062F\u0627\u0645\u0627\u0646", few: "\u0627\u0633\u062A\u062E\u062F\u0627\u0645\u0627\u062A", many: "\u0627\u0633\u062A\u062E\u062F\u0627\u0645\u064B\u0627", other: "\u0627\u0633\u062A\u062E\u062F\u0627\u0645" })}`,
  noVoices: "\u0644\u0627 \u062A\u0648\u062C\u062F \u0623\u0635\u0648\u0627\u062A \u0645\u0637\u0627\u0628\u0642\u0629",
  noFavourites: "\u0644\u0627 \u062A\u0648\u062C\u062F \u0623\u0635\u0648\u0627\u062A \u0645\u0641\u0636\u0644\u0629 \u0628\u0639\u062F",
  noFavouritesHint: "\u0636\u0639 \u0646\u062C\u0645\u0629 \u0639\u0644\u0649 \u0635\u0648\u062A \u0641\u064A \u0627\u0644\u0645\u0643\u062A\u0628\u0629 \u0644\u0644\u0627\u062D\u062A\u0641\u0627\u0638 \u0628\u0647 \u0647\u0646\u0627.",
  prev: "\u0627\u0644\u0633\u0627\u0628\u0642",
  next: "\u0627\u0644\u062A\u0627\u0644\u064A",
  pageOf: (page) => `\u0627\u0644\u0635\u0641\u062D\u0629 ${isolate(page)}`,
  usedVoice: (title, profile) => `\u0623\u0635\u0628\u062D ${isolate(title)} \u0627\u0644\u0622\u0646 \u0635\u0648\u062A ${isolate(agentName5(profile))}`,
  useOtherProvider: (provider) => `\u0645\u0632\u0648\u062F \u062A\u062D\u0648\u064A\u0644 \u0627\u0644\u0646\u0635 \u0625\u0644\u0649 \u0643\u0644\u0627\u0645 \u0627\u0644\u062D\u0627\u0644\u064A \u0647\u0648 ${isolate(provider)}. \u0644\u0644\u062A\u0628\u062F\u064A\u0644 \u0627\u0633\u062A\u062E\u062F\u0645 \`hermes tools\` \u25C2 Text-to-Speech \u25C2 Fish Audio.`,
  useProviderByOperator: (provider) => `\u064A\u062D\u062F\u0651\u062F \u0645\u0634\u063A\u0651\u0644 \u0647\u0630\u0627 \u0627\u0644\u0648\u0643\u064A\u0644 \u0645\u0632\u0648\u062F \u062A\u062D\u0648\u064A\u0644 \u0627\u0644\u0646\u0635 \u0625\u0644\u0649 \u0643\u0644\u0627\u0645 (${isolate(provider)}).`,
  loadFailed: "\u062A\u0639\u0630\u0631 \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0623\u0635\u0648\u0627\u062A",
  retry: "\u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629",
  mineEmpty: "\u0644\u0645 \u062A\u0646\u0634\u0626 \u0623\u064A \u0623\u0635\u0648\u0627\u062A \u0628\u0639\u062F",
  mineEmptyHint: "\u0627\u0633\u062A\u0646\u0633\u062E \u0635\u0648\u062A\u0643 \u0623\u0648 \u0635\u0645\u0651\u0645 \u0635\u0648\u062A\u064B\u0627 \u062C\u062F\u064A\u062F\u064B\u0627 \u0641\u064A \xAB\u0625\u0646\u0634\u0627\u0621\xBB.",
  delete: "\u062D\u0630\u0641",
  editVoice: (title) => `\u062A\u0639\u062F\u064A\u0644 ${isolate(title)}`,
  editTitle: (title) => `\u062A\u0639\u062F\u064A\u0644 \xAB${isolate(title)}\xBB`,
  voiceUpdated: (title) => `\u062A\u0645 \u062A\u062D\u062F\u064A\u062B ${isolate(title)}`,
  descriptionTooLong: (n) => `\u0627\u062E\u062A\u0635\u0631 \u0627\u0644\u0648\u0635\u0641 \u0625\u0644\u0649 ${n} \u062D\u0631\u0641\u064B\u0627 \u0644\u0644\u062D\u0641\u0638.`,
  deleteTitle: (title) => `\u062D\u0630\u0641 \xAB${isolate(title)}\xBB\u061F`,
  deleteBody: "\u0633\u064A\u0624\u062F\u064A \u0647\u0630\u0627 \u0625\u0644\u0649 \u0625\u0632\u0627\u0644\u0629 \u0627\u0644\u0635\u0648\u062A \u0645\u0646 \u062D\u0633\u0627\u0628\u0643 \u0641\u064A Fish Audio. \u0633\u064A\u062D\u062A\u0627\u062C \u0627\u0644\u0648\u0643\u0644\u0627\u0621 \u0627\u0644\u0630\u064A\u0646 \u064A\u0633\u062A\u062E\u062F\u0645\u0648\u0646 \u0647\u0630\u0627 \u0627\u0644\u0635\u0648\u062A \u0625\u0644\u0649 \u0627\u062E\u062A\u064A\u0627\u0631 \u0635\u0648\u062A \u0622\u062E\u0631 \u0644\u0647\u0645.",
  deleteConfirmLabel: (title) => `\u0627\u0643\u062A\u0628 \xAB${isolate(title)}\xBB \u0644\u0644\u062A\u0623\u0643\u064A\u062F`,
  cancel: "\u0625\u0644\u063A\u0627\u0621",
  deleted: (title) => `\u062A\u0645 \u062D\u0630\u0641 ${isolate(title)}`,
  cloneTitle: "\u0627\u0633\u062A\u0646\u0633\u0627\u062E \u0635\u0648\u062A",
  cloneBody: "\u0627\u0631\u0641\u0639 1\u20133 \u062A\u0633\u062C\u064A\u0644\u0627\u062A \u0648\u0627\u0636\u062D\u0629 \u0644\u0645\u062A\u062D\u062F\u062B \u0648\u0627\u062D\u062F (MP3 \u0623\u0648 WAV \u0623\u0648 OGG \u0623\u0648 WebM \u0623\u0648 FLAC \u0623\u0648 MP4\u060C \u0628\u062D\u062F \u0623\u0642\u0635\u0649 10 MB \u0644\u0643\u0644 \u0645\u0644\u0641).",
  chooseFiles: "\u0627\u062E\u062A\u064A\u0627\u0631 \u0645\u0644\u0641\u0627\u062A \u0635\u0648\u062A\u064A\u0629",
  voiceTitle: "\u0627\u0633\u0645 \u0627\u0644\u0635\u0648\u062A",
  descriptionOptional: "\u0627\u0644\u0648\u0635\u0641 (\u0627\u062E\u062A\u064A\u0627\u0631\u064A)",
  consent: "\u0644\u062F\u064A \u0625\u0630\u0646 \u0627\u0644\u0645\u062A\u062D\u062F\u062B \u0644\u0627\u0633\u062A\u0646\u0633\u0627\u062E \u0647\u0630\u0627 \u0627\u0644\u0635\u0648\u062A.",
  clone: "\u0627\u0633\u062A\u0646\u0633\u0627\u062E \u0627\u0644\u0635\u0648\u062A",
  cloneBilled: "\u062A\u064F\u062D\u062A\u0633\u0628 \u062A\u0643\u0644\u0641\u0629 \u0627\u0644\u0627\u0633\u062A\u0646\u0633\u0627\u062E \u0639\u0644\u0649 \u062D\u0633\u0627\u0628\u0643 \u0641\u064A Fish Audio.",
  uploading: (n, total, percent) => `\u062C\u0627\u0631\u064D \u0631\u0641\u0639 ${isolate(n)} \u0645\u0646 ${isolate(total)} \xB7 ${isolate(percent)}%`,
  cloning: "\u062C\u0627\u0631\u064D \u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u0635\u0648\u062A\u2026",
  cloned: (title) => `\u062A\u0645 \u0625\u0646\u0634\u0627\u0621 ${isolate(title)}. \u0633\u062A\u062C\u062F\u0647 \u0641\u064A \xAB\u0623\u0635\u0648\u0627\u062A\u064A\xBB.`,
  operatorCloned: (title) => `\u062A\u0645 \u0625\u0646\u0634\u0627\u0621 ${isolate(title)}. \u0633\u062A\u062C\u062F\u0647 \u0641\u064A \u0627\u0644\u0645\u0643\u062A\u0628\u0629 \u0636\u0645\u0646 \xAB\u0627\u0644\u0645\u0641\u0636\u0644\u0629\xBB.`,
  tooMany: "\u0627\u062E\u062A\u0631 \u0645\u0627 \u064A\u0635\u0644 \u0625\u0644\u0649 3 \u0645\u0644\u0641\u0627\u062A.",
  tooLarge: (name) => `\u062D\u062C\u0645 ${isolate(name)} \u0623\u0643\u0628\u0631 \u0645\u0646 10 MB.`,
  agentChangedNothingSent: "\u062A\u063A\u064A\u0651\u0631 \u0627\u0644\u0648\u0643\u064A\u0644 \u0627\u0644\u0645\u062D\u062F\u062F\u060C \u0644\u0630\u0627 \u0644\u0645 \u064A\u062A\u0645 \u0625\u0631\u0633\u0627\u0644 \u0623\u064A \u0634\u064A\u0621.",
  agentChanged: "\u062A\u063A\u064A\u0651\u0631 \u0627\u0644\u0648\u0643\u064A\u0644 \u0627\u0644\u0645\u062D\u062F\u062F\u060C \u0644\u0630\u0627 \u062A\u0648\u0642\u0641 \u0627\u0644\u0631\u0641\u0639. \u0644\u0645 \u064A\u062A\u0645 \u0625\u0631\u0633\u0627\u0644 \u0623\u064A \u0634\u064A\u0621 \u0625\u0644\u0649 \u0627\u0644\u0648\u0643\u064A\u0644 \u0627\u0644\u0622\u062E\u0631.",
  designTitle: "\u062A\u0635\u0645\u064A\u0645 \u0635\u0648\u062A",
  designBody: "\u0635\u0650\u0641 \u0627\u0644\u0635\u0648\u062A \u0627\u0644\u0630\u064A \u062A\u0631\u064A\u062F\u0647. \u064A\u0646\u0634\u0626 Fish Audio \u0628\u0636\u0639\u0629 \u0623\u0635\u0648\u0627\u062A \u0645\u0631\u0634\u062D\u0629 \u0644\u062A\u062E\u062A\u0627\u0631 \u0645\u0646\u0647\u0627.",
  designPlaceholder: "\u0631\u0627\u0648\u064A\u0629 \u0628\u0631\u064A\u0637\u0627\u0646\u064A\u0629 \u0641\u064A \u0627\u0644\u0623\u0631\u0628\u0639\u064A\u0646\u064A\u0627\u062A\u060C \u0628\u0635\u0648\u062A \u062F\u0627\u0641\u0626 \u0648\u0647\u0627\u062F\u0626 \u0648\u0628\u062D\u0651\u0629 \u062E\u0641\u064A\u0641\u0629",
  design: "\u062A\u0635\u0645\u064A\u0645 \u0623\u0635\u0648\u0627\u062A",
  designing: "\u062C\u0627\u0631\u064D \u0627\u0644\u062A\u0635\u0645\u064A\u0645\u2026",
  designBilled: "\u062A\u064F\u062D\u062A\u0633\u0628 \u062A\u0643\u0644\u0641\u0629 \u0643\u0644 \u062A\u0635\u0645\u064A\u0645 \u0639\u0644\u0649 \u062D\u0633\u0627\u0628\u0643 \u0641\u064A Fish Audio.",
  candidate: (n) => `\u0627\u0644\u0635\u0648\u062A \u0627\u0644\u0645\u0631\u0634\u062D ${isolate(n)}`,
  saveAs: "\u0627\u0644\u0627\u0633\u0645",
  save: "\u062D\u0641\u0638 \u0627\u0644\u0635\u0648\u062A",
  saved: (title) => `\u062A\u0645 \u062D\u0641\u0638 ${isolate(title)}. \u0633\u062A\u062C\u062F\u0647 \u0641\u064A \xAB\u0623\u0635\u0648\u0627\u062A\u064A\xBB.`,
  operatorSaved: (title) => `\u062A\u0645 \u062D\u0641\u0638 ${isolate(title)}. \u0633\u062A\u062C\u062F\u0647 \u0641\u064A \u0627\u0644\u0645\u0643\u062A\u0628\u0629 \u0636\u0645\u0646 \xAB\u0627\u0644\u0645\u0641\u0636\u0644\u0629\xBB.`,
  savedNameAdded: (name, title) => `\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0645\u062D\u0641\u0648\u0638 ${isolate(name)} \u064A\u0634\u064A\u0631 \u0627\u0644\u0622\u0646 \u0625\u0644\u0649 ${isolate(title)}.`,
  apiCredit: "\u0631\u0635\u064A\u062F API",
  lowCredit: "\u0627\u0644\u0631\u0635\u064A\u062F \u0645\u0646\u062E\u0641\u0636 \u2014 \u0627\u0634\u062D\u0646\u0647 \u0644\u062A\u0633\u062A\u0645\u0631 \u0627\u0644\u0631\u062F\u0648\u062F \u0627\u0644\u0635\u0648\u062A\u064A\u0629 \u0641\u064A \u0627\u0644\u0639\u0645\u0644.",
  topUpsLine: (amount) => `\u0625\u062C\u0645\u0627\u0644\u064A \u0627\u0644\u0634\u062D\u0646\u0627\u062A \u0645\u0646\u0630 \u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u062D\u0633\u0627\u0628: ${isolate(money(amount))}`,
  freeCredit: "\u0627\u0644\u0631\u0635\u064A\u062F \u0627\u0644\u0645\u062C\u0627\u0646\u064A \u0627\u0644\u0645\u062A\u0627\u062D",
  plan: "\u0627\u0644\u062E\u0637\u0629",
  planBalance: (balance, total) => `\u062A\u0628\u0642\u0651\u0649 ${isolate(number(tag5, balance))} \u0645\u0646 ${isolate(number(tag5, total))} \u0648\u062D\u062F\u0629 \u0631\u0635\u064A\u062F`,
  renews: (date) => `\u062A\u062A\u062C\u062F\u062F \u0641\u064A ${isolate(date)}`,
  periodEnds: (date) => `\u062A\u0646\u062A\u0647\u064A \u0627\u0644\u0641\u062A\u0631\u0629 \u0627\u0644\u062D\u0627\u0644\u064A\u0629 \u0641\u064A ${isolate(date)}`,
  noPlan: "\u0644\u0627 \u062A\u0648\u062C\u062F \u062E\u0637\u0629 \u0644\u0644\u062A\u0637\u0628\u064A\u0642",
  planUnavailable: "\u062A\u0641\u0627\u0635\u064A\u0644 \u0627\u0644\u062E\u0637\u0629 \u063A\u064A\u0631 \u0645\u062A\u0627\u062D\u0629 \u062D\u0627\u0644\u064A\u064B\u0627.",
  creditsSeparate: "\u0631\u0635\u064A\u062F \u062E\u0637\u0629 \u0627\u0644\u062A\u0637\u0628\u064A\u0642 \u0648\u0631\u0635\u064A\u062F API \u0645\u0646\u0641\u0635\u0644\u0627\u0646. \u062A\u0633\u062A\u062E\u062F\u0645 \u0627\u0644\u0631\u062F\u0648\u062F \u0627\u0644\u0635\u0648\u062A\u064A\u0629 \u0631\u0635\u064A\u062F API.",
  topUp: "\u0634\u062D\u0646 \u0631\u0635\u064A\u062F API",
  plans: "\u0627\u0644\u062E\u0637\u0637",
  apiKeys: "\u0645\u0641\u0627\u062A\u064A\u062D API",
  chip: (credit) => `Fish ${isolate(credit)}`,
  chipTip: "\u0631\u0635\u064A\u062F API \u0644\u0640 Fish Audio",
  usd: money,
  errors: {
    credential: (url) => `\u0623\u0636\u0641 \u0645\u0641\u062A\u0627\u062D API \u0635\u0627\u0644\u062D\u064B\u0627 \u0644\u0640 Fish Audio: ${isolate(url)}`,
    credentialAccess: (url) => `\u062A\u062D\u0642\u0651\u0642 \u0645\u0646 \u0645\u0641\u062A\u0627\u062D API \u0644\u0640 Fish Audio \u0648\u0635\u0644\u0627\u062D\u064A\u0627\u062A \u0627\u0644\u0648\u0635\u0648\u0644: ${isolate(url)}`,
    quota: (url) => `\u0627\u0634\u062D\u0646 \u0631\u0635\u064A\u062F API \u0644\u0640 Fish Audio: ${isolate(url)}\u061B \u0631\u0635\u064A\u062F \u062E\u0637\u0629 \u0627\u0644\u062A\u0637\u0628\u064A\u0642 \u0645\u0646\u0641\u0635\u0644 \u0639\u0646 \u0631\u0635\u064A\u062F API.`,
    rate_limit: `\u0628\u0644\u063A Fish Audio \u062D\u062F \u0627\u0644\u0637\u0644\u0628\u0627\u062A \u0627\u0644\u0645\u062A\u0632\u0627\u0645\u0646\u0629. \u062D\u0633\u0628 \u0625\u062C\u0645\u0627\u0644\u064A \u0627\u0644\u0634\u062D\u0646: \u0623\u0642\u0644 \u0645\u0646 $100: 5\u060C \u0645\u0646 $100: 15\u060C \u0645\u0646 $1k: 50 \u0637\u0644\u0628\u064B\u0627 \u0645\u062A\u0632\u0627\u0645\u0646\u064B\u0627. \u062D\u0627\u0648\u0644 \u0644\u0627\u062D\u0642\u064B\u0627.`,
    availability: `Fish Audio \u063A\u064A\u0631 \u0645\u062A\u0627\u062D. \u062D\u0627\u0648\u0644 \u0644\u0627\u062D\u0642\u064B\u0627.`,
    invalid_request: `\u0631\u0641\u0636 Fish Audio \u0637\u0644\u0628 \u062A\u062D\u0648\u064A\u0644 \u0627\u0644\u0646\u0635 \u0625\u0644\u0649 \u0643\u0644\u0627\u0645. \u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u0635\u0648\u062A \u0648\u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A.`,
    not_found: `\u0644\u0645 \u064A\u0639\u062B\u0631 Fish Audio \u0639\u0644\u0649 \u0627\u0644\u0635\u0648\u062A \u0623\u0648 \u0627\u0644\u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0645\u0637\u0644\u0648\u0628.`,
    too_large: `\u0637\u0644\u0628 Fish Audio \u0643\u0628\u064A\u0631 \u062C\u062F\u064B\u0627. \u0642\u0644\u0651\u0644 \u0627\u0644\u0646\u0635 \u0623\u0648 \u062D\u062C\u0645 \u0627\u0644\u0639\u064A\u0646\u0627\u062A \u0627\u0644\u0645\u0631\u062C\u0639\u064A\u0629.`,
    unsupported_media: `\u0644\u0627 \u064A\u062F\u0639\u0645 Fish Audio \u0647\u0630\u0627 \u0627\u0644\u062A\u0646\u0633\u064A\u0642 \u0627\u0644\u0635\u0648\u062A\u064A.`,
    voice_not_found: (url) => `\u0644\u0645 \u064A\u064F\u0639\u062B\u0631 \u0639\u0644\u0649 \u0645\u0639\u0631\u0651\u0641 \u0627\u0644\u0635\u0648\u062A\u060C \u0623\u0648 \u0623\u0646\u0647 \u062E\u0627\u0635 \u0628\u062D\u0633\u0627\u0628 \u0622\u062E\u0631. \u062A\u0635\u0641\u0651\u062D \u0627\u0644\u0623\u0635\u0648\u0627\u062A: ${isolate(url)}.`,
    credentialOperator: `\u0631\u0641\u0636\u062A \u0627\u0644\u062E\u062F\u0645\u0629 \u0627\u0644\u0635\u0648\u062A\u064A\u0629 \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0627\u0639\u062A\u0645\u0627\u062F. \u062A\u0648\u0627\u0635\u0644 \u0645\u0639 \u0645\u0634\u063A\u0651\u0644 \u0647\u0630\u0627 \u0627\u0644\u0648\u0643\u064A\u0644.`,
    quotaOperator: `\u0646\u0641\u062F \u0631\u0635\u064A\u062F \u0627\u0644\u062E\u062F\u0645\u0629 \u0627\u0644\u0635\u0648\u062A\u064A\u0629. \u062A\u0648\u0627\u0635\u0644 \u0645\u0639 \u0645\u0634\u063A\u0651\u0644 \u0647\u0630\u0627 \u0627\u0644\u0648\u0643\u064A\u0644.`,
    rateLimitOperator: `\u0627\u0644\u062E\u062F\u0645\u0629 \u0627\u0644\u0635\u0648\u062A\u064A\u0629 \u0645\u0634\u063A\u0648\u0644\u0629. \u062D\u0627\u0648\u0644 \u0645\u062C\u062F\u062F\u064B\u0627 \u0628\u0639\u062F \u0642\u0644\u064A\u0644.`,
    error: `\u062D\u062F\u062B \u062E\u0637\u0623`,
    badChunkSize: `\u0623\u0631\u0633\u0644\u062A \u0627\u0644\u0628\u0648\u0627\u0628\u0629 \u062D\u062C\u0645\u064B\u0627 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D \u0644\u062C\u0632\u0621 \u0627\u0644\u0631\u0641\u0639.`,
    code: (code) => ` \u0627\u0644\u0631\u0645\u0632: ${isolate(code)}.`,
    freeEnded: " \u0625\u0630\u0627 \u0643\u0627\u0646 \u0631\u0635\u064A\u062F\u0643 \u0635\u0641\u0631\u064B\u0627\u060C \u0627\u0633\u062A\u062E\u062F\u0645 s3-pro-free.",
    paidModel: (url) => ` \u0628\u062F\u0651\u0644 \u0625\u0644\u0649 s3-pro \u0648\u0627\u0634\u062D\u0646 \u0627\u0644\u0631\u0635\u064A\u062F: ${isolate(url)}`,
    requestId: (id) => ` (\u0645\u0639\u0631\u0651\u0641 \u0627\u0644\u0637\u0644\u0628 ${isolate(id)})`,
    fishTrace: (id) => ` (\u062A\u062A\u0628\u0651\u0639 Fish ${isolate(id)})`
  },
  refusals: {
    no_key: `\u0644\u0645 \u064A\u064F\u0639\u062F\u0651 Fish Audio \u0644\u0647\u0630\u0627 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0634\u062E\u0635\u064A \u0628\u0639\u062F. \u0623\u0636\u0641 \u0645\u0641\u062A\u0627\u062D\u064B\u0627 \u0641\u064A \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u25C2 \u0627\u0644\u0625\u0636\u0627\u0641\u0627\u062A \u25C2 Fish Audio \u25C2 \xAB\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0648\u0643\u064A\u0644\xBB (\u0641\u064A \u0627\u0644\u0625\u0635\u062F\u0627\u0631\u0627\u062A \u0627\u0644\u0623\u0642\u062F\u0645: \u0631\u0645\u0632 \u0627\u0644\u062A\u0631\u0633 \u0641\u064A \u0635\u0641 fish-audio \u0636\u0645\u0646 \u0627\u0644\u0645\u0647\u0627\u0631\u0627\u062A \u25C2 \u0627\u0644\u0625\u0636\u0627\u0641\u0627\u062A)\u060C \u0623\u0648 \u0634\u063A\u0651\u0644 \`hermes fish login\` \u0639\u0644\u0649 \u0627\u0644\u062C\u0647\u0627\u0632 \u0627\u0644\u0630\u064A \u064A\u0634\u063A\u0651\u0644 Hermes.`,
    no_keyOperator: `\u0627\u0637\u0644\u0628 \u0645\u0646 \u0645\u0634\u063A\u0651\u0644 \u0647\u0630\u0627 \u0627\u0644\u0648\u0643\u064A\u0644 \u0625\u0643\u0645\u0627\u0644 \u0625\u0639\u062F\u0627\u062F Fish Audio.`,
    not_owner: `\u064A\u0645\u0643\u0646\u0643 \u062D\u0630\u0641 \u0627\u0644\u0623\u0635\u0648\u0627\u062A \u0627\u0644\u062A\u064A \u0623\u0646\u0634\u0623\u0647\u0627 \u062D\u0633\u0627\u0628\u0643 \u0641\u064A Fish Audio \u0641\u0642\u0637.`,
    gone: `\u0644\u0645 \u064A\u0639\u062F \u0627\u0644\u0631\u0641\u0639 \u0645\u062A\u0627\u062D\u064B\u0627\u061B \u0623\u0636\u0641 \u0627\u0644\u0645\u0644\u0641 \u0645\u062C\u062F\u062F\u064B\u0627.`,
    bad_upload_id: `\u0645\u0639\u0631\u0651\u0641 \u0627\u0644\u0631\u0641\u0639 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D.`,
    consent: `\u0623\u0643\u062F \u062D\u0635\u0648\u0644\u0643 \u0639\u0644\u0649 \u0625\u0630\u0646 \u0627\u0644\u0645\u062A\u062D\u062F\u062B \u0644\u0627\u0633\u062A\u0646\u0633\u0627\u062E \u0647\u0630\u0627 \u0627\u0644\u0635\u0648\u062A.`,
    managed: `\u064A\u062D\u062F\u062F \u0645\u0634\u063A\u0651\u0644 \u0647\u0630\u0627 \u0627\u0644\u0648\u0643\u064A\u0644 \u0647\u0630\u0627 \u0627\u0644\u0625\u0639\u062F\u0627\u062F.`,
    io_error: `\u0645\u062C\u0644\u062F \u0631\u0641\u0639 \u0627\u0644\u0625\u0636\u0627\u0641\u0629 \u0644\u064A\u0633 \u0645\u062C\u0644\u062F\u064B\u0627 \u0639\u0627\u062F\u064A\u064B\u0627.`,
    chunk_too_large: `\u062C\u0632\u0621 \u0627\u0644\u0631\u0641\u0639 \u0643\u0628\u064A\u0631 \u062C\u062F\u064B\u0627.`,
    offset: `\u0644\u0627 \u062A\u062A\u0637\u0627\u0628\u0642 \u0627\u0644\u0625\u0632\u0627\u062D\u0629 \u0645\u0639 \u0627\u0644\u0628\u0627\u064A\u062A\u0627\u062A \u0627\u0644\u0645\u0631\u0641\u0648\u0639\u0629.`,
    size_mismatch: `\u0644\u0645 \u064A\u0643\u062A\u0645\u0644 \u0631\u0641\u0639 \u0625\u062D\u062F\u0649 \u0627\u0644\u0639\u064A\u0646\u0627\u062A\u061B \u0623\u0636\u0641\u0647\u0627 \u0645\u062C\u062F\u062F\u064B\u0627.`,
    limit: `\u064A\u0645\u0643\u0646 \u062D\u0641\u0638 50 \u0627\u0633\u0645 \u0635\u0648\u062A \u0639\u0644\u0649 \u0627\u0644\u0623\u0643\u062B\u0631 \u0644\u0643\u0644 \u0645\u0644\u0641 \u0634\u062E\u0635\u064A.`
  },
  settings: {
    restart: "\u0623\u0639\u062F \u062A\u0634\u063A\u064A\u0644 \u0628\u0648\u0627\u0628\u0629 \u0647\u0630\u0627 \u0627\u0644\u0648\u0643\u064A\u0644 \u0644\u0625\u0643\u0645\u0627\u0644 \u062A\u062D\u062F\u064A\u062B Fish Audio.",
    voicesPage: "\u0635\u0641\u062D\u0629 \u0627\u0644\u0623\u0635\u0648\u0627\u062A",
    voiceSection: "\u0627\u0644\u0635\u0648\u062A",
    currentVoice: "\u0627\u0644\u0635\u0648\u062A \u0627\u0644\u062D\u0627\u0644\u064A",
    defaultVoice: "\u0635\u0648\u062A Fish \u0627\u0644\u0627\u0641\u062A\u0631\u0627\u0636\u064A",
    change: "\u062A\u063A\u064A\u064A\u0631",
    reset: "\u0625\u0639\u0627\u062F\u0629 \u062A\u0639\u064A\u064A\u0646",
    resetDone: "\u0623\u064F\u0639\u064A\u062F \u0627\u0644\u0635\u0648\u062A \u0625\u0644\u0649 \u0625\u0639\u062F\u0627\u062F Fish \u0627\u0644\u0627\u0641\u062A\u0631\u0627\u0636\u064A",
    modelSection: "\u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0643\u0644\u0627\u0645",
    model: "\u0627\u0644\u0646\u0645\u0648\u0630\u062C",
    modelHint: "\u064A\u064F\u0633\u062A\u062E\u062F\u0645 \u0644\u0644\u0631\u062F\u0648\u062F \u0627\u0644\u0635\u0648\u062A\u064A\u0629 \u0644\u0647\u0630\u0627 \u0627\u0644\u0648\u0643\u064A\u0644.",
    defaultModel: "\u0627\u0641\u062A\u0631\u0627\u0636\u064A Fish",
    modelSaved: "\u062A\u0645 \u062D\u0641\u0638 \u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0643\u0644\u0627\u0645",
    readingSpeed: "\u0633\u0631\u0639\u0629 \u0627\u0644\u0642\u0631\u0627\u0621\u0629",
    saveSpeed: "\u062D\u0641\u0638 \u0627\u0644\u0633\u0631\u0639\u0629",
    resetSpeed: "\u0625\u0639\u0627\u062F\u0629 \u0636\u0628\u0637 \u0633\u0631\u0639\u0629 \u0627\u0644\u0642\u0631\u0627\u0621\u0629",
    speedSaved: "\u062A\u0645 \u062D\u0641\u0638 \u0633\u0631\u0639\u0629 \u0627\u0644\u0642\u0631\u0627\u0621\u0629",
    namesSection: "\u0623\u0633\u0645\u0627\u0621 \u0627\u0644\u0623\u0635\u0648\u0627\u062A",
    namesHint: "\u0627\u0633\u062A\u062E\u062F\u0645 \u0627\u0633\u0645\u064B\u0627 \u0628\u0623\u064A \u0646\u0638\u0627\u0645 \u0643\u062A\u0627\u0628\u0629 \u0641\u064A \u0623\u064A \u0645\u0643\u0627\u0646 \u062A\u0643\u062A\u0628 \u0641\u064A\u0647 \u0645\u0639\u0631\u0651\u0641 \u0635\u0648\u062A\u060C \u0645\u062B\u0644 /fish use \u732B.",
    noNames: "\u0644\u0627 \u062A\u0648\u062C\u062F \u0623\u0633\u0645\u0627\u0621 \u0628\u0639\u062F",
    addName: "\u0625\u0636\u0627\u0641\u0629 \u0627\u0633\u0645",
    name: "\u0627\u0644\u0627\u0633\u0645",
    voice: "\u0627\u0644\u0635\u0648\u062A",
    voicePlaceholder: "\u0645\u0639\u0631\u0651\u0641 \u0627\u0644\u0635\u0648\u062A \u0623\u0648 \u0627\u0633\u0645 \u0645\u062D\u0641\u0648\u0638",
    add: "\u0625\u0636\u0627\u0641\u0629",
    removeAlias: (name) => `\u0625\u0632\u0627\u0644\u0629 ${isolate(name)}`,
    remove: "\u0625\u0632\u0627\u0644\u0629",
    added: (name) => `\u062A\u0645 \u062D\u0641\u0638 ${isolate(name)}`,
    updated: (name) => `\u062A\u0645 \u062A\u062D\u062F\u064A\u062B ${isolate(name)}`,
    removed: (name) => `\u062A\u0645\u062A \u0625\u0632\u0627\u0644\u0629 ${isolate(name)}`,
    badName: "\u0627\u0633\u062A\u062E\u062F\u0645 \u0645\u0646 1 \u0625\u0644\u0649 32 \u062D\u0631\u0641\u064B\u0627 (\u0628\u0623\u064A \u0646\u0638\u0627\u0645 \u0643\u062A\u0627\u0628\u0629) \u0623\u0648 \u0631\u0642\u0645\u064B\u0627 \u0623\u0648 \u0639\u0644\u0627\u0645\u0629 \u062A\u0634\u0643\u064A\u0644 \u0623\u0648 - \u0623\u0648 _\u060C \u0639\u0644\u0649 \u0623\u0646 \u064A\u0628\u062F\u0623 \u0628\u062D\u0631\u0641. \u0644\u0627 \u064A\u064F\u0633\u0645\u062D \u0628\u0645\u0639\u0631\u0651\u0641\u0627\u062A \u0627\u0644\u0623\u0635\u0648\u0627\u062A \u0648\u0644\u0627 \u0628\u0627\u0644\u0643\u0644\u0645\u0627\u062A add \u0648remove \u0648list \u0648current \u0648default.",
    linksSection: "\u0631\u0648\u0627\u0628\u0637",
    fishAccount: "\u062D\u0633\u0627\u0628 Fish Audio",
    agentSettingsNote: "\u0645\u0641\u062A\u0627\u062D API \u0648\u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u062E\u0627\u062F\u0645 \u0648\u0627\u0644\u0628\u062B \u0648\u0637\u0631\u064A\u0642\u0629 \u0627\u0644\u0646\u0642\u0644 \u0645\u0648\u062C\u0648\u062F\u0629 \u0641\u064A \xAB\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0648\u0643\u064A\u0644\xBB.",
    managed: "\u064A\u062D\u062F\u062F\u0647 \u0645\u0634\u063A\u0651\u0644 \u0647\u0630\u0627 \u0627\u0644\u0648\u0643\u064A\u0644",
    loadFailed: "\u062A\u0639\u0630\u0651\u0631 \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A",
    agentChangedAfterSend: (profile) => `\u062A\u063A\u064A\u0651\u0631 \u0627\u0644\u0648\u0643\u064A\u0644 \u0627\u0644\u0645\u062D\u062F\u062F \u0642\u0628\u0644 \u0648\u0635\u0648\u0644 \u0627\u0644\u0631\u062F. \u0637\u064F\u0628\u0651\u0642 \u0627\u0644\u062A\u063A\u064A\u064A\u0631 \u0639\u0644\u0649 ${isolate(agentName5(profile))}.`
  }
};

// src/desktop/locales/ru.ts
var tag6 = "ru";
var agentName6 = (profile) => profile && profile !== "default" ? profile : ru.thisAgent;
var ru = {
  thisAgent: "\u044D\u0442\u043E\u0433\u043E \u0430\u0433\u0435\u043D\u0442\u0430",
  title: "\u0413\u043E\u043B\u043E\u0441\u0430",
  navLabel: "\u0413\u043E\u043B\u043E\u0441\u0430",
  paletteVoices: "Fish Audio: \u0413\u043E\u043B\u043E\u0441\u0430",
  paletteAccount: "Fish Audio: \u0410\u043A\u043A\u0430\u0443\u043D\u0442",
  poweredBy: "Fish Audio",
  paletteSetup: "Fish Audio \xB7 \u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430",
  voiceSettings: "\u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u0433\u043E\u043B\u043E\u0441\u0430",
  speech: "\u041E\u0437\u0432\u0443\u0447\u043A\u0430",
  dictation: "\u0414\u0438\u043A\u0442\u043E\u0432\u043A\u0430",
  conversation: "\u0420\u0430\u0437\u0433\u043E\u0432\u043E\u0440",
  auto: "\u0410\u0432\u0442\u043E",
  disabled: "\u0412\u044B\u043A\u043B.",
  chained: "\u041F\u043E \u0446\u0435\u043F\u043E\u0447\u043A\u0435",
  hermesVoice: "\u0413\u043E\u043B\u043E\u0441 Hermes",
  afterVerification: "\u041F\u043E\u0441\u043B\u0435 \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0438 API-\u043A\u043B\u044E\u0447\u0430",
  replacesProvider: (provider) => `\u0432\u043C\u0435\u0441\u0442\u043E ${provider}`,
  selectSpeech: "\u041E\u0437\u0432\u0443\u0447\u043A\u0430 \u0447\u0435\u0440\u0435\u0437 Fish",
  selectDictation: "\u0414\u0438\u043A\u0442\u043E\u0432\u043A\u0430 \u0447\u0435\u0440\u0435\u0437 Fish",
  speechEnabled: "\u0422\u0435\u043F\u0435\u0440\u044C \u043E\u0442\u0432\u0435\u0442\u044B \u043E\u0437\u0432\u0443\u0447\u0438\u0432\u0430\u0435\u0442 Fish Audio.",
  dictationEnabled: "\u0422\u0435\u043F\u0435\u0440\u044C \u0434\u0438\u043A\u0442\u043E\u0432\u043A\u0443 \u0440\u0430\u0441\u043F\u043E\u0437\u043D\u0430\u0451\u0442 Fish Audio.",
  replaceSpeech: (provider, profile) => `\u0421\u043C\u0435\u043D\u0438\u0442\u044C \u0441\u0435\u0440\u0432\u0438\u0441 \u043E\u0437\u0432\u0443\u0447\u043A\u0438 \u0441 ${provider} \u043D\u0430 Fish Audio \u0434\u043B\u044F ${profile}?`,
  replaceDictation: (provider, profile) => `\u0421\u043C\u0435\u043D\u0438\u0442\u044C \u0441\u0435\u0440\u0432\u0438\u0441 \u0434\u0438\u043A\u0442\u043E\u0432\u043A\u0438 \u0441 ${provider} \u043D\u0430 Fish Audio \u0434\u043B\u044F ${profile}?`,
  providerCost: "\u0414\u0430\u043D\u043D\u044B\u0435 \u0431\u0443\u0434\u0443\u0442 \u043E\u0442\u043F\u0440\u0430\u0432\u043B\u044F\u0442\u044C\u0441\u044F \u0432 Fish Audio. \u0412\u043E\u0437\u043C\u043E\u0436\u043D\u0430 \u043F\u043B\u0430\u0442\u0430 \u0437\u0430 \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u0435.",
  confirm: "\u041F\u043E\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u044C",
  providerChanged: "\u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u0438\u0437\u043C\u0435\u043D\u0438\u043B\u0438\u0441\u044C. \u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0441\u0435\u0440\u0432\u0438\u0441\u044B \u0438 \u043F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u0435 \u043F\u043E\u043F\u044B\u0442\u043A\u0443.",
  liveVoiceHint: (name) => `\u0423 ${name} \u0441\u0432\u043E\u0439 \u0433\u043E\u043B\u043E\u0441. \u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u0440\u0435\u0436\u0438\u043C \u043F\u043E \u0446\u0435\u043F\u043E\u0447\u043A\u0435 \u0432 \u0433\u043E\u043B\u043E\u0441\u043E\u0432\u044B\u0445 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430\u0445 Hermes \u0434\u043B\u044F \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u044F \u044D\u0442\u0438\u0445 \u0441\u0435\u0440\u0432\u0438\u0441\u043E\u0432 \u0432 \u0440\u0430\u0437\u0433\u043E\u0432\u043E\u0440\u0435.`,
  autoVoiceHint: "\u0412 \u0440\u0435\u0436\u0438\u043C\u0435 \xAB\u0410\u0432\u0442\u043E\xBB \u0433\u043E\u0432\u043E\u0440\u0438\u0442 GPT-Live, Grok \u0438\u043B\u0438 Gemini \u0441\u0432\u043E\u0438\u043C \u0433\u043E\u043B\u043E\u0441\u043E\u043C, \u0435\u0441\u043B\u0438 \u043E\u0434\u0438\u043D \u0438\u0437 \u043D\u0438\u0445 \u043D\u0430\u0441\u0442\u0440\u043E\u0435\u043D. \u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u0440\u0435\u0436\u0438\u043C \u043F\u043E \u0446\u0435\u043F\u043E\u0447\u043A\u0435 \u0432 \u0433\u043E\u043B\u043E\u0441\u043E\u0432\u044B\u0445 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430\u0445 Hermes \u0434\u043B\u044F \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u044F \u044D\u0442\u0438\u0445 \u0441\u0435\u0440\u0432\u0438\u0441\u043E\u0432 \u0432 \u0440\u0430\u0437\u0433\u043E\u0432\u043E\u0440\u0435.",
  switchAgent: "\u0427\u0442\u043E\u0431\u044B \u0443\u043F\u0440\u0430\u0432\u043B\u044F\u0442\u044C \u0433\u043E\u043B\u043E\u0441\u0430\u043C\u0438, \u0432\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u043E\u0434\u043D\u043E\u0433\u043E \u0438 \u0442\u043E\u0433\u043E \u0436\u0435 \u0430\u0433\u0435\u043D\u0442\u0430 \u0438 \u0443\u0441\u0442\u0440\u043E\u0439\u0441\u0442\u0432\u043E \u0432 \u0447\u0430\u0442\u0435 \u0438 \u0431\u043E\u043A\u043E\u0432\u043E\u0439 \u043F\u0430\u043D\u0435\u043B\u0438.",
  savedForFish: "\u0414\u043B\u044F Fish",
  savedVoice: (title) => `\u0413\u043E\u043B\u043E\u0441 ${title} \u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D \u0434\u043B\u044F Fish Audio.`,
  switchSpeech: (provider) => `\u041E\u0442\u0432\u0435\u0442\u044B \u0432\u0441\u0451 \u0435\u0449\u0451 \u043E\u0437\u0432\u0443\u0447\u0438\u0432\u0430\u0435\u0442 ${provider}.`,
  replay: "\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C",
  replayVoice: (title) => `\u0412\u043E\u0441\u043F\u0440\u043E\u0438\u0437\u0432\u0435\u0441\u0442\u0438 ${title} \u0438\u0437 \u043A\u0435\u0448\u0430`,
  playbackFailed: "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0432\u043E\u0441\u043F\u0440\u043E\u0438\u0437\u0432\u0435\u0441\u0442\u0438 \u043E\u0431\u0440\u0430\u0437\u0435\u0446. \u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0430\u0443\u0434\u0438\u043E\u0432\u044B\u0445\u043E\u0434 \u0438 \u043F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u0435 \u043F\u043E\u043F\u044B\u0442\u043A\u0443.",
  designExpired: "\u0421\u0440\u043E\u043A \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u044F \u0432\u0430\u0440\u0438\u0430\u043D\u0442\u0430 \u0438\u0441\u0442\u0451\u043A. \u041C\u043E\u0436\u043D\u043E \u0441\u043E\u0437\u0434\u0430\u0442\u044C \u043D\u043E\u0432\u044B\u0435 \u0433\u043E\u043B\u043E\u0441\u0430.",
  checkPlugin: "\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435, \u0443\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D \u0438 \u0432\u043A\u043B\u044E\u0447\u0451\u043D \u043B\u0438 Fish Audio \u0434\u043B\u044F \u044D\u0442\u043E\u0433\u043E \u0430\u0433\u0435\u043D\u0442\u0430. \u0415\u0441\u043B\u0438 \u0432\u044B \u0442\u043E\u043B\u044C\u043A\u043E \u0447\u0442\u043E \u0432\u043A\u043B\u044E\u0447\u0438\u043B\u0438 \u043F\u043B\u0430\u0433\u0438\u043D, \u043F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u0435 \u043F\u043E\u043F\u044B\u0442\u043A\u0443 \u043F\u0435\u0440\u0435\u0434 \u043F\u0435\u0440\u0435\u0437\u0430\u043F\u0443\u0441\u043A\u043E\u043C \u0448\u043B\u044E\u0437\u0430.",
  forAgent: (profile) => `\u0414\u043B\u044F ${agentName6(profile)}`,
  tabs: { library: "\u0411\u0438\u0431\u043B\u0438\u043E\u0442\u0435\u043A\u0430", mine: "\u041C\u043E\u0438 \u0433\u043E\u043B\u043E\u0441\u0430", create: "\u0421\u043E\u0437\u0434\u0430\u0442\u044C", account: "\u0410\u043A\u043A\u0430\u0443\u043D\u0442" },
  operatorOnboardTitle: "\u0413\u043E\u043B\u043E\u0441 \u0434\u043B\u044F \u044D\u0442\u043E\u0433\u043E \u0430\u0433\u0435\u043D\u0442\u0430 \u0435\u0449\u0451 \u043D\u0435 \u043D\u0430\u0441\u0442\u0440\u043E\u0435\u043D",
  operatorOnboardBody: "\u041F\u043E\u043F\u0440\u043E\u0441\u0438\u0442\u0435 \u043E\u043F\u0435\u0440\u0430\u0442\u043E\u0440\u0430 \u044D\u0442\u043E\u0433\u043E \u0430\u0433\u0435\u043D\u0442\u0430 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u044C \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0443 Fish Audio.",
  operatorBilledNote: "\u041F\u0440\u0435\u0434\u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440 \u0432\u043E\u0441\u043F\u0440\u043E\u0438\u0437\u0432\u043E\u0434\u0438\u0442 \u043A\u043E\u0440\u043E\u0442\u043A\u0438\u0439 \u043E\u0431\u0440\u0430\u0437\u0435\u0446.",
  operatorCloneBilled: "\u041A\u043B\u043E\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435 \u0441\u043E\u0437\u0434\u0430\u0451\u0442 \u043D\u043E\u0432\u044B\u0439 \u0433\u043E\u043B\u043E\u0441 \u0434\u043B\u044F \u044D\u0442\u043E\u0433\u043E \u0430\u0433\u0435\u043D\u0442\u0430.",
  operatorDesignBilled: "\u041A\u0430\u0436\u0434\u043E\u0435 \u0441\u043E\u0437\u0434\u0430\u043D\u0438\u0435 \u0433\u0435\u043D\u0435\u0440\u0438\u0440\u0443\u0435\u0442 \u043D\u043E\u0432\u044B\u0435 \u0432\u0430\u0440\u0438\u0430\u043D\u0442\u044B \u0433\u043E\u043B\u043E\u0441\u043E\u0432.",
  onboardTitle: "\u041F\u043E\u0434\u043A\u043B\u044E\u0447\u0438\u0442\u0435 \u0430\u043A\u043A\u0430\u0443\u043D\u0442 Fish Audio",
  onboardBody: (profile) => `\u0414\u043B\u044F \u0433\u043E\u043B\u043E\u0441\u043E\u0432 \u043D\u0443\u0436\u0435\u043D API-\u043A\u043B\u044E\u0447 Fish Audio, \u043D\u0430\u0441\u0442\u0440\u043E\u0435\u043D\u043D\u044B\u0439 \u0434\u043B\u044F ${agentName6(profile)}.`,
  onboardFreeModel: "\u041D\u043E\u0432\u044B\u0435 \u0430\u043A\u043A\u0430\u0443\u043D\u0442\u044B \u043C\u043E\u0433\u0443\u0442 \u043D\u0430\u0447\u0430\u0442\u044C \u0441 \u0431\u0435\u0441\u043F\u043B\u0430\u0442\u043D\u043E\u0439 \u043C\u043E\u0434\u0435\u043B\u0438 s3-pro-free \u0441 \u043E\u0433\u0440\u0430\u043D\u0438\u0447\u0435\u043D\u0438\u044F\u043C\u0438 \u0434\u043E\u0431\u0440\u043E\u0441\u043E\u0432\u0435\u0441\u0442\u043D\u043E\u0433\u043E \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u044F.",
  onboardStep1: "\u0421\u043E\u0437\u0434\u0430\u0439\u0442\u0435 \u0431\u0435\u0441\u043F\u043B\u0430\u0442\u043D\u044B\u0439 API-\u043A\u043B\u044E\u0447 \u043D\u0430 fish.audio",
  onboardAgentKey: "\u041D\u0430\u0436\u043C\u0438\u0442\u0435 \xAB\u0412\u0432\u0435\u0441\u0442\u0438 API-\u043A\u043B\u044E\u0447\xBB, \u0432\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u043A\u043B\u044E\u0447 \u0432 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 Fish Audio \u044D\u0442\u043E\u0433\u043E \u0430\u0433\u0435\u043D\u0442\u0430 \u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u0435 \u0435\u0433\u043E.",
  onboardStep2: "\u041D\u0430\u0436\u043C\u0438\u0442\u0435 \xAB\u0412\u0432\u0435\u0441\u0442\u0438 API-\u043A\u043B\u044E\u0447\xBB, \u0432\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u043A\u043B\u044E\u0447 \u0432 \u043F\u043E\u043B\u0435 Fish Audio API key \u0432 \u0440\u0430\u0437\u0434\u0435\u043B\u0435 \xAB\u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u0430\u0433\u0435\u043D\u0442\u0430\xBB \u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u0435. \u0412 \u0441\u0442\u0430\u0440\u044B\u0445 \u0432\u0435\u0440\u0441\u0438\u044F\u0445 Desktop \u043D\u0435\u0442 \u0440\u0430\u0437\u0434\u0435\u043B\u0430 \u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u25B8 \u041F\u043B\u0430\u0433\u0438\u043D\u044B: \u0442\u0430\u043C \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439\u0442\u0435 \u0437\u043D\u0430\u0447\u043E\u043A \u0448\u0435\u0441\u0442\u0435\u0440\u0451\u043D\u043A\u0438 \u0432 \u0441\u0442\u0440\u043E\u043A\u0435 fish-audio \u0432 \u0440\u0430\u0437\u0434\u0435\u043B\u0435 \u0412\u043E\u0437\u043C\u043E\u0436\u043D\u043E\u0441\u0442\u0438 \u25B8 \u041F\u043B\u0430\u0433\u0438\u043D\u044B.",
  getKey: "\u041F\u043E\u043B\u0443\u0447\u0438\u0442\u044C API-\u043A\u043B\u044E\u0447",
  enterKey: "\u0412\u0432\u0435\u0441\u0442\u0438 API-\u043A\u043B\u044E\u0447",
  openPlugins: "\u041E\u0442\u043A\u0440\u044B\u0442\u044C \u043F\u043B\u0430\u0433\u0438\u043D\u044B",
  checkAgain: "\u041F\u0440\u043E\u0432\u0435\u0440\u0438\u0442\u044C \u0435\u0449\u0451 \u0440\u0430\u0437",
  unreachable: (profile) => `\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043F\u043E\u0434\u043A\u043B\u044E\u0447\u0438\u0442\u044C\u0441\u044F \u043A Fish Audio \u0434\u043B\u044F ${agentName6(profile)}`,
  search: "\u041F\u043E\u0438\u0441\u043A \u0433\u043E\u043B\u043E\u0441\u043E\u0432",
  language: "\u042F\u0437\u044B\u043A",
  anyLanguage: "\u041B\u044E\u0431\u043E\u0439 \u044F\u0437\u044B\u043A",
  languages: {
    en: "\u0410\u043D\u0433\u043B\u0438\u0439\u0441\u043A\u0438\u0439",
    zh: "\u041A\u0438\u0442\u0430\u0439\u0441\u043A\u0438\u0439",
    ja: "\u042F\u043F\u043E\u043D\u0441\u043A\u0438\u0439",
    ko: "\u041A\u043E\u0440\u0435\u0439\u0441\u043A\u0438\u0439",
    es: "\u0418\u0441\u043F\u0430\u043D\u0441\u043A\u0438\u0439",
    fr: "\u0424\u0440\u0430\u043D\u0446\u0443\u0437\u0441\u043A\u0438\u0439",
    de: "\u041D\u0435\u043C\u0435\u0446\u043A\u0438\u0439",
    it: "\u0418\u0442\u0430\u043B\u044C\u044F\u043D\u0441\u043A\u0438\u0439",
    pt: "\u041F\u043E\u0440\u0442\u0443\u0433\u0430\u043B\u044C\u0441\u043A\u0438\u0439",
    ru: "\u0420\u0443\u0441\u0441\u043A\u0438\u0439",
    ar: "\u0410\u0440\u0430\u0431\u0441\u043A\u0438\u0439",
    nl: "\u041D\u0438\u0434\u0435\u0440\u043B\u0430\u043D\u0434\u0441\u043A\u0438\u0439",
    pl: "\u041F\u043E\u043B\u044C\u0441\u043A\u0438\u0439"
  },
  favouritesOnly: "\u0418\u0437\u0431\u0440\u0430\u043D\u043D\u043E\u0435",
  billedNote: "\u0421\u043E\u0437\u0434\u0430\u043D\u0438\u0435 \u043E\u0431\u0440\u0430\u0437\u0446\u0430 \u0434\u043B\u044F \u043F\u0440\u0435\u0434\u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440\u0430 \u043F\u043B\u0430\u0442\u043D\u043E\u0435. \u041F\u043E\u0432\u0442\u043E\u0440\u043D\u043E\u0435 \u0432\u043E\u0441\u043F\u0440\u043E\u0438\u0437\u0432\u0435\u0434\u0435\u043D\u0438\u0435 \u0438\u0437 \u043A\u0435\u0448\u0430 \u0431\u0435\u0441\u043F\u043B\u0430\u0442\u043D\u043E.",
  previewText: "\u0422\u0435\u043A\u0441\u0442 \u0434\u043B\u044F \u043F\u0440\u043E\u0441\u043B\u0443\u0448\u0438\u0432\u0430\u043D\u0438\u044F",
  previewTextPlaceholder: "\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \u043E\u0442\u0440\u044B\u0432\u043E\u043A, \u0447\u0442\u043E\u0431\u044B \u0443\u0441\u043B\u044B\u0448\u0430\u0442\u044C \u0435\u0433\u043E \u043A\u0430\u0436\u0434\u044B\u043C \u0433\u043E\u043B\u043E\u0441\u043E\u043C",
  previewTextHint: (n) => `\u041D\u0435\u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u043E, \u0434\u043E ${n} \u0441\u0438\u043C\u0432\u043E\u043B\u043E\u0432; \u0435\u0441\u043B\u0438 \u043F\u0443\u0441\u0442\u043E, \u0437\u0432\u0443\u0447\u0438\u0442 \u043A\u043E\u0440\u043E\u0442\u043A\u0430\u044F \u0444\u0440\u0430\u0437\u0430 \u043F\u043E \u0443\u043C\u043E\u043B\u0447\u0430\u043D\u0438\u044E.`,
  preview: "\u041F\u0440\u0435\u0434\u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440",
  stop: "\u041E\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u044C",
  use: "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u044C",
  inUse: "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0435\u0442\u0441\u044F",
  previewVoice: (title) => `\u041F\u0440\u043E\u0441\u043B\u0443\u0448\u0430\u0442\u044C ${title}`,
  stopVoice: (title) => `\u041E\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u044C ${title}`,
  deleteVoice: (title) => `\u0423\u0434\u0430\u043B\u0438\u0442\u044C ${title}`,
  favouriteVoice: (title) => `\u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C ${title} \u0432 \u0438\u0437\u0431\u0440\u0430\u043D\u043D\u043E\u0435`,
  unfavouriteVoice: (title) => `\u0423\u0431\u0440\u0430\u0442\u044C ${title} \u0438\u0437 \u0438\u0437\u0431\u0440\u0430\u043D\u043D\u043E\u0433\u043E`,
  saveAsN: (n) => `\u041D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u0432\u0430\u0440\u0438\u0430\u043D\u0442\u0430 ${n}`,
  emptyFile: (name) => `\u0424\u0430\u0439\u043B ${name} \u043F\u0443\u0441\u0442.`,
  uses: (n) => `${compact(tag6, n)} ${plural(tag6, n, { one: "\u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u0435", few: "\u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u044F", many: "\u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u0439", other: "\u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u044F" })}`,
  noVoices: "\u041F\u043E\u0434\u0445\u043E\u0434\u044F\u0449\u0438\u0445 \u0433\u043E\u043B\u043E\u0441\u043E\u0432 \u043D\u0435\u0442",
  noFavourites: "\u0418\u0437\u0431\u0440\u0430\u043D\u043D\u044B\u0445 \u0433\u043E\u043B\u043E\u0441\u043E\u0432 \u043F\u043E\u043A\u0430 \u043D\u0435\u0442",
  noFavouritesHint: "\u041E\u0442\u043C\u0435\u0442\u044C\u0442\u0435 \u0433\u043E\u043B\u043E\u0441 \u0437\u0432\u0451\u0437\u0434\u043E\u0447\u043A\u043E\u0439 \u0432 \u0431\u0438\u0431\u043B\u0438\u043E\u0442\u0435\u043A\u0435, \u0447\u0442\u043E\u0431\u044B \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u0435\u0433\u043E \u0437\u0434\u0435\u0441\u044C.",
  prev: "\u041D\u0430\u0437\u0430\u0434",
  next: "\u0414\u0430\u043B\u044C\u0448\u0435",
  pageOf: (page) => `\u0421\u0442\u0440\u0430\u043D\u0438\u0446\u0430 ${page}`,
  usedVoice: (title, profile) => `${title} \u0442\u0435\u043F\u0435\u0440\u044C \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0435\u0442\u0441\u044F \u043A\u0430\u043A \u0433\u043E\u043B\u043E\u0441 ${agentName6(profile)}`,
  useOtherProvider: (provider) => `\u0422\u0435\u043A\u0443\u0449\u0438\u0439 \u043F\u0440\u043E\u0432\u0430\u0439\u0434\u0435\u0440 \u0441\u0438\u043D\u0442\u0435\u0437\u0430 \u0440\u0435\u0447\u0438 \u2014 ${provider}. \u041F\u0435\u0440\u0435\u043A\u043B\u044E\u0447\u0438\u0442\u044C \u043C\u043E\u0436\u043D\u043E \u0432 \`hermes tools\` \u25B8 Text-to-Speech \u25B8 Fish Audio.`,
  useProviderByOperator: (provider) => `\u041F\u0440\u043E\u0432\u0430\u0439\u0434\u0435\u0440 \u0441\u0438\u043D\u0442\u0435\u0437\u0430 \u0440\u0435\u0447\u0438 \u044D\u0442\u043E\u0433\u043E \u0430\u0433\u0435\u043D\u0442\u0430 (${provider}) \u0437\u0430\u0434\u0430\u043D \u0435\u0433\u043E \u043E\u043F\u0435\u0440\u0430\u0442\u043E\u0440\u043E\u043C.`,
  loadFailed: "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C \u0433\u043E\u043B\u043E\u0441\u0430",
  retry: "\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C",
  mineEmpty: "\u0412\u044B \u0435\u0449\u0451 \u043D\u0435 \u0441\u043E\u0437\u0434\u0430\u043B\u0438 \u043D\u0438 \u043E\u0434\u043D\u043E\u0433\u043E \u0433\u043E\u043B\u043E\u0441\u0430",
  mineEmptyHint: "\u041A\u043B\u043E\u043D\u0438\u0440\u0443\u0439\u0442\u0435 \u0441\u0432\u043E\u0439 \u0433\u043E\u043B\u043E\u0441 \u0438\u043B\u0438 \u0441\u043E\u0437\u0434\u0430\u0439\u0442\u0435 \u043D\u043E\u0432\u044B\u0439 \u043D\u0430 \u0432\u043A\u043B\u0430\u0434\u043A\u0435 \xAB\u0421\u043E\u0437\u0434\u0430\u0442\u044C\xBB.",
  delete: "\u0423\u0434\u0430\u043B\u0438\u0442\u044C",
  editVoice: (title) => `\u0418\u0437\u043C\u0435\u043D\u0438\u0442\u044C ${title}`,
  editTitle: (title) => `\u0418\u0437\u043C\u0435\u043D\u0438\u0442\u044C \xAB${title}\xBB`,
  voiceUpdated: (title) => `${title} \u043E\u0431\u043D\u043E\u0432\u043B\u0451\u043D`,
  descriptionTooLong: (n) => `\u0421\u043E\u043A\u0440\u0430\u0442\u0438\u0442\u0435 \u043E\u043F\u0438\u0441\u0430\u043D\u0438\u0435 \u0434\u043E ${n} \u0441\u0438\u043C\u0432\u043E\u043B\u043E\u0432, \u0447\u0442\u043E\u0431\u044B \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C.`,
  deleteTitle: (title) => `\u0423\u0434\u0430\u043B\u0438\u0442\u044C \xAB${title}\xBB?`,
  deleteBody: "\u0413\u043E\u043B\u043E\u0441 \u0431\u0443\u0434\u0435\u0442 \u0443\u0434\u0430\u043B\u0451\u043D \u0438\u0437 \u0432\u0430\u0448\u0435\u0433\u043E \u0430\u043A\u043A\u0430\u0443\u043D\u0442\u0430 Fish Audio. \u0414\u043B\u044F \u0430\u0433\u0435\u043D\u0442\u043E\u0432, \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u044E\u0449\u0438\u0445 \u044D\u0442\u043E\u0442 \u0433\u043E\u043B\u043E\u0441, \u043F\u043E\u0442\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044F \u0432\u044B\u0431\u0440\u0430\u0442\u044C \u0434\u0440\u0443\u0433\u043E\u0439.",
  deleteConfirmLabel: (title) => `\u0412\u0432\u0435\u0434\u0438\u0442\u0435 \xAB${title}\xBB \u0434\u043B\u044F \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043D\u0438\u044F`,
  cancel: "\u041E\u0442\u043C\u0435\u043D\u0430",
  deleted: (title) => `\u0413\u043E\u043B\u043E\u0441 ${title} \u0443\u0434\u0430\u043B\u0451\u043D`,
  cloneTitle: "\u041A\u043B\u043E\u043D\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u0433\u043E\u043B\u043E\u0441",
  cloneBody: "\u0417\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u0435 1\u20133 \u0447\u0451\u0442\u043A\u0438\u0435 \u0437\u0430\u043F\u0438\u0441\u0438 \u043E\u0434\u043D\u043E\u0433\u043E \u0433\u043E\u0432\u043E\u0440\u044F\u0449\u0435\u0433\u043E (MP3, WAV, OGG, WebM, FLAC \u0438\u043B\u0438 MP4, \u0434\u043E 10 \u041C\u0411 \u043A\u0430\u0436\u0434\u0430\u044F).",
  chooseFiles: "\u0412\u044B\u0431\u0440\u0430\u0442\u044C \u0430\u0443\u0434\u0438\u043E\u0444\u0430\u0439\u043B\u044B",
  voiceTitle: "\u041D\u0430\u0437\u0432\u0430\u043D\u0438\u0435 \u0433\u043E\u043B\u043E\u0441\u0430",
  descriptionOptional: "\u041E\u043F\u0438\u0441\u0430\u043D\u0438\u0435 (\u043D\u0435\u043E\u0431\u044F\u0437\u0430\u0442\u0435\u043B\u044C\u043D\u043E)",
  consent: "\u0423 \u043C\u0435\u043D\u044F \u0435\u0441\u0442\u044C \u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u0438\u0435 \u0433\u043E\u0432\u043E\u0440\u044F\u0449\u0435\u0433\u043E \u043D\u0430 \u043A\u043B\u043E\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435 \u044D\u0442\u043E\u0433\u043E \u0433\u043E\u043B\u043E\u0441\u0430.",
  clone: "\u041A\u043B\u043E\u043D\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u0433\u043E\u043B\u043E\u0441",
  cloneBilled: "\u041A\u043B\u043E\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435 \u043E\u043F\u043B\u0430\u0447\u0438\u0432\u0430\u0435\u0442\u0441\u044F \u0441 \u0432\u0430\u0448\u0435\u0433\u043E \u0430\u043A\u043A\u0430\u0443\u043D\u0442\u0430 Fish Audio.",
  uploading: (n, total, percent) => `\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 ${n} \u0438\u0437 ${total} \xB7 ${percent}%`,
  cloning: "\u0421\u043E\u0437\u0434\u0430\u043D\u0438\u0435 \u0433\u043E\u043B\u043E\u0441\u0430\u2026",
  cloned: (title) => `\u0413\u043E\u043B\u043E\u0441 ${title} \u0441\u043E\u0437\u0434\u0430\u043D. \u041E\u043D \u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D \u0432 \u0440\u0430\u0437\u0434\u0435\u043B\u0435 \xAB\u041C\u043E\u0438 \u0433\u043E\u043B\u043E\u0441\u0430\xBB.`,
  operatorCloned: (title) => `\u0413\u043E\u043B\u043E\u0441 ${title} \u0441\u043E\u0437\u0434\u0430\u043D. \u041E\u043D \u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D \u0432 \u0431\u0438\u0431\u043B\u0438\u043E\u0442\u0435\u043A\u0435 \u0432 \u0440\u0430\u0437\u0434\u0435\u043B\u0435 \xAB\u0418\u0437\u0431\u0440\u0430\u043D\u043D\u043E\u0435\xBB.`,
  tooMany: "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u043D\u0435 \u0431\u043E\u043B\u0435\u0435 3 \u0444\u0430\u0439\u043B\u043E\u0432.",
  tooLarge: (name) => `${name} \u043F\u0440\u0435\u0432\u044B\u0448\u0430\u0435\u0442 10 \u041C\u0411.`,
  agentChangedNothingSent: "\u0412\u044B\u0431\u0440\u0430\u043D\u043D\u044B\u0439 \u0430\u0433\u0435\u043D\u0442 \u0438\u0437\u043C\u0435\u043D\u0438\u043B\u0441\u044F, \u043F\u043E\u044D\u0442\u043E\u043C\u0443 \u043D\u0438\u0447\u0435\u0433\u043E \u043D\u0435 \u0431\u044B\u043B\u043E \u043E\u0442\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u043E.",
  agentChanged: "\u0412\u044B\u0431\u0440\u0430\u043D\u043D\u044B\u0439 \u0430\u0433\u0435\u043D\u0442 \u0438\u0437\u043C\u0435\u043D\u0438\u043B\u0441\u044F, \u043F\u043E\u044D\u0442\u043E\u043C\u0443 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u043E\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u0430. \u0414\u0440\u0443\u0433\u043E\u043C\u0443 \u0430\u0433\u0435\u043D\u0442\u0443 \u043D\u0438\u0447\u0435\u0433\u043E \u043D\u0435 \u0431\u044B\u043B\u043E \u043E\u0442\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u043E.",
  designTitle: "\u0421\u043E\u0437\u0434\u0430\u0442\u044C \u0433\u043E\u043B\u043E\u0441 \u043F\u043E \u043E\u043F\u0438\u0441\u0430\u043D\u0438\u044E",
  designBody: "\u041E\u043F\u0438\u0448\u0438\u0442\u0435 \u043D\u0443\u0436\u043D\u044B\u0439 \u0433\u043E\u043B\u043E\u0441. Fish Audio \u0441\u043E\u0437\u0434\u0430\u0441\u0442 \u043D\u0435\u0441\u043A\u043E\u043B\u044C\u043A\u043E \u0432\u0430\u0440\u0438\u0430\u043D\u0442\u043E\u0432 \u043D\u0430 \u0432\u044B\u0431\u043E\u0440.",
  designPlaceholder: "\u0411\u0440\u0438\u0442\u0430\u043D\u0441\u043A\u0430\u044F \u0440\u0430\u0441\u0441\u043A\u0430\u0437\u0447\u0438\u0446\u0430 \u0437\u0430 \u0441\u043E\u0440\u043E\u043A, \u0441 \u0442\u0451\u043F\u043B\u044B\u043C, \u043D\u0435\u0442\u043E\u0440\u043E\u043F\u043B\u0438\u0432\u044B\u043C, \u0441\u043B\u0435\u0433\u043A\u0430 \u0445\u0440\u0438\u043F\u043B\u043E\u0432\u0430\u0442\u044B\u043C \u0433\u043E\u043B\u043E\u0441\u043E\u043C",
  design: "\u0421\u043E\u0437\u0434\u0430\u0442\u044C \u0432\u0430\u0440\u0438\u0430\u043D\u0442\u044B",
  designing: "\u0421\u043E\u0437\u0434\u0430\u043D\u0438\u0435 \u0432\u0430\u0440\u0438\u0430\u043D\u0442\u043E\u0432\u2026",
  designBilled: "\u041A\u0430\u0436\u0434\u043E\u0435 \u0441\u043E\u0437\u0434\u0430\u043D\u0438\u0435 \u0432\u0430\u0440\u0438\u0430\u043D\u0442\u043E\u0432 \u043E\u043F\u043B\u0430\u0447\u0438\u0432\u0430\u0435\u0442\u0441\u044F \u0441 \u0432\u0430\u0448\u0435\u0433\u043E \u0430\u043A\u043A\u0430\u0443\u043D\u0442\u0430 Fish Audio.",
  candidate: (n) => `\u0412\u0430\u0440\u0438\u0430\u043D\u0442 ${n}`,
  saveAs: "\u041D\u0430\u0437\u0432\u0430\u043D\u0438\u0435",
  save: "\u0421\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u0433\u043E\u043B\u043E\u0441",
  saved: (title) => `\u0413\u043E\u043B\u043E\u0441 ${title} \u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D. \u041E\u043D \u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D \u0432 \u0440\u0430\u0437\u0434\u0435\u043B\u0435 \xAB\u041C\u043E\u0438 \u0433\u043E\u043B\u043E\u0441\u0430\xBB.`,
  operatorSaved: (title) => `\u0413\u043E\u043B\u043E\u0441 ${title} \u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D. \u041E\u043D \u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D \u0432 \u0431\u0438\u0431\u043B\u0438\u043E\u0442\u0435\u043A\u0435 \u0432 \u0440\u0430\u0437\u0434\u0435\u043B\u0435 \xAB\u0418\u0437\u0431\u0440\u0430\u043D\u043D\u043E\u0435\xBB.`,
  savedNameAdded: (name, title) => `\u0421\u043E\u0445\u0440\u0430\u043D\u0451\u043D\u043D\u043E\u0435 \u0438\u043C\u044F ${name} \u0442\u0435\u043F\u0435\u0440\u044C \u0443\u043A\u0430\u0437\u044B\u0432\u0430\u0435\u0442 \u043D\u0430 ${title}.`,
  apiCredit: "\u0411\u0430\u043B\u0430\u043D\u0441 API",
  lowCredit: "\u041D\u0438\u0437\u043A\u0438\u0439 \u0431\u0430\u043B\u0430\u043D\u0441 \u2014 \u043F\u043E\u043F\u043E\u043B\u043D\u0438\u0442\u0435 \u0435\u0433\u043E, \u0447\u0442\u043E\u0431\u044B \u0433\u043E\u043B\u043E\u0441\u043E\u0432\u044B\u0435 \u043E\u0442\u0432\u0435\u0442\u044B \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0430\u043B\u0438 \u0440\u0430\u0431\u043E\u0442\u0430\u0442\u044C.",
  topUpsLine: (amount) => `\u041F\u043E\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044F \u0437\u0430 \u0432\u0441\u0451 \u0432\u0440\u0435\u043C\u044F: ${usd(tag6, amount)}`,
  freeCredit: "\u0414\u043E\u0441\u0442\u0443\u043F\u043D\u044B\u0439 \u0431\u0435\u0441\u043F\u043B\u0430\u0442\u043D\u044B\u0439 \u0431\u0430\u043B\u0430\u043D\u0441",
  plan: "\u0422\u0430\u0440\u0438\u0444",
  planBalance: (balance, total) => `\u041E\u0441\u0442\u0430\u043B\u043E\u0441\u044C ${number(tag6, balance)} \u0438\u0437 ${number(tag6, total)} \u043A\u0440\u0435\u0434\u0438\u0442\u043E\u0432`,
  renews: (date) => `\u041F\u0440\u043E\u0434\u043B\u0435\u043D\u0438\u0435: ${date}`,
  periodEnds: (date) => `\u0422\u0435\u043A\u0443\u0449\u0438\u0439 \u043F\u0435\u0440\u0438\u043E\u0434 \u0437\u0430\u043A\u0430\u043D\u0447\u0438\u0432\u0430\u0435\u0442\u0441\u044F ${date}`,
  noPlan: "\u041D\u0435\u0442 \u0442\u0430\u0440\u0438\u0444\u0430 \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u044F",
  planUnavailable: "\u0418\u043D\u0444\u043E\u0440\u043C\u0430\u0446\u0438\u044F \u043E \u0442\u0430\u0440\u0438\u0444\u0435 \u0441\u0435\u0439\u0447\u0430\u0441 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0430.",
  creditsSeparate: "\u041A\u0440\u0435\u0434\u0438\u0442\u044B \u0442\u0430\u0440\u0438\u0444\u0430 \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u044F \u0438 \u043A\u0440\u0435\u0434\u0438\u0442\u044B API \u0443\u0447\u0438\u0442\u044B\u0432\u0430\u044E\u0442\u0441\u044F \u043E\u0442\u0434\u0435\u043B\u044C\u043D\u043E. \u0413\u043E\u043B\u043E\u0441\u043E\u0432\u044B\u0435 \u043E\u0442\u0432\u0435\u0442\u044B \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u044E\u0442 \u0431\u0430\u043B\u0430\u043D\u0441 API.",
  topUp: "\u041F\u043E\u043F\u043E\u043B\u043D\u0438\u0442\u044C \u0431\u0430\u043B\u0430\u043D\u0441 API",
  plans: "\u0422\u0430\u0440\u0438\u0444\u044B",
  apiKeys: "API-\u043A\u043B\u044E\u0447\u0438",
  chip: (credit) => `Fish ${credit}`,
  chipTip: "\u0411\u0430\u043B\u0430\u043D\u0441 API Fish Audio",
  usd: (value) => usd(tag6, value),
  errors: {
    credential: (url) => `\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0442\u0435\u043B\u044C\u043D\u044B\u0439 API-\u043A\u043B\u044E\u0447 Fish Audio: ${url}`,
    credentialAccess: (url) => `\u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 API-\u043A\u043B\u044E\u0447 Fish Audio \u0438 \u043F\u0440\u0430\u0432\u0430 \u0434\u043E\u0441\u0442\u0443\u043F\u0430: ${url}`,
    quota: (url) => `\u041F\u043E\u043F\u043E\u043B\u043D\u0438\u0442\u0435 \u043A\u0440\u0435\u0434\u0438\u0442\u044B API Fish Audio: ${url}; \u043A\u0440\u0435\u0434\u0438\u0442\u044B \u0442\u0430\u0440\u0438\u0444\u0430 \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u044F \u0438 API \u0443\u0447\u0438\u0442\u044B\u0432\u0430\u044E\u0442\u0441\u044F \u043E\u0442\u0434\u0435\u043B\u044C\u043D\u043E.`,
    rate_limit: `\u0414\u043E\u0441\u0442\u0438\u0433\u043D\u0443\u0442 \u043B\u0438\u043C\u0438\u0442 \u043E\u0434\u043D\u043E\u0432\u0440\u0435\u043C\u0435\u043D\u043D\u044B\u0445 \u0437\u0430\u043F\u0440\u043E\u0441\u043E\u0432 Fish Audio. \u041F\u043E \u0441\u0443\u043C\u043C\u0435 \u043F\u043E\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u0439: \u043C\u0435\u043D\u0435\u0435 $100: 5, \u043E\u0442 $100: 15, \u043E\u0442 $1k: 50 \u043E\u0434\u043D\u043E\u0432\u0440\u0435\u043C\u0435\u043D\u043D\u044B\u0445 \u0437\u0430\u043F\u0440\u043E\u0441\u043E\u0432. \u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u0435 \u043F\u043E\u0437\u0436\u0435.`,
    availability: `Fish Audio \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D. \u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u0435 \u043F\u043E\u0437\u0436\u0435.`,
    invalid_request: `Fish Audio \u043E\u0442\u043A\u043B\u043E\u043D\u0438\u043B \u0437\u0430\u043F\u0440\u043E\u0441 \u0441\u0438\u043D\u0442\u0435\u0437\u0430. \u041F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u0433\u043E\u043B\u043E\u0441 \u0438 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438.`,
    not_found: `Fish Audio \u043D\u0435 \u043D\u0430\u0448\u0451\u043B \u0437\u0430\u043F\u0440\u043E\u0448\u0435\u043D\u043D\u044B\u0439 \u0433\u043E\u043B\u043E\u0441 \u0438\u043B\u0438 \u043C\u043E\u0434\u0435\u043B\u044C.`,
    too_large: `\u0417\u0430\u043F\u0440\u043E\u0441 Fish Audio \u0441\u043B\u0438\u0448\u043A\u043E\u043C \u0431\u043E\u043B\u044C\u0448\u043E\u0439. \u0421\u043E\u043A\u0440\u0430\u0442\u0438\u0442\u0435 \u0442\u0435\u043A\u0441\u0442 \u0438\u043B\u0438 \u043E\u0431\u0440\u0430\u0437\u0446\u044B.`,
    unsupported_media: `Fish Audio \u043D\u0435 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u0442 \u044D\u0442\u043E\u0442 \u0430\u0443\u0434\u0438\u043E\u0444\u043E\u0440\u043C\u0430\u0442.`,
    voice_not_found: (url) => `ID \u0433\u043E\u043B\u043E\u0441\u0430 \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D \u0438\u043B\u0438 \u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D \u0442\u043E\u043B\u044C\u043A\u043E \u0434\u0440\u0443\u0433\u043E\u043C\u0443 \u0430\u043A\u043A\u0430\u0443\u043D\u0442\u0443. \u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u0433\u043E\u043B\u043E\u0441\u043E\u0432: ${url}.`,
    credentialOperator: `\u0421\u0435\u0440\u0432\u0438\u0441 \u043E\u0437\u0432\u0443\u0447\u0438\u0432\u0430\u043D\u0438\u044F \u043E\u0442\u043A\u043B\u043E\u043D\u0438\u043B \u0443\u0447\u0451\u0442\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435. \u0421\u0432\u044F\u0436\u0438\u0442\u0435\u0441\u044C \u0441 \u043E\u043F\u0435\u0440\u0430\u0442\u043E\u0440\u043E\u043C \u044D\u0442\u043E\u0433\u043E \u0430\u0433\u0435\u043D\u0442\u0430.`,
    quotaOperator: `\u0423 \u0441\u0435\u0440\u0432\u0438\u0441\u0430 \u043E\u0437\u0432\u0443\u0447\u0438\u0432\u0430\u043D\u0438\u044F \u0437\u0430\u043A\u043E\u043D\u0447\u0438\u043B\u0438\u0441\u044C \u043A\u0440\u0435\u0434\u0438\u0442\u044B. \u0421\u0432\u044F\u0436\u0438\u0442\u0435\u0441\u044C \u0441 \u043E\u043F\u0435\u0440\u0430\u0442\u043E\u0440\u043E\u043C \u044D\u0442\u043E\u0433\u043E \u0430\u0433\u0435\u043D\u0442\u0430.`,
    rateLimitOperator: `\u0421\u0435\u0440\u0432\u0438\u0441 \u043E\u0437\u0432\u0443\u0447\u0438\u0432\u0430\u043D\u0438\u044F \u0437\u0430\u043D\u044F\u0442. \u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u0435 \u0447\u0435\u0440\u0435\u0437 \u043D\u0435\u043A\u043E\u0442\u043E\u0440\u043E\u0435 \u0432\u0440\u0435\u043C\u044F.`,
    error: `\u041F\u0440\u043E\u0438\u0437\u043E\u0448\u043B\u0430 \u043E\u0448\u0438\u0431\u043A\u0430`,
    badChunkSize: `\u0428\u043B\u044E\u0437 \u0432\u0435\u0440\u043D\u0443\u043B \u043D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u0440\u0430\u0437\u043C\u0435\u0440 \u0431\u043B\u043E\u043A\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438.`,
    code: (code) => ` \u041A\u043E\u0434: ${code}.`,
    freeEnded: " \u041F\u0440\u0438 \u043D\u0443\u043B\u0435\u0432\u043E\u043C \u0431\u0430\u043B\u0430\u043D\u0441\u0435 \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439\u0442\u0435 s3-pro-free.",
    paidModel: (url) => ` \u041F\u0435\u0440\u0435\u043A\u043B\u044E\u0447\u0438\u0442\u0435\u0441\u044C \u043D\u0430 s3-pro \u0438 \u043F\u043E\u043F\u043E\u043B\u043D\u0438\u0442\u0435 \u0431\u0430\u043B\u0430\u043D\u0441: ${url}`,
    requestId: (id) => ` (ID \u0437\u0430\u043F\u0440\u043E\u0441\u0430 ${id})`,
    fishTrace: (id) => ` (\u0442\u0440\u0430\u0441\u0441\u0438\u0440\u043E\u0432\u043A\u0430 Fish ${id})`
  },
  refusals: {
    no_key: `Fish Audio \u0435\u0449\u0451 \u043D\u0435 \u043D\u0430\u0441\u0442\u0440\u043E\u0435\u043D \u0434\u043B\u044F \u044D\u0442\u043E\u0433\u043E \u043F\u0440\u043E\u0444\u0438\u043B\u044F. \u0414\u043E\u0431\u0430\u0432\u044C\u0442\u0435 \u043A\u043B\u044E\u0447 \u0432 \u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u25B8 \u041F\u043B\u0430\u0433\u0438\u043D\u044B \u25B8 Fish Audio \u25B8 \xAB\u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u0430\u0433\u0435\u043D\u0442\u0430\xBB (\u0432 \u0431\u043E\u043B\u0435\u0435 \u0440\u0430\u043D\u043D\u0438\u0445 \u0432\u0435\u0440\u0441\u0438\u044F\u0445: \u0437\u043D\u0430\u0447\u043E\u043A \u0448\u0435\u0441\u0442\u0435\u0440\u0451\u043D\u043A\u0438 \u0432 \u0441\u0442\u0440\u043E\u043A\u0435 fish-audio \u0432 \u0440\u0430\u0437\u0434\u0435\u043B\u0435 \u0412\u043E\u0437\u043C\u043E\u0436\u043D\u043E\u0441\u0442\u0438 \u25B8 \u041F\u043B\u0430\u0433\u0438\u043D\u044B) \u0438\u043B\u0438 \u0432\u044B\u043F\u043E\u043B\u043D\u0438\u0442\u0435 \`hermes fish login\` \u043D\u0430 \u043C\u0430\u0448\u0438\u043D\u0435, \u0433\u0434\u0435 \u0440\u0430\u0431\u043E\u0442\u0430\u0435\u0442 Hermes.`,
    no_keyOperator: `\u041F\u043E\u043F\u0440\u043E\u0441\u0438\u0442\u0435 \u043E\u043F\u0435\u0440\u0430\u0442\u043E\u0440\u0430 \u044D\u0442\u043E\u0433\u043E \u0430\u0433\u0435\u043D\u0442\u0430 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u044C \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0443 Fish Audio.`,
    not_owner: `\u041C\u043E\u0436\u043D\u043E \u0443\u0434\u0430\u043B\u044F\u0442\u044C \u0442\u043E\u043B\u044C\u043A\u043E \u0433\u043E\u043B\u043E\u0441\u0430, \u0441\u043E\u0437\u0434\u0430\u043D\u043D\u044B\u0435 \u0432\u0430\u0448\u0438\u043C \u0430\u043A\u043A\u0430\u0443\u043D\u0442\u043E\u043C Fish Audio.`,
    gone: `\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u0431\u043E\u043B\u044C\u0448\u0435 \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u043D\u0430; \u0434\u043E\u0431\u0430\u0432\u044C\u0442\u0435 \u0444\u0430\u0439\u043B \u0437\u0430\u043D\u043E\u0432\u043E.`,
    bad_upload_id: `\u041D\u0435\u0432\u0435\u0440\u043D\u044B\u0439 \u0438\u0434\u0435\u043D\u0442\u0438\u0444\u0438\u043A\u0430\u0442\u043E\u0440 \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438.`,
    consent: `\u041F\u043E\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u0435 \u0440\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u0438\u0435 \u0433\u043E\u0432\u043E\u0440\u044F\u0449\u0435\u0433\u043E \u043D\u0430 \u043A\u043B\u043E\u043D\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435 \u0435\u0433\u043E \u0433\u043E\u043B\u043E\u0441\u0430.`,
    managed: `\u042D\u0442\u0430 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430 \u0437\u0430\u0434\u0430\u043D\u0430 \u043E\u043F\u0435\u0440\u0430\u0442\u043E\u0440\u043E\u043C \u0430\u0433\u0435\u043D\u0442\u0430.`,
    io_error: `\u041F\u0430\u043F\u043A\u0430 \u0437\u0430\u0433\u0440\u0443\u0437\u043E\u043A \u043F\u043B\u0430\u0433\u0438\u043D\u0430 \u043D\u0435 \u044F\u0432\u043B\u044F\u0435\u0442\u0441\u044F \u043E\u0431\u044B\u0447\u043D\u043E\u0439 \u043F\u0430\u043F\u043A\u043E\u0439.`,
    chunk_too_large: `\u0411\u043B\u043E\u043A \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0438 \u0441\u043B\u0438\u0448\u043A\u043E\u043C \u0431\u043E\u043B\u044C\u0448\u043E\u0439.`,
    offset: `\u0421\u043C\u0435\u0449\u0435\u043D\u0438\u0435 \u043D\u0435 \u0441\u043E\u0432\u043F\u0430\u0434\u0430\u0435\u0442 \u0441 \u043A\u043E\u043B\u0438\u0447\u0435\u0441\u0442\u0432\u043E\u043C \u0437\u0430\u0433\u0440\u0443\u0436\u0435\u043D\u043D\u044B\u0445 \u0431\u0430\u0439\u0442\u043E\u0432.`,
    size_mismatch: `\u041E\u0431\u0440\u0430\u0437\u0435\u0446 \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u043B\u0441\u044F \u043D\u0435 \u043F\u043E\u043B\u043D\u043E\u0441\u0442\u044C\u044E; \u0434\u043E\u0431\u0430\u0432\u044C\u0442\u0435 \u0435\u0433\u043E \u0437\u0430\u043D\u043E\u0432\u043E.`,
    limit: `\u0414\u043B\u044F \u043F\u0440\u043E\u0444\u0438\u043B\u044F \u043C\u043E\u0436\u043D\u043E \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u043D\u0435 \u0431\u043E\u043B\u0435\u0435 50 \u0438\u043C\u0451\u043D \u0433\u043E\u043B\u043E\u0441\u043E\u0432.`
  },
  settings: {
    restart: "\u041F\u0435\u0440\u0435\u0437\u0430\u043F\u0443\u0441\u0442\u0438\u0442\u0435 \u0448\u043B\u044E\u0437 \u044D\u0442\u043E\u0433\u043E \u0430\u0433\u0435\u043D\u0442\u0430, \u0447\u0442\u043E\u0431\u044B \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u044C \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u0435 Fish Audio.",
    voicesPage: "\u0421\u0442\u0440\u0430\u043D\u0438\u0446\u0430 \u0433\u043E\u043B\u043E\u0441\u043E\u0432",
    voiceSection: "\u0413\u043E\u043B\u043E\u0441",
    currentVoice: "\u0422\u0435\u043A\u0443\u0449\u0438\u0439 \u0433\u043E\u043B\u043E\u0441",
    defaultVoice: "\u0413\u043E\u043B\u043E\u0441 Fish \u043F\u043E \u0443\u043C\u043E\u043B\u0447\u0430\u043D\u0438\u044E",
    change: "\u0418\u0437\u043C\u0435\u043D\u0438\u0442\u044C",
    reset: "\u0421\u0431\u0440\u043E\u0441\u0438\u0442\u044C",
    resetDone: "\u0413\u043E\u043B\u043E\u0441 \u0441\u0431\u0440\u043E\u0448\u0435\u043D \u0434\u043E \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u044F Fish \u043F\u043E \u0443\u043C\u043E\u043B\u0447\u0430\u043D\u0438\u044E",
    modelSection: "\u041C\u043E\u0434\u0435\u043B\u044C \u0440\u0435\u0447\u0438",
    model: "\u041C\u043E\u0434\u0435\u043B\u044C",
    modelHint: "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0435\u0442\u0441\u044F \u0434\u043B\u044F \u0433\u043E\u043B\u043E\u0441\u043E\u0432\u044B\u0445 \u043E\u0442\u0432\u0435\u0442\u043E\u0432 \u044D\u0442\u043E\u0433\u043E \u0430\u0433\u0435\u043D\u0442\u0430.",
    defaultModel: "\u041F\u043E \u0443\u043C\u043E\u043B\u0447\u0430\u043D\u0438\u044E Fish",
    modelSaved: "\u041C\u043E\u0434\u0435\u043B\u044C \u0440\u0435\u0447\u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0430",
    readingSpeed: "\u0421\u043A\u043E\u0440\u043E\u0441\u0442\u044C \u0447\u0442\u0435\u043D\u0438\u044F",
    saveSpeed: "\u0421\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u0441\u043A\u043E\u0440\u043E\u0441\u0442\u044C",
    resetSpeed: "\u0421\u0431\u0440\u043E\u0441\u0438\u0442\u044C \u0441\u043A\u043E\u0440\u043E\u0441\u0442\u044C \u0447\u0442\u0435\u043D\u0438\u044F",
    speedSaved: "\u0421\u043A\u043E\u0440\u043E\u0441\u0442\u044C \u0447\u0442\u0435\u043D\u0438\u044F \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0430",
    namesSection: "\u0418\u043C\u0435\u043D\u0430 \u0433\u043E\u043B\u043E\u0441\u043E\u0432",
    namesHint: "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439\u0442\u0435 \u0438\u043C\u044F \u0432 \u043B\u044E\u0431\u043E\u0439 \u043F\u0438\u0441\u044C\u043C\u0435\u043D\u043D\u043E\u0441\u0442\u0438 \u0432\u0435\u0437\u0434\u0435, \u0433\u0434\u0435 \u0432\u0432\u043E\u0434\u0438\u0442\u0435 ID \u0433\u043E\u043B\u043E\u0441\u0430, \u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440 /fish use \u732B.",
    noNames: "\u0418\u043C\u0451\u043D \u043F\u043E\u043A\u0430 \u043D\u0435\u0442",
    addName: "\u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C \u0438\u043C\u044F",
    name: "\u0418\u043C\u044F",
    voice: "\u0413\u043E\u043B\u043E\u0441",
    voicePlaceholder: "ID \u0433\u043E\u043B\u043E\u0441\u0430 \u0438\u043B\u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D\u043D\u043E\u0435 \u0438\u043C\u044F",
    add: "\u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C",
    removeAlias: (name) => `\u0423\u0434\u0430\u043B\u0438\u0442\u044C ${name}`,
    remove: "\u0423\u0434\u0430\u043B\u0438\u0442\u044C",
    added: (name) => `\u0421\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u043E: ${name}`,
    updated: (name) => `\u041E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u043E: ${name}`,
    removed: (name) => `\u0423\u0434\u0430\u043B\u0435\u043D\u043E: ${name}`,
    badName: "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439\u0442\u0435 \u043E\u0442 1 \u0434\u043E 32 \u0431\u0443\u043A\u0432 (\u043B\u044E\u0431\u043E\u0439 \u043F\u0438\u0441\u044C\u043C\u0435\u043D\u043D\u043E\u0441\u0442\u0438), \u0446\u0438\u0444\u0440, \u043A\u043E\u043C\u0431\u0438\u043D\u0438\u0440\u0443\u0435\u043C\u044B\u0445 \u0437\u043D\u0430\u043A\u043E\u0432, - \u0438\u043B\u0438 _, \u043D\u0430\u0447\u0438\u043D\u0430\u044F \u0441 \u0431\u0443\u043A\u0432\u044B. ID \u0433\u043E\u043B\u043E\u0441\u043E\u0432 \u0438 \u0441\u043B\u043E\u0432\u0430 add, remove, list, current \u0438 default \u043D\u0435 \u0434\u043E\u043F\u0443\u0441\u043A\u0430\u044E\u0442\u0441\u044F.",
    linksSection: "\u0421\u0441\u044B\u043B\u043A\u0438",
    fishAccount: "\u0410\u043A\u043A\u0430\u0443\u043D\u0442 Fish Audio",
    agentSettingsNote: "API-\u043A\u043B\u044E\u0447, \u0430\u0434\u0440\u0435\u0441 \u0441\u0435\u0440\u0432\u0435\u0440\u0430, \u043F\u043E\u0442\u043E\u043A\u043E\u0432\u0430\u044F \u043F\u0435\u0440\u0435\u0434\u0430\u0447\u0430 \u0438 \u0442\u0440\u0430\u043D\u0441\u043F\u043E\u0440\u0442 \u043D\u0430\u0445\u043E\u0434\u044F\u0442\u0441\u044F \u0432 \u0440\u0430\u0437\u0434\u0435\u043B\u0435 \xAB\u041D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 \u0430\u0433\u0435\u043D\u0442\u0430\xBB.",
    managed: "\u0417\u0430\u0434\u0430\u043D\u043E \u043E\u043F\u0435\u0440\u0430\u0442\u043E\u0440\u043E\u043C \u044D\u0442\u043E\u0433\u043E \u0430\u0433\u0435\u043D\u0442\u0430",
    loadFailed: "\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438",
    agentChangedAfterSend: (profile) => `\u0412\u044B\u0431\u0440\u0430\u043D\u043D\u044B\u0439 \u0430\u0433\u0435\u043D\u0442 \u0438\u0437\u043C\u0435\u043D\u0438\u043B\u0441\u044F \u0434\u043E \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u0438\u044F \u043E\u0442\u0432\u0435\u0442\u0430. \u0418\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u0435 \u043F\u0440\u0438\u043C\u0435\u043D\u0435\u043D\u043E \u0434\u043B\u044F ${agentName6(profile)}.`
  }
};

// src/desktop/locales/fr.ts
var tag7 = "fr";
var agentName7 = (profile) => profile && profile !== "default" ? profile : fr.thisAgent;
var fr = {
  thisAgent: "cet agent",
  title: "Voix",
  navLabel: "Voix",
  paletteVoices: "Fish Audio : Voix",
  paletteAccount: "Fish Audio : Compte",
  poweredBy: "Fish Audio",
  paletteSetup: "Fish Audio \xB7 Configuration",
  voiceSettings: "R\xE9glages vocaux",
  speech: "Synth\xE8se",
  dictation: "Dict\xE9e",
  conversation: "Conversation",
  auto: "Automatique",
  disabled: "D\xE9sactiv\xE9",
  chained: "Encha\xEEn\xE9",
  hermesVoice: "Voix de Hermes",
  afterVerification: "Apr\xE8s v\xE9rification de votre cl\xE9 API",
  replacesProvider: (provider) => `remplace ${provider}`,
  selectSpeech: "Fish pour la synth\xE8se",
  selectDictation: "Fish pour la dict\xE9e",
  speechEnabled: "Fish Audio lit d\xE9sormais les r\xE9ponses.",
  dictationEnabled: "Fish Audio transcrit d\xE9sormais la dict\xE9e.",
  replaceSpeech: (provider, profile) => `Remplacer ${provider} par Fish Audio pour la voix de ${profile}\xA0?`,
  replaceDictation: (provider, profile) => `Remplacer ${provider} par Fish Audio pour la dict\xE9e de ${profile}\xA0?`,
  providerCost: "Les prochains contenus seront envoy\xE9s \xE0 Fish Audio et pourront \xEAtre factur\xE9s.",
  confirm: "Confirmer",
  providerChanged: "Les r\xE9glages ont chang\xE9. V\xE9rifiez les fournisseurs et r\xE9essayez.",
  liveVoiceHint: (name) => `${name} emploie sa propre voix. S\xE9lectionnez le mode encha\xEEn\xE9 dans les r\xE9glages vocaux de Hermes pour utiliser ces fournisseurs en conversation.`,
  autoVoiceHint: "Le mode automatique emploie GPT-Live, Grok ou Gemini avec sa propre voix si l\u2019un d\u2019eux est configur\xE9. S\xE9lectionnez le mode encha\xEEn\xE9 dans les r\xE9glages vocaux de Hermes pour utiliser ces fournisseurs en conversation.",
  switchAgent: "S\xE9lectionnez le m\xEAme agent et la m\xEAme machine dans le chat et la barre lat\xE9rale pour g\xE9rer les voix.",
  savedForFish: "Pour Fish",
  savedVoice: (title) => `Voix ${title} enregistr\xE9e pour Fish Audio.`,
  switchSpeech: (provider) => `${provider} lit toujours les r\xE9ponses.`,
  replay: "R\xE9\xE9couter",
  replayVoice: (title) => `R\xE9\xE9couter ${title} depuis le cache`,
  playbackFailed: "Lecture impossible. V\xE9rifiez votre sortie audio et r\xE9essayez.",
  designExpired: "Une cr\xE9ation a expir\xE9. Vous pouvez g\xE9n\xE9rer de nouvelles voix.",
  checkPlugin: "V\xE9rifiez que Fish Audio est install\xE9 et activ\xE9 pour cet agent. Si vous venez de l\u2019activer, r\xE9essayez avant de red\xE9marrer la passerelle.",
  forAgent: (profile) => `Pour ${agentName7(profile)}`,
  tabs: { library: "Biblioth\xE8que", mine: "Mes voix", create: "Cr\xE9er", account: "Compte" },
  operatorOnboardTitle: "La voix n\u2019est pas encore configur\xE9e pour cet agent",
  operatorOnboardBody: "Demandez \xE0 l\u2019op\xE9rateur de cet agent de terminer la configuration de Fish Audio.",
  operatorBilledNote: "L\u2019aper\xE7u joue un court extrait.",
  operatorCloneBilled: "Le clonage cr\xE9e une nouvelle voix pour cet agent.",
  operatorDesignBilled: "Chaque conception cr\xE9e de nouvelles voix propos\xE9es.",
  onboardTitle: "Connectez votre compte Fish Audio",
  onboardBody: (profile) => `Les voix n\xE9cessitent une cl\xE9 API Fish Audio pour ${agentName7(profile)}.`,
  onboardFreeModel: "Les nouveaux comptes peuvent commencer avec le mod\xE8le gratuit s3-pro-free, dans les limites d\u2019un usage raisonnable.",
  onboardStep1: "Cr\xE9ez une cl\xE9 API gratuite sur fish.audio",
  onboardAgentKey: "Choisissez Saisir la cl\xE9 API, collez la cl\xE9 dans les r\xE9glages Fish Audio de cet agent et enregistrez.",
  onboardStep2: "Choisissez Saisir la cl\xE9 API, collez la cl\xE9 dans le champ Fish Audio API key de R\xE9glages de l\u2019agent, puis enregistrez. Les versions ant\xE9rieures de Desktop n\u2019ont pas Param\xE8tres \u25B8 Plugins : utilisez-y la roue dent\xE9e de la ligne fish-audio dans Capacit\xE9s \u25B8 Plugins.",
  getKey: "Obtenir une cl\xE9 API",
  enterKey: "Saisir la cl\xE9 API",
  openPlugins: "Ouvrir les plugins",
  checkAgain: "V\xE9rifier \xE0 nouveau",
  unreachable: (profile) => `Impossible de joindre Fish Audio sur ${agentName7(profile)}`,
  search: "Rechercher des voix",
  language: "Langue",
  anyLanguage: "Toutes les langues",
  languages: {
    en: "Anglais",
    zh: "Chinois",
    ja: "Japonais",
    ko: "Cor\xE9en",
    es: "Espagnol",
    fr: "Fran\xE7ais",
    de: "Allemand",
    it: "Italien",
    pt: "Portugais",
    ru: "Russe",
    ar: "Arabe",
    nl: "N\xE9erlandais",
    pl: "Polonais"
  },
  favouritesOnly: "Favoris",
  billedNote: "Chaque nouvel aper\xE7u est factur\xE9. La r\xE9\xE9coute de l\u2019extrait en cache est gratuite.",
  previewText: "Texte d'aper\xE7u",
  previewTextPlaceholder: "Saisissez un passage \xE0 faire lire par chaque voix",
  previewTextHint: (n) => `Facultatif, jusqu'\xE0 ${n} caract\xE8res ; vide, une courte phrase par d\xE9faut est lue.`,
  preview: "\xC9couter",
  stop: "Arr\xEAter",
  use: "Utiliser",
  inUse: "Utilis\xE9e",
  previewVoice: (title) => `\xC9couter ${title}`,
  stopVoice: (title) => `Arr\xEAter ${title}`,
  deleteVoice: (title) => `Supprimer ${title}`,
  favouriteVoice: (title) => `Ajouter ${title} aux favoris`,
  unfavouriteVoice: (title) => `Retirer ${title} des favoris`,
  saveAsN: (n) => `Nom ${n}`,
  emptyFile: (name) => `${name} est vide.`,
  uses: (n) => `${compact(tag7, n)} ${plural(tag7, n, { one: "utilisation", other: "utilisations" })}`,
  noVoices: "Aucune voix correspondante",
  noFavourites: "Aucun favori pour le moment",
  noFavouritesHint: "Ajoutez une voix aux favoris dans la biblioth\xE8que pour la retrouver ici.",
  prev: "Pr\xE9c\xE9dente",
  next: "Suivante",
  pageOf: (page) => `Page ${page}`,
  usedVoice: (title, profile) => `${title} est maintenant la voix de ${agentName7(profile)}`,
  useOtherProvider: (provider) => `Votre fournisseur de synth\xE8se vocale actuel est ${provider}. Changez-le dans \`hermes tools\` \u25B8 Text-to-Speech \u25B8 Fish Audio.`,
  useProviderByOperator: (provider) => `Le fournisseur de synth\xE8se vocale de cet agent (${provider}) est d\xE9fini par son op\xE9rateur.`,
  loadFailed: "Impossible de charger les voix",
  retry: "R\xE9essayer",
  mineEmpty: "Vous n\u2019avez pas encore cr\xE9\xE9 de voix",
  mineEmptyHint: "Clonez votre voix ou concevez-en une nouvelle dans Cr\xE9er.",
  delete: "Supprimer",
  editVoice: (title) => `Modifier ${title}`,
  editTitle: (title) => `Modifier \xAB ${title} \xBB`,
  voiceUpdated: (title) => `${title} mis \xE0 jour`,
  descriptionTooLong: (n) => `Raccourcissez la description \xE0 ${n} caract\xE8res pour enregistrer.`,
  deleteTitle: (title) => `Supprimer \xAB ${title} \xBB ?`,
  deleteBody: "Cette action supprime la voix de votre compte Fish Audio. Il faudra s\xE9lectionner une autre voix pour les agents qui l\u2019utilisent.",
  deleteConfirmLabel: (title) => `Saisissez \xAB ${title} \xBB pour confirmer`,
  cancel: "Annuler",
  deleted: (title) => `${title} supprim\xE9e`,
  cloneTitle: "Cloner une voix",
  cloneBody: "Importez 1 \xE0 3 enregistrements clairs d\u2019une seule personne (MP3, WAV, OGG, WebM, FLAC ou MP4, jusqu\u2019\xE0 10 Mo chacun).",
  chooseFiles: "Choisir des fichiers audio",
  voiceTitle: "Nom de la voix",
  descriptionOptional: "Description (facultative)",
  consent: "J\u2019ai l\u2019autorisation de la personne qui parle pour cloner cette voix.",
  clone: "Cloner la voix",
  cloneBilled: "Le clonage est factur\xE9 \xE0 votre compte Fish Audio.",
  uploading: (n, total, percent) => `Envoi de ${n} sur ${total} \xB7 ${percent} %`,
  cloning: "Cr\xE9ation de la voix\u2026",
  cloned: (title) => `${title} cr\xE9\xE9e. Retrouvez-la dans Mes voix.`,
  operatorCloned: (title) => `${title} cr\xE9\xE9e. Retrouvez-la dans la Biblioth\xE8que, sous Favoris.`,
  tooMany: "Choisissez jusqu\u2019\xE0 3 fichiers.",
  tooLarge: (name) => `${name} d\xE9passe 10 Mo.`,
  agentChangedNothingSent: "L\u2019agent s\xE9lectionn\xE9 a chang\xE9, donc rien n\u2019a \xE9t\xE9 envoy\xE9.",
  agentChanged: "L\u2019agent s\xE9lectionn\xE9 a chang\xE9, donc l\u2019envoi s\u2019est arr\xEAt\xE9. Rien n\u2019a \xE9t\xE9 envoy\xE9 \xE0 l\u2019autre agent.",
  designTitle: "Concevoir une voix",
  designBody: "D\xE9crivez la voix souhait\xE9e. Fish Audio cr\xE9e quelques propositions parmi lesquelles choisir.",
  designPlaceholder: "Une narratrice britannique d\u2019une quarantaine d\u2019ann\xE9es, \xE0 la voix chaleureuse, pos\xE9e et l\xE9g\xE8rement rauque",
  design: "Concevoir des voix",
  designing: "Conception\u2026",
  designBilled: "Chaque conception est factur\xE9e \xE0 votre compte Fish Audio.",
  candidate: (n) => `Proposition ${n}`,
  saveAs: "Nom",
  save: "Enregistrer la voix",
  saved: (title) => `${title} enregistr\xE9e. Retrouvez-la dans Mes voix.`,
  operatorSaved: (title) => `${title} enregistr\xE9e. Retrouvez-la dans la Biblioth\xE8que, sous Favoris.`,
  savedNameAdded: (name, title) => `Le nom enregistr\xE9 ${name} d\xE9signe maintenant ${title}.`,
  apiCredit: "Cr\xE9dit API",
  lowCredit: "Solde faible \u2014 rechargez pour continuer \xE0 recevoir des r\xE9ponses vocales.",
  topUpsLine: (amount) => `Recharges cumul\xE9es : ${usd(tag7, amount)}`,
  freeCredit: "Cr\xE9dit gratuit disponible",
  plan: "Forfait",
  planBalance: (balance, total) => `${number(tag7, balance)} cr\xE9dits restants sur ${number(tag7, total)}`,
  renews: (date) => `Renouvellement le ${date}`,
  periodEnds: (date) => `La p\xE9riode actuelle se termine le ${date}`,
  noPlan: "Aucun forfait pour l\u2019application",
  planUnavailable: "Les d\xE9tails du forfait sont indisponibles pour le moment.",
  creditsSeparate: "Les cr\xE9dits du forfait de l\u2019application et les cr\xE9dits API sont distincts. Les r\xE9ponses vocales utilisent le cr\xE9dit API.",
  topUp: "Recharger le cr\xE9dit API",
  plans: "Forfaits",
  apiKeys: "Cl\xE9s API",
  chip: (credit) => `Fish ${credit}`,
  chipTip: "Cr\xE9dit API Fish Audio",
  usd: (value) => usd(tag7, value),
  errors: {
    credential: (url) => `Configurez une cl\xE9 API Fish Audio valide : ${url}`,
    credentialAccess: (url) => `V\xE9rifiez votre cl\xE9 API Fish Audio et ses droits d\u2019acc\xE8s : ${url}`,
    quota: (url) => `Rechargez les cr\xE9dits API Fish Audio : ${url} ; les cr\xE9dits du forfait de l\u2019application et de l\u2019API sont distincts.`,
    rate_limit: `La limite de requ\xEAtes simultan\xE9es Fish Audio est atteinte. Selon les recharges : moins de $100 : 5, \xE0 partir de $100 : 15, \xE0 partir de $1k : 50 requ\xEAtes simultan\xE9es. R\xE9essayez plus tard.`,
    availability: `Fish Audio est indisponible. R\xE9essayez plus tard.`,
    invalid_request: `Fish Audio a refus\xE9 la demande de synth\xE8se. V\xE9rifiez la voix et les r\xE9glages.`,
    not_found: `Fish Audio n\u2019a pas trouv\xE9 la voix ou le mod\xE8le demand\xE9.`,
    too_large: `La requ\xEAte Fish Audio est trop volumineuse. R\xE9duisez le texte ou les r\xE9f\xE9rences.`,
    unsupported_media: `Fish Audio ne prend pas en charge ce format audio.`,
    voice_not_found: (url) => `L\u2019identifiant de voix est introuvable ou priv\xE9 \xE0 un autre compte. Parcourez les voix sur ${url}.`,
    credentialOperator: `Le service vocal a refus\xE9 les identifiants. Contactez l\u2019op\xE9rateur de cet agent.`,
    quotaOperator: `Le service vocal n\u2019a plus de cr\xE9dit. Contactez l\u2019op\xE9rateur de cet agent.`,
    rateLimitOperator: `Le service vocal est occup\xE9. R\xE9essayez dans un instant.`,
    error: `Une erreur est survenue`,
    badChunkSize: `La passerelle a envoy\xE9 une taille de bloc d\u2019envoi non valide.`,
    code: (code) => ` Code : ${code}.`,
    freeEnded: " Si votre solde est de 0 USD, utilisez s3-pro-free.",
    paidModel: (url) => ` Passez \xE0 s3-pro et rechargez : ${url}`,
    requestId: (id) => ` (identifiant de requ\xEAte ${id})`,
    fishTrace: (id) => ` (trace Fish ${id})`
  },
  refusals: {
    no_key: `Fish Audio n\u2019est pas encore configur\xE9 pour ce profil. Ajoutez une cl\xE9 dans Param\xE8tres \u25B8 Plugins \u25B8 Fish Audio \u25B8 R\xE9glages de l\u2019agent (dans les anciennes versions : la roue dent\xE9e de la ligne fish-audio dans Capacit\xE9s \u25B8 Plugins), ou ex\xE9cutez \`hermes fish login\` sur la machine o\xF9 tourne Hermes.`,
    no_keyOperator: `Demandez \xE0 l\u2019op\xE9rateur de cet agent de terminer la configuration de Fish Audio.`,
    not_owner: `Vous pouvez uniquement supprimer les voix cr\xE9\xE9es par votre compte Fish Audio.`,
    gone: `L\u2019envoi n\u2019est plus disponible ; ajoutez \xE0 nouveau le fichier.`,
    bad_upload_id: `L\u2019identifiant d\u2019envoi n\u2019est pas valide.`,
    consent: `Confirmez que vous avez l\u2019autorisation du locuteur pour cloner cette voix.`,
    managed: `Ce r\xE9glage est d\xE9fini par l\u2019op\xE9rateur de cet agent.`,
    io_error: `Le dossier d\u2019envoi du plugin n\u2019est pas un dossier ordinaire.`,
    chunk_too_large: `Le bloc d\u2019envoi est trop volumineux.`,
    offset: `Le d\xE9calage ne correspond pas aux octets envoy\xE9s.`,
    size_mismatch: `L\u2019envoi d\u2019un \xE9chantillon n\u2019est pas termin\xE9 ; ajoutez-le \xE0 nouveau.`,
    limit: `Vous pouvez enregistrer jusqu\u2019\xE0 50 noms de voix par profil.`
  },
  settings: {
    restart: "Red\xE9marrez la passerelle de cet agent pour terminer la mise \xE0 jour de Fish Audio.",
    voicesPage: "Page Voix",
    voiceSection: "Voix",
    currentVoice: "Voix actuelle",
    defaultVoice: "Voix par d\xE9faut de Fish",
    change: "Changer",
    reset: "R\xE9initialiser",
    resetDone: "Voix r\xE9initialis\xE9e sur la valeur par d\xE9faut de Fish",
    modelSection: "Mod\xE8le vocal",
    model: "Mod\xE8le",
    modelHint: "Utilis\xE9 pour les r\xE9ponses vocales de cet agent.",
    defaultModel: "Par d\xE9faut de Fish",
    modelSaved: "Mod\xE8le vocal enregistr\xE9",
    readingSpeed: "Vitesse de lecture",
    saveSpeed: "Enregistrer la vitesse",
    resetSpeed: "R\xE9initialiser la vitesse de lecture",
    speedSaved: "Vitesse de lecture enregistr\xE9e",
    namesSection: "Noms de voix",
    namesHint: "Utilisez un nom dans toute \xE9criture partout o\xF9 vous saisiriez un identifiant de voix, par exemple /fish use \u732B.",
    noNames: "Aucun nom pour le moment",
    addName: "Ajouter un nom",
    name: "Nom",
    voice: "Voix",
    voicePlaceholder: "Identifiant de voix ou nom enregistr\xE9",
    add: "Ajouter",
    removeAlias: (name) => `Retirer ${name}`,
    remove: "Retirer",
    added: (name) => `${name} enregistr\xE9`,
    updated: (name) => `${name} mis \xE0 jour`,
    removed: (name) => `${name} retir\xE9`,
    badName: "Utilisez 1 \xE0 32 lettres (de toute \xE9criture), chiffres, signes combinatoires, - ou _, en commen\xE7ant par une lettre. Les identifiants de voix et les mots add, remove, list, current et default ne sont pas autoris\xE9s.",
    linksSection: "Liens",
    fishAccount: "Compte Fish Audio",
    agentSettingsNote: "La cl\xE9 API, l\u2019adresse du serveur, le streaming et le transport se trouvent dans R\xE9glages de l\u2019agent.",
    managed: "D\xE9fini par l\u2019op\xE9rateur de cet agent",
    loadFailed: "Impossible de charger les r\xE9glages",
    agentChangedAfterSend: (profile) => `L\u2019agent s\xE9lectionn\xE9 a chang\xE9 avant la r\xE9ponse. La modification a \xE9t\xE9 appliqu\xE9e \xE0 ${agentName7(profile)}.`
  }
};

// src/desktop/locales/de.ts
var tag8 = "de";
var agentName8 = (profile) => profile && profile !== "default" ? profile : de.thisAgent;
var de = {
  thisAgent: "diesen Agenten",
  title: "Stimmen",
  navLabel: "Stimmen",
  paletteVoices: "Fish Audio: Stimmen",
  paletteAccount: "Fish Audio: Konto",
  poweredBy: "Fish Audio",
  paletteSetup: "Fish Audio \xB7 Einrichtung",
  voiceSettings: "Spracheinstellungen",
  speech: "Sprachausgabe",
  dictation: "Diktat",
  conversation: "Gespr\xE4ch",
  auto: "Automatisch",
  disabled: "Aus",
  chained: "Verkettet",
  hermesVoice: "Hermes-Sprachoptionen",
  afterVerification: "Nach der Pr\xFCfung des API-Schl\xFCssels",
  replacesProvider: (provider) => `ersetzt ${provider}`,
  selectSpeech: "Fish f\xFCr Sprachausgabe",
  selectDictation: "Fish f\xFCr Diktate",
  speechEnabled: "Fish Audio spricht jetzt die Antworten.",
  dictationEnabled: "Fish Audio transkribiert jetzt Diktate.",
  replaceSpeech: (provider, profile) => `Sprachausgabe f\xFCr ${profile} von ${provider} auf Fish Audio umstellen?`,
  replaceDictation: (provider, profile) => `Diktat f\xFCr ${profile} von ${provider} auf Fish Audio umstellen?`,
  providerCost: "K\xFCnftige Inhalte werden an Fish Audio gesendet. Dabei k\xF6nnen Kosten entstehen.",
  confirm: "Best\xE4tigen",
  providerChanged: "Die Einstellungen haben sich ge\xE4ndert. Pr\xFCfe die Anbieter und versuche es erneut.",
  liveVoiceHint: (name) => `${name} nutzt eine eigene Stimme. W\xE4hle in den Hermes-Sprachoptionen den verketteten Modus, um diese Anbieter im Gespr\xE4ch zu nutzen.`,
  autoVoiceHint: "Automatisch nutzt GPT-Live, Grok oder Gemini mit eigener Stimme, wenn eines davon eingerichtet ist. W\xE4hle in den Hermes-Sprachoptionen den verketteten Modus, um diese Anbieter im Gespr\xE4ch zu nutzen.",
  switchAgent: "W\xE4hle im Chat und in der Seitenleiste denselben Agenten auf demselben Ger\xE4t aus.",
  savedForFish: "F\xFCr Fish gespeichert",
  savedVoice: (title) => `${title} f\xFCr Fish Audio gespeichert.`,
  switchSpeech: (provider) => `${provider} spricht weiterhin die Antworten.`,
  replay: "Erneut abspielen",
  replayVoice: (title) => `${title} aus dem Cache abspielen`,
  playbackFailed: "Die Wiedergabe ist fehlgeschlagen. Pr\xFCfe die Audioausgabe und versuche es erneut.",
  designExpired: "Ein Entwurf ist abgelaufen. Du kannst neue Vorschl\xE4ge erstellen.",
  checkPlugin: "Pr\xFCfe, ob Fish Audio f\xFCr diesen Agenten installiert und aktiviert ist. Versuche es nach der Aktivierung erneut, bevor du das Gateway neu startest.",
  forAgent: (profile) => `F\xFCr ${agentName8(profile)}`,
  tabs: { library: "Bibliothek", mine: "Meine Stimmen", create: "Erstellen", account: "Konto" },
  operatorOnboardTitle: "Die Stimme ist f\xFCr diesen Agenten noch nicht eingerichtet",
  operatorOnboardBody: "Bitten Sie den Betreiber dieses Agenten, die Einrichtung von Fish Audio abzuschlie\xDFen.",
  operatorBilledNote: "Die Vorschau spielt eine kurze H\xF6rprobe ab.",
  operatorCloneBilled: "Beim Klonen entsteht eine neue Stimme f\xFCr diesen Agenten.",
  operatorDesignBilled: "Jeder Entwurf erstellt neue Stimmen zur Auswahl.",
  onboardTitle: "Verbinden Sie Ihr Fish Audio-Konto",
  onboardBody: (profile) => `F\xFCr ${agentName8(profile)} wird ein Fish Audio API-Schl\xFCssel ben\xF6tigt.`,
  onboardFreeModel: "Neue Konten k\xF6nnen mit dem kostenlosen Modell s3-pro-free beginnen. Es gelten Fair-Use-Limits.",
  onboardStep1: "Erstellen Sie einen kostenlosen API-Schl\xFCssel auf fish.audio",
  onboardAgentKey: "W\xE4hlen Sie \u201EAPI-Schl\xFCssel eingeben\u201C, f\xFCgen Sie den Schl\xFCssel in den Fish Audio-Einstellungen dieses Agenten ein und speichern Sie ihn.",
  onboardStep2: "W\xE4hlen Sie \u201EAPI-Schl\xFCssel eingeben\u201C, f\xFCgen Sie den Schl\xFCssel unter Agent-Einstellungen in das Feld Fish Audio API key ein und speichern Sie. \xC4ltere Desktop-Versionen haben keine Einstellungen \u25B8 Plugins: Nutzen Sie dort das Zahnrad in der Zeile fish-audio unter F\xE4higkeiten \u25B8 Plugins.",
  getKey: "API-Schl\xFCssel erhalten",
  enterKey: "API-Schl\xFCssel eingeben",
  openPlugins: "Plugins \xF6ffnen",
  checkAgain: "Erneut pr\xFCfen",
  unreachable: (profile) => `Fish Audio f\xFCr ${agentName8(profile)} war nicht erreichbar`,
  search: "Stimmen suchen",
  language: "Sprache",
  anyLanguage: "Alle Sprachen",
  languages: {
    en: "Englisch",
    zh: "Chinesisch",
    ja: "Japanisch",
    ko: "Koreanisch",
    es: "Spanisch",
    fr: "Franz\xF6sisch",
    de: "Deutsch",
    it: "Italienisch",
    pt: "Portugiesisch",
    ru: "Russisch",
    ar: "Arabisch",
    nl: "Niederl\xE4ndisch",
    pl: "Polnisch"
  },
  favouritesOnly: "Favoriten",
  billedNote: "Eine neue H\xF6rprobe ist kostenpflichtig. Erneutes Abspielen aus dem Cache ist kostenlos.",
  previewText: "Vorschautext",
  previewTextPlaceholder: "Text eingeben, den jede Stimme vorlesen soll",
  previewTextHint: (n) => `Optional, bis zu ${n} Zeichen; leer spielt einen kurzen Standardsatz.`,
  preview: "Vorschau",
  stop: "Stoppen",
  use: "Verwenden",
  inUse: "In Verwendung",
  previewVoice: (title) => `${title} vorh\xF6ren`,
  stopVoice: (title) => `${title} stoppen`,
  deleteVoice: (title) => `${title} l\xF6schen`,
  favouriteVoice: (title) => `${title} als Favorit markieren`,
  unfavouriteVoice: (title) => `${title} aus Favoriten entfernen`,
  saveAsN: (n) => `Name ${n}`,
  emptyFile: (name) => `${name} ist leer.`,
  uses: (n) => `${compact(tag8, n)} ${plural(tag8, n, { one: "Nutzung", other: "Nutzungen" })}`,
  noVoices: "Keine passenden Stimmen",
  noFavourites: "Noch keine Favoriten",
  noFavouritesHint: "Markieren Sie eine Stimme in der Bibliothek mit einem Stern, um sie hier zu speichern.",
  prev: "Zur\xFCck",
  next: "Weiter",
  pageOf: (page) => `Seite ${page}`,
  usedVoice: (title, profile) => `${title} ist jetzt die Stimme f\xFCr ${agentName8(profile)}`,
  useOtherProvider: (provider) => `Ihr aktueller Text-zu-Sprache-Anbieter ist ${provider}. Wechseln Sie mit \`hermes tools\` \u25B8 Text-to-Speech \u25B8 Fish Audio.`,
  useProviderByOperator: (provider) => `Der Text-zu-Sprache-Anbieter dieses Agenten (${provider}) wird von seinem Betreiber festgelegt.`,
  loadFailed: "Stimmen konnten nicht geladen werden",
  retry: "Erneut versuchen",
  mineEmpty: "Sie haben noch keine Stimmen erstellt",
  mineEmptyHint: "Klonen Sie Ihre Stimme oder entwerfen Sie unter Erstellen eine neue.",
  delete: "L\xF6schen",
  editVoice: (title) => `${title} bearbeiten`,
  editTitle: (title) => `\u201E${title}\u201C bearbeiten`,
  voiceUpdated: (title) => `${title} aktualisiert`,
  descriptionTooLong: (n) => `K\xFCrze die Beschreibung auf ${n} Zeichen, um zu speichern.`,
  deleteTitle: (title) => `\u201E${title}\u201C l\xF6schen?`,
  deleteBody: "Dadurch wird die Stimme aus Ihrem Fish Audio-Konto entfernt. F\xFCr Agenten, die diese Stimme verwenden, muss eine andere Stimme ausgew\xE4hlt werden.",
  deleteConfirmLabel: (title) => `Geben Sie zur Best\xE4tigung \u201E${title}\u201C ein`,
  cancel: "Abbrechen",
  deleted: (title) => `${title} gel\xF6scht`,
  cloneTitle: "Stimme klonen",
  cloneBody: "Laden Sie 1\u20133 klare Aufnahmen einer einzelnen sprechenden Person hoch (MP3, WAV, OGG, WebM, FLAC oder MP4, jeweils bis zu 10 MB).",
  chooseFiles: "Audiodateien ausw\xE4hlen",
  voiceTitle: "Name der Stimme",
  descriptionOptional: "Beschreibung (optional)",
  consent: "Ich habe die Erlaubnis der sprechenden Person, diese Stimme zu klonen.",
  clone: "Stimme klonen",
  cloneBilled: "Das Klonen wird Ihrem Fish Audio-Konto berechnet.",
  uploading: (n, total, percent) => `Hochladen: ${n} von ${total} \xB7 ${percent} %`,
  cloning: "Stimme wird erstellt\u2026",
  cloned: (title) => `${title} erstellt. Sie finden die Stimme unter Meine Stimmen.`,
  operatorCloned: (title) => `${title} erstellt. Sie finden die Stimme in der Bibliothek unter Favoriten.`,
  tooMany: "W\xE4hlen Sie bis zu 3 Dateien aus.",
  tooLarge: (name) => `${name} ist gr\xF6\xDFer als 10 MB.`,
  agentChangedNothingSent: "Der ausgew\xE4hlte Agent hat sich ge\xE4ndert. Deshalb wurde nichts gesendet.",
  agentChanged: "Der ausgew\xE4hlte Agent hat sich ge\xE4ndert. Deshalb wurde das Hochladen gestoppt. Es wurde nichts an den anderen Agenten gesendet.",
  designTitle: "Stimme entwerfen",
  designBody: "Beschreiben Sie die gew\xFCnschte Stimme. Fish Audio erstellt einige Vorschl\xE4ge zur Auswahl.",
  designPlaceholder: "Eine britische Erz\xE4hlerin in den Vierzigern mit warmer, ruhiger und leicht rauer Stimme",
  design: "Stimmen entwerfen",
  designing: "Stimmen werden entworfen\u2026",
  designBilled: "Jeder Entwurf wird Ihrem Fish Audio-Konto berechnet.",
  candidate: (n) => `Vorschlag ${n}`,
  saveAs: "Name",
  save: "Stimme speichern",
  saved: (title) => `${title} gespeichert. Sie finden die Stimme unter Meine Stimmen.`,
  operatorSaved: (title) => `${title} gespeichert. Sie finden die Stimme in der Bibliothek unter Favoriten.`,
  savedNameAdded: (name, title) => `Der gespeicherte Name ${name} verweist jetzt auf ${title}.`,
  apiCredit: "API-Guthaben",
  lowCredit: "Guthaben niedrig \u2014 laden Sie es auf, damit Sprachantworten weiter funktionieren.",
  topUpsLine: (amount) => `Aufladungen insgesamt: ${usd(tag8, amount)}`,
  freeCredit: "Kostenloses Guthaben verf\xFCgbar",
  plan: "Tarif",
  planBalance: (balance, total) => `${number(tag8, balance)} von ${number(tag8, total)} Credits \xFCbrig`,
  renews: (date) => `Verl\xE4ngert sich am ${date}`,
  periodEnds: (date) => `Der aktuelle Zeitraum endet am ${date}`,
  noPlan: "Kein App-Tarif",
  planUnavailable: "Tarifdetails sind derzeit nicht verf\xFCgbar.",
  creditsSeparate: "App-Tarif-Credits und API-Guthaben sind getrennt. Sprachantworten verwenden API-Guthaben.",
  topUp: "API-Guthaben aufladen",
  plans: "Tarife",
  apiKeys: "API-Schl\xFCssel",
  chip: (credit) => `Fish ${credit}`,
  chipTip: "Fish Audio API-Guthaben",
  usd: (value) => usd(tag8, value),
  errors: {
    credential: (url) => `G\xFCltigen Fish Audio API-Schl\xFCssel einrichten: ${url}`,
    credentialAccess: (url) => `Fish Audio API-Schl\xFCssel und Zugriffsrechte pr\xFCfen: ${url}`,
    quota: (url) => `Fish Audio API-Guthaben aufladen: ${url}; App-Tarif und API haben getrennte Guthaben.`,
    rate_limit: `Fish Audio hat das Limit gleichzeitiger Anfragen erreicht. Nach Aufladebetrag: unter $100: 5, ab $100: 15, ab $1k: 50 gleichzeitige Anfragen. Sp\xE4ter erneut versuchen.`,
    availability: `Fish Audio ist nicht verf\xFCgbar. Sp\xE4ter erneut versuchen.`,
    invalid_request: `Fish Audio hat die Sprachanfrage abgelehnt. Stimme und Einstellungen pr\xFCfen.`,
    not_found: `Fish Audio konnte die angeforderte Stimme oder das Modell nicht finden.`,
    too_large: `Die Fish Audio-Anfrage ist zu gro\xDF. Weniger Text oder kleinere Referenzen verwenden.`,
    unsupported_media: `Fish Audio unterst\xFCtzt dieses Audioformat nicht.`,
    voice_not_found: (url) => `Die Stimm-ID wurde nicht gefunden oder ist in einem anderen Konto privat. Stimmen durchsuchen: ${url}.`,
    credentialOperator: `Die Zugangsdaten des Sprachdienstes wurden abgelehnt. Den Betreiber dieses Agenten kontaktieren.`,
    quotaOperator: `Das Guthaben des Sprachdienstes ist aufgebraucht. Den Betreiber dieses Agenten kontaktieren.`,
    rateLimitOperator: `Der Sprachdienst ist ausgelastet. In K\xFCrze erneut versuchen.`,
    error: `Etwas ist schiefgelaufen`,
    badChunkSize: `Das Gateway hat eine ung\xFCltige Upload-Blockgr\xF6\xDFe gesendet.`,
    code: (code) => ` Code: ${code}.`,
    freeEnded: " Bei einem Guthaben von 0 USD verwenden Sie s3-pro-free.",
    paidModel: (url) => ` Zu s3-pro wechseln und Guthaben aufladen: ${url}`,
    requestId: (id) => ` (Anfrage-ID ${id})`,
    fishTrace: (id) => ` (Fish-Trace ${id})`
  },
  refusals: {
    no_key: `Fish Audio ist f\xFCr dieses Profil noch nicht eingerichtet. Einen Schl\xFCssel unter Einstellungen \u25B8 Plugins \u25B8 Fish Audio \u25B8 Agent-Einstellungen (bei \xE4lteren Versionen: Zahnrad in der Zeile fish-audio unter F\xE4higkeiten \u25B8 Plugins) hinzuf\xFCgen oder \`hermes fish login\` auf dem Rechner mit Hermes ausf\xFChren.`,
    no_keyOperator: `Den Betreiber dieses Agenten bitten, Fish Audio fertig einzurichten.`,
    not_owner: `Nur Stimmen aus dem eigenen Fish Audio-Konto k\xF6nnen gel\xF6scht werden.`,
    gone: `Der Upload ist nicht mehr verf\xFCgbar; die Datei erneut hinzuf\xFCgen.`,
    bad_upload_id: `Die Upload-ID ist ung\xFCltig.`,
    consent: `Best\xE4tigen, dass der Sprecher dem Klonen seiner Stimme zugestimmt hat.`,
    managed: `Diese Einstellung wird vom Betreiber dieses Agenten festgelegt.`,
    io_error: `Der Upload-Ordner des Plugins ist kein gew\xF6hnlicher Ordner.`,
    chunk_too_large: `Der Upload-Block ist zu gro\xDF.`,
    offset: `Der Offset stimmt nicht mit den hochgeladenen Bytes \xFCberein.`,
    size_mismatch: `Ein Sample wurde nicht vollst\xE4ndig hochgeladen; erneut hinzuf\xFCgen.`,
    limit: `Pro Profil k\xF6nnen h\xF6chstens 50 Stimmnamen gespeichert werden.`
  },
  settings: {
    restart: "Starten Sie das Gateway dieses Agenten neu, um das Update von Fish Audio abzuschlie\xDFen.",
    voicesPage: "Seite \u201EStimmen\u201C",
    voiceSection: "Stimme",
    currentVoice: "Aktuelle Stimme",
    defaultVoice: "Fish-Standardstimme",
    change: "\xC4ndern",
    reset: "Zur\xFCcksetzen",
    resetDone: "Stimme auf den Fish-Standard zur\xFCckgesetzt",
    modelSection: "Sprachmodell",
    model: "Modell",
    modelHint: "Wird f\xFCr die Sprachantworten dieses Agenten verwendet.",
    defaultModel: "Fish-Standard",
    modelSaved: "Sprachmodell gespeichert",
    readingSpeed: "Lesegeschwindigkeit",
    saveSpeed: "Geschwindigkeit speichern",
    resetSpeed: "Lesegeschwindigkeit zur\xFCcksetzen",
    speedSaved: "Lesegeschwindigkeit gespeichert",
    namesSection: "Stimmennamen",
    namesHint: "Verwenden Sie Namen in jeder Schrift \xFCberall dort, wo Sie eine Stimmen-ID eingeben w\xFCrden, zum Beispiel /fish use \u732B.",
    noNames: "Noch keine Namen",
    addName: "Namen hinzuf\xFCgen",
    name: "Name",
    voice: "Stimme",
    voicePlaceholder: "Stimmen-ID oder gespeicherter Name",
    add: "Hinzuf\xFCgen",
    removeAlias: (name) => `${name} entfernen`,
    remove: "Entfernen",
    added: (name) => `${name} gespeichert`,
    updated: (name) => `${name} aktualisiert`,
    removed: (name) => `${name} entfernt`,
    badName: "Verwenden Sie 1\u201332 Buchstaben (beliebiger Schrift), Ziffern, kombinierende Zeichen, - oder _, beginnend mit einem Buchstaben. Stimmen-IDs und die W\xF6rter add, remove, list, current und default sind nicht erlaubt.",
    linksSection: "Links",
    fishAccount: "Fish Audio-Konto",
    agentSettingsNote: "API-Schl\xFCssel, Serveradresse, Streaming und Transport finden Sie unter Agent-Einstellungen.",
    managed: "Vom Betreiber dieses Agenten festgelegt",
    loadFailed: "Einstellungen konnten nicht geladen werden",
    agentChangedAfterSend: (profile) => `Der ausgew\xE4hlte Agent hat sich vor der Antwort ge\xE4ndert. Die \xC4nderung wurde f\xFCr ${agentName8(profile)} \xFCbernommen.`
  }
};

// src/desktop/locales/es.ts
var tag9 = "es";
var agentName9 = (profile) => profile && profile !== "default" ? profile : es.thisAgent;
var es = {
  thisAgent: "este agente",
  title: "Voces",
  navLabel: "Voces",
  paletteVoices: "Fish Audio: Voces",
  paletteAccount: "Fish Audio: Cuenta",
  poweredBy: "Fish Audio",
  paletteSetup: "Fish Audio \xB7 Configuraci\xF3n",
  voiceSettings: "Ajustes de voz",
  speech: "Voz",
  dictation: "Dictado",
  conversation: "Conversaci\xF3n",
  auto: "Autom\xE1tico",
  disabled: "Desactivado",
  chained: "Encadenado",
  hermesVoice: "Voz de Hermes",
  afterVerification: "Una vez verificada tu clave de API",
  replacesProvider: (provider) => `sustituye a ${provider}`,
  selectSpeech: "Usar Fish para la voz",
  selectDictation: "Usar Fish para dictar",
  speechEnabled: "Fish Audio ya lee las respuestas.",
  dictationEnabled: "Fish Audio ya transcribe el dictado.",
  replaceSpeech: (provider, profile) => `\xBFCambiar la voz de ${provider} a Fish Audio para ${profile}?`,
  replaceDictation: (provider, profile) => `\xBFCambiar el dictado de ${provider} a Fish Audio para ${profile}?`,
  providerCost: "El contenido futuro se enviar\xE1 a Fish Audio y puede generar cargos.",
  confirm: "Confirmar",
  providerChanged: "Los ajustes han cambiado. Revisa los proveedores y vuelve a intentarlo.",
  liveVoiceHint: (name) => `${name} usa su propia voz. Selecciona el modo encadenado en los ajustes de voz de Hermes para usar estos proveedores en la conversaci\xF3n.`,
  autoVoiceHint: "El modo autom\xE1tico usa GPT-Live, Grok o Gemini con su propia voz si alguno est\xE1 configurado. Selecciona el modo encadenado en los ajustes de voz de Hermes para usar estos proveedores en la conversaci\xF3n.",
  switchAgent: "Elige el mismo agente y equipo en el chat y la barra lateral para gestionar las voces.",
  savedForFish: "Guardada para Fish",
  savedVoice: (title) => `Se guard\xF3 ${title} para Fish Audio.`,
  switchSpeech: (provider) => `${provider} sigue leyendo las respuestas.`,
  replay: "Reproducir de nuevo",
  replayVoice: (title) => `Reproducir ${title} desde la cach\xE9`,
  playbackFailed: "No se pudo reproducir la muestra. Comprueba la salida de audio y vuelve a intentarlo.",
  designExpired: "Un dise\xF1o ha caducado. Puedes generar m\xE1s voces.",
  checkPlugin: "Comprueba que Fish Audio est\xE9 instalado y activado para este agente. Si acabas de activarlo, vuelve a intentarlo antes de reiniciar la puerta de enlace.",
  forAgent: (profile) => `Para ${agentName9(profile)}`,
  tabs: { library: "Biblioteca", mine: "Mis voces", create: "Crear", account: "Cuenta" },
  operatorOnboardTitle: "La voz a\xFAn no est\xE1 configurada para este agente",
  operatorOnboardBody: "Pide al operador de este agente que termine de configurar Fish Audio.",
  operatorBilledNote: "La vista previa reproduce una muestra breve.",
  operatorCloneBilled: "La clonaci\xF3n crea una voz nueva para este agente.",
  operatorDesignBilled: "Cada dise\xF1o crea nuevas voces candidatas.",
  onboardTitle: "Conecta tu cuenta de Fish Audio",
  onboardBody: (profile) => `Las voces necesitan una clave API de Fish Audio en ${agentName9(profile)}.`,
  onboardFreeModel: "Las cuentas nuevas pueden empezar con s3-pro-free, un modelo gratuito sujeto a l\xEDmites de uso razonable.",
  onboardStep1: "Crea una clave API gratuita en fish.audio",
  onboardAgentKey: "Elige Introducir clave de API, pega la clave en los ajustes de Fish Audio de este agente y gu\xE1rdala.",
  onboardStep2: "Elige Introducir clave de API, pega la clave en el campo Fish Audio API key de Ajustes del agente y gu\xE1rdala. Las versiones anteriores de Desktop no tienen Configuraci\xF3n \u25B8 Plugins: all\xED, usa el engranaje de la fila fish-audio en Capacidades \u25B8 Plugins.",
  getKey: "Obtener una clave API",
  enterKey: "Introducir clave de API",
  openPlugins: "Abrir Plugins",
  checkAgain: "Volver a comprobar",
  unreachable: (profile) => `No se pudo acceder a Fish Audio en ${agentName9(profile)}`,
  search: "Buscar voces",
  language: "Idioma",
  anyLanguage: "Todos los idiomas",
  languages: {
    en: "Ingl\xE9s",
    zh: "Chino",
    ja: "Japon\xE9s",
    ko: "Coreano",
    es: "Espa\xF1ol",
    fr: "Franc\xE9s",
    de: "Alem\xE1n",
    it: "Italiano",
    pt: "Portugu\xE9s",
    ru: "Ruso",
    ar: "\xC1rabe",
    nl: "Neerland\xE9s",
    pl: "Polaco"
  },
  favouritesOnly: "Favoritos",
  billedNote: "Generar una vista previa tiene coste. Volver a reproducir la muestra guardada es gratis.",
  previewText: "Texto de muestra",
  previewTextPlaceholder: "Escribe un texto para o\xEDr c\xF3mo lo lee cada voz",
  previewTextHint: (n) => `Opcional, hasta ${n} caracteres; vac\xEDo reproduce una frase breve predeterminada.`,
  preview: "Vista previa",
  stop: "Detener",
  use: "Usar",
  inUse: "En uso",
  previewVoice: (title) => `Escuchar ${title}`,
  stopVoice: (title) => `Detener ${title}`,
  deleteVoice: (title) => `Eliminar ${title}`,
  favouriteVoice: (title) => `A\xF1adir ${title} a favoritos`,
  unfavouriteVoice: (title) => `Quitar ${title} de favoritos`,
  saveAsN: (n) => `Nombre ${n}`,
  emptyFile: (name) => `${name} est\xE1 vac\xEDo.`,
  uses: (n) => `${compact(tag9, n)} ${plural(tag9, n, { one: "uso", other: "usos" })}`,
  noVoices: "No hay voces que coincidan",
  noFavourites: "A\xFAn no hay favoritos",
  noFavouritesHint: "Marca una voz con una estrella en la biblioteca para guardarla aqu\xED.",
  prev: "Anterior",
  next: "Siguiente",
  pageOf: (page) => `P\xE1gina ${page}`,
  usedVoice: (title, profile) => `${title} es ahora la voz de ${agentName9(profile)}`,
  useOtherProvider: (provider) => `Tu proveedor de texto a voz actual es ${provider}. C\xE1mbialo con \`hermes tools\` \u25B8 Text-to-Speech \u25B8 Fish Audio.`,
  useProviderByOperator: (provider) => `El proveedor de texto a voz de este agente (${provider}) lo establece su operador.`,
  loadFailed: "No se pudieron cargar las voces",
  retry: "Reintentar",
  mineEmpty: "A\xFAn no has creado ninguna voz",
  mineEmptyHint: "Clona tu voz o dise\xF1a una nueva en Crear.",
  delete: "Eliminar",
  editVoice: (title) => `Editar ${title}`,
  editTitle: (title) => `Editar \xAB${title}\xBB`,
  voiceUpdated: (title) => `${title} actualizado`,
  descriptionTooLong: (n) => `Acorta la descripci\xF3n a ${n} caracteres para guardar.`,
  deleteTitle: (title) => `\xBFEliminar \xAB${title}\xBB?`,
  deleteBody: "Esto elimina la voz de tu cuenta de Fish Audio. Habr\xE1 que seleccionar otra voz para los agentes que la usan.",
  deleteConfirmLabel: (title) => `Escribe \xAB${title}\xBB para confirmar`,
  cancel: "Cancelar",
  deleted: (title) => `${title} eliminada`,
  cloneTitle: "Clonar una voz",
  cloneBody: "Sube entre 1 y 3 grabaciones claras de una sola persona (MP3, WAV, OGG, WebM, FLAC o MP4, de hasta 10 MB cada una).",
  chooseFiles: "Elegir archivos de audio",
  voiceTitle: "Nombre de la voz",
  descriptionOptional: "Descripci\xF3n (opcional)",
  consent: "Tengo permiso de la persona que habla para clonar esta voz.",
  clone: "Clonar voz",
  cloneBilled: "La clonaci\xF3n se factura a tu cuenta de Fish Audio.",
  uploading: (n, total, percent) => `Subiendo ${n} de ${total} \xB7 ${percent} %`,
  cloning: "Creando la voz\u2026",
  cloned: (title) => `${title} creada. La encontrar\xE1s en Mis voces.`,
  operatorCloned: (title) => `${title} creada. La encontrar\xE1s en la Biblioteca, en Favoritos.`,
  tooMany: "Elige hasta 3 archivos.",
  tooLarge: (name) => `${name} supera los 10 MB.`,
  agentChangedNothingSent: "El agente seleccionado cambi\xF3, as\xED que no se envi\xF3 nada.",
  agentChanged: "El agente seleccionado cambi\xF3, as\xED que la subida se detuvo. No se envi\xF3 nada al otro agente.",
  designTitle: "Dise\xF1ar una voz",
  designBody: "Describe la voz que quieres. Fish Audio crea varias candidatas para que elijas.",
  designPlaceholder: "Una narradora brit\xE1nica de unos cuarenta a\xF1os, con voz c\xE1lida, pausada y ligeramente ronca",
  design: "Dise\xF1ar voces",
  designing: "Dise\xF1ando\u2026",
  designBilled: "Cada dise\xF1o se factura a tu cuenta de Fish Audio.",
  candidate: (n) => `Candidata ${n}`,
  saveAs: "Nombre",
  save: "Guardar voz",
  saved: (title) => `${title} guardada. La encontrar\xE1s en Mis voces.`,
  operatorSaved: (title) => `${title} guardada. La encontrar\xE1s en la Biblioteca, en Favoritos.`,
  savedNameAdded: (name, title) => `El nombre guardado ${name} ahora apunta a ${title}.`,
  apiCredit: "Cr\xE9dito API",
  lowCredit: "Saldo bajo \u2014 recarga para que las respuestas de voz sigan funcionando.",
  topUpsLine: (amount) => `Recargas acumuladas: ${usd(tag9, amount)}`,
  freeCredit: "Cr\xE9dito gratuito disponible",
  plan: "Plan",
  planBalance: (balance, total) => `Quedan ${number(tag9, balance)} de ${number(tag9, total)} cr\xE9ditos`,
  renews: (date) => `Se renueva el ${date}`,
  periodEnds: (date) => `El periodo actual termina el ${date}`,
  noPlan: "Sin plan de la app",
  planUnavailable: "Los detalles del plan no est\xE1n disponibles ahora mismo.",
  creditsSeparate: "Los cr\xE9ditos del plan de la app y los cr\xE9ditos API son independientes. Las respuestas de voz usan cr\xE9dito API.",
  topUp: "Recargar cr\xE9dito API",
  plans: "Planes",
  apiKeys: "Claves API",
  chip: (credit) => `Fish ${credit}`,
  chipTip: "Cr\xE9dito API de Fish Audio",
  usd: (value) => usd(tag9, value),
  errors: {
    credential: (url) => `Configura una clave API v\xE1lida de Fish Audio: ${url}`,
    credentialAccess: (url) => `Revisa tu clave API de Fish Audio y sus permisos de acceso: ${url}`,
    quota: (url) => `Recarga los cr\xE9ditos API de Fish Audio: ${url}; los cr\xE9ditos del plan de la app y de la API son independientes.`,
    rate_limit: `Se alcanz\xF3 el l\xEDmite de solicitudes simult\xE1neas de Fish Audio. Seg\xFAn las recargas: menos de $100: 5, desde $100: 15, desde $1k: 50 solicitudes simult\xE1neas. Int\xE9ntalo m\xE1s tarde.`,
    availability: `Fish Audio no est\xE1 disponible. Int\xE9ntalo m\xE1s tarde.`,
    invalid_request: `Fish Audio rechaz\xF3 la solicitud de s\xEDntesis. Revisa la voz y los ajustes.`,
    not_found: `Fish Audio no encontr\xF3 la voz o el modelo solicitado.`,
    too_large: `La solicitud a Fish Audio es demasiado grande. Usa menos texto o referencias m\xE1s peque\xF1as.`,
    unsupported_media: `Fish Audio no admite este formato de audio.`,
    voice_not_found: (url) => `El ID de voz no existe o es privado de otra cuenta. Explora las voces en ${url}.`,
    credentialOperator: `El servicio de voz rechaz\xF3 las credenciales. Contacta con el operador de este agente.`,
    quotaOperator: `El servicio de voz no tiene cr\xE9dito. Contacta con el operador de este agente.`,
    rateLimitOperator: `El servicio de voz est\xE1 ocupado. Int\xE9ntalo de nuevo en unos instantes.`,
    error: `Algo sali\xF3 mal`,
    badChunkSize: `La pasarela envi\xF3 un tama\xF1o de bloque de carga no v\xE1lido.`,
    code: (code) => ` C\xF3digo: ${code}.`,
    freeEnded: " Si tu saldo es de 0 USD, usa s3-pro-free.",
    paidModel: (url) => ` Cambia a s3-pro y recarga: ${url}`,
    requestId: (id) => ` (ID de solicitud ${id})`,
    fishTrace: (id) => ` (traza de Fish ${id})`
  },
  refusals: {
    no_key: `Fish Audio a\xFAn no est\xE1 configurado para este perfil. A\xF1ade una clave en Configuraci\xF3n \u25B8 Plugins \u25B8 Fish Audio \u25B8 Ajustes del agente (en versiones anteriores: el engranaje de la fila fish-audio en Capacidades \u25B8 Plugins), o ejecuta \`hermes fish login\` en la m\xE1quina donde se ejecuta Hermes.`,
    no_keyOperator: `Pide al operador de este agente que termine de configurar Fish Audio.`,
    not_owner: `Solo puedes eliminar voces creadas por tu cuenta de Fish Audio.`,
    gone: `La carga ya no est\xE1 disponible; a\xF1ade el archivo de nuevo.`,
    bad_upload_id: `El identificador de carga no es v\xE1lido.`,
    consent: `Confirma que tienes permiso del hablante para clonar esta voz.`,
    managed: `El operador de este agente controla este ajuste.`,
    io_error: `La carpeta de carga del plugin no es una carpeta normal.`,
    chunk_too_large: `El bloque de carga es demasiado grande.`,
    offset: `El desplazamiento no coincide con los bytes cargados.`,
    size_mismatch: `Una muestra no termin\xF3 de cargarse; a\xF1\xE1dela de nuevo.`,
    limit: `Puedes guardar hasta 50 nombres de voz por perfil.`
  },
  settings: {
    restart: "Reinicia la pasarela de este agente para terminar de actualizar Fish Audio.",
    voicesPage: "P\xE1gina de voces",
    voiceSection: "Voz",
    currentVoice: "Voz actual",
    defaultVoice: "Voz predeterminada de Fish",
    change: "Cambiar",
    reset: "Restablecer",
    resetDone: "Voz restablecida a la predeterminada de Fish",
    modelSection: "Modelo de voz",
    model: "Modelo",
    modelHint: "Se usa para las respuestas de voz de este agente.",
    defaultModel: "Predeterminado de Fish",
    modelSaved: "Modelo de voz guardado",
    readingSpeed: "Velocidad de lectura",
    saveSpeed: "Guardar velocidad",
    resetSpeed: "Restablecer velocidad de lectura",
    speedSaved: "Velocidad de lectura guardada",
    namesSection: "Nombres de voces",
    namesHint: "Usa un nombre en cualquier escritura donde escribir\xEDas un ID de voz, por ejemplo /fish use \u732B.",
    noNames: "A\xFAn no hay nombres",
    addName: "A\xF1adir un nombre",
    name: "Nombre",
    voice: "Voz",
    voicePlaceholder: "ID de voz o nombre guardado",
    add: "A\xF1adir",
    removeAlias: (name) => `Eliminar ${name}`,
    remove: "Quitar",
    added: (name) => `${name} guardado`,
    updated: (name) => `${name} actualizado`,
    removed: (name) => `${name} quitado`,
    badName: "Usa de 1 a 32 letras (de cualquier escritura), d\xEDgitos, marcas combinantes, - o _, empezando por una letra. No se permiten IDs de voz ni las palabras add, remove, list, current y default.",
    linksSection: "Enlaces",
    fishAccount: "Cuenta de Fish Audio",
    agentSettingsNote: "La clave de API, la direcci\xF3n del servidor, el streaming y el transporte est\xE1n en Ajustes del agente.",
    managed: "Lo define el operador de este agente",
    loadFailed: "No se pudieron cargar los ajustes",
    agentChangedAfterSend: (profile) => `El agente seleccionado cambi\xF3 antes de que llegara la respuesta. El cambio se aplic\xF3 a ${agentName9(profile)}.`
  }
};

// src/desktop/plugin.tsx
import { jsx as jsx7 } from "react/jsx-runtime";
var PROBE_INTERVAL_MS = 6e4;
var ACCOUNT_REFRESH_MS = 5 * 6e4;
function openTab(tab) {
  $tab.set(tab);
  host9.navigate(PAGE_PATH);
}
function CreditChip() {
  const t = usePluginI18n8(PLUGIN_ID);
  const account = useValue8($account);
  if (!account) return null;
  return /* @__PURE__ */ jsx7(
    "button",
    {
      "aria-label": t("chipTip"),
      onClick: () => openTab("account"),
      style: {
        alignItems: "center",
        background: "transparent",
        border: 0,
        color: account.low ? "var(--ui-orange)" : "var(--ui-text-tertiary)",
        cursor: "pointer",
        display: "inline-flex",
        fontSize: "0.6875rem",
        fontVariantNumeric: "tabular-nums",
        gap: 4,
        height: "100%",
        padding: "0 6px"
      },
      title: account.low ? t("lowCredit") : t("chipTip"),
      type: "button",
      children: t("chip", t("usd", account.credit))
    }
  );
}
function registerAvailabilityGate(ctx) {
  const activation = activationGate();
  let removers = null;
  let accountRemovers = null;
  let retries = 0;
  let cancelRetry;
  let disposed = false;
  let generation = 0;
  let accountAt = 0;
  let forcePending = false;
  let pin = currentPin();
  let ambiguous = ambiguousRoute();
  $available.set(null);
  $account.set(null);
  $availableError.set(null);
  const show = (available, account = false) => {
    if (disposed) return;
    if (available && !removers) {
      removers = [
        ctx.register({
          id: "nav",
          area: SIDEBAR_NAV_AREA,
          order: 46,
          data: { codicon: "unmute", label: ctx.i18n.t("navLabel"), path: PAGE_PATH }
        }),
        ctx.register({
          id: "palette-voices",
          area: PALETTE_AREA,
          data: { id: "fish-audio.voices", keywords: ["fish", "voice", "tts"], label: ctx.i18n.t("paletteVoices"), run: () => openTab("library") }
        })
      ];
    } else if (!available && removers) {
      removers.forEach((remove) => remove());
      removers = null;
    }
    if (available && account && !accountRemovers) {
      accountRemovers = [
        ctx.register({ id: "credit", area: STATUSBAR_AREAS.right, order: 70, render: () => /* @__PURE__ */ jsx7(CreditChip, {}) }),
        ctx.register({
          id: "palette-account",
          area: PALETTE_AREA,
          data: { id: "fish-audio.account", keywords: ["fish", "credit", "balance"], label: ctx.i18n.t("paletteAccount"), run: () => openTab("account") }
        })
      ];
    } else if ((!available || !account) && accountRemovers) {
      accountRemovers.forEach((remove) => remove());
      accountRemovers = null;
    }
  };
  const probe = (force = false, settingsSaved = false) => {
    if (disposed || ambiguousRoute()) return Promise.resolve();
    if (force) {
      forcePending = true;
      $availableError.set(null);
    }
    const mine = ++generation;
    return ctx.rest("/available").then(
      async (res) => {
        if (mine !== generation || disposed) return;
        cancelRetry?.();
        cancelRetry = void 0;
        retries = 0;
        $availableError.set(null);
        const free_model = res?.free_model === "active" || res?.free_model === "ending" || res?.free_model === "ended" ? res.free_model : void 0;
        const previous = $available.get();
        const lastSave = previous && previous.lastSave;
        if (ambiguousRoute() || !samePin(pin, currentPin())) return;
        const activating = activation.observe(res ?? {}, settingsSaved);
        const activated = activating && await activating;
        if (mine !== generation || disposed) return;
        const setup = activated?.setup ?? res?.setup;
        $available.set({
          key: res?.key === true,
          version: String(res?.version ?? ""),
          account: res?.account !== false,
          ...free_model && { free_model },
          ...setup ? { setup } : res?.key && lastSave ? { lastSave } : {}
        });
        show(true, res?.key === true && res?.account !== false);
        if (res?.key !== true || res?.account === false) {
          $account.set(null);
          return;
        }
        if (activating) {
          forcePending = false;
          accountAt = Date.now();
          $account.set(activated?.account ?? null);
          return;
        }
        if (!forcePending && $account.get() !== null && Date.now() - accountAt < ACCOUNT_REFRESH_MS) return;
        accountAt = Date.now();
        return ctx.rest("/account").then(
          (account) => {
            if (mine === generation && !disposed) {
              forcePending = false;
              $account.set(account?.ok ? account : null);
            }
          },
          () => void 0
        );
      },
      (error) => {
        if (mine !== generation || disposed) return;
        if (!isNotFoundError(error)) {
          if (!$available.get()) {
            $available.set(null);
            $availableError.set(error);
            if (!cancelRetry && retries < 3) {
              const epoch2 = currentAgentEpoch();
              cancelRetry = ctx.setTimeout(() => {
                if (disposed || epoch2 !== currentAgentEpoch()) return;
                cancelRetry = void 0;
                if ($available.get() === null) void probe();
              }, [5e3, 15e3, 3e4][retries++]);
            }
          }
          return;
        }
        cancelRetry?.();
        cancelRetry = void 0;
        $availableError.set(null);
        activation.reset();
        $available.set(false);
        $account.set(null);
        show(false);
      }
    );
  };
  const registerSetup = () => ctx.register({
    id: "palette-setup",
    area: PALETTE_AREA,
    order: 90,
    data: {
      id: "fish-audio.setup",
      keywords: ["fish", "setup", "voice"],
      label: ctx.i18n.t("paletteSetup"),
      run: () => {
        openTab("setup");
        void probe();
      }
    }
  });
  let removeSetup = registerSetup();
  void probe(true);
  const stopInterval = ctx.setInterval(() => void probe(), PROBE_INTERVAL_MS);
  const onAgentChange = () => {
    if (disposed) return;
    const next = currentPin();
    const conflict = ambiguousRoute();
    if (samePin(pin, next) && ambiguous === conflict) return;
    pin = next;
    ambiguous = conflict;
    generation++;
    activation.reset();
    endAgentOperations();
    releasePlayback();
    cancelRetry?.();
    cancelRetry = void 0;
    retries = 0;
    $account.set(null);
    $available.set(null);
    $availableError.set(null);
    show(false);
    void probe(true);
  };
  const stops = [host9.state.profile.listen(onAgentChange), host9.state.connectionId.listen(onAgentChange), ctx.i18n.onLocaleChange(() => {
    if (disposed) return;
    removeSetup();
    removeSetup = registerSetup();
    if (!removers) return;
    const accountShown = accountRemovers !== null;
    show(false);
    show(true, accountShown);
  }), stopInterval];
  const { focusedSessionOwner, focusedStoredSessionId, gateway, gatewayProfile } = host9.state;
  if (focusedSessionOwner) stops.push(focusedSessionOwner.listen(onAgentChange));
  if (focusedStoredSessionId) stops.push(focusedStoredSessionId.listen(onAgentChange));
  if (gatewayProfile) stops.push(gatewayProfile.listen(onAgentChange));
  if (gateway) stops.push(gateway.listen((state) => {
    if (state === "open") void probe();
  }));
  if (ctx.onEvent) stops.push(ctx.onEvent("plugin.fish-audio.settings.changed", () => void probe(false, true)));
  const onReturn = () => {
    if (window.location.hash.startsWith("#" + PAGE_PATH)) void probe();
  };
  window.addEventListener("hashchange", onReturn);
  window.addEventListener("focus", onReturn);
  stops.push(() => window.removeEventListener("hashchange", onReturn), () => window.removeEventListener("focus", onReturn));
  const end = (hide = false) => {
    if (disposed) return;
    if (hide) {
      show(false);
      removeSetup();
    }
    disposed = true;
    activation.reset();
    cancelRetry?.();
    stops.forEach((stop2) => stop2());
  };
  ctx.onDispose(() => end());
  return { probe, end };
}
function registerSettingsPage(ctx) {
  const remove = ctx.registerSettingsPage?.({ id: "fish-audio", title: "Fish Audio", icon: "unmute", render: () => /* @__PURE__ */ jsx7(SettingsPage, {}) });
  if (!remove) return () => void 0;
  let disposed = false;
  const end = () => {
    if (disposed) return;
    disposed = true;
    remove();
  };
  ctx.onDispose(end);
  return end;
}
var deactivate;
var plugin = {
  id: PLUGIN_ID,
  name: "Fish Audio",
  description: "A Voices page for Fish Audio: search and preview the voice library, use a voice, clone or design voices, and see your account.",
  register(ctx) {
    deactivate?.();
    ctx.i18n.register({ en, zh, "zh-hant": zhHant, ja, ar, ru, fr, de, es });
    bindContext(ctx);
    ctx.register({
      id: "page",
      area: ROUTES_AREA,
      data: { path: PAGE_PATH },
      render: () => /* @__PURE__ */ jsx7(VoicesPage, {})
    });
    const endPage = registerSettingsPage(ctx);
    const gate = registerAvailabilityGate(ctx);
    setRefresher(gate.probe);
    ctx.onDispose(releasePlayback);
    ctx.onDispose(endAgentOperations);
    const mine = () => {
      endPage();
      gate.end(true);
      endAgentOperations();
      releasePlayback();
    };
    deactivate = mine;
    ctx.onDispose(() => {
      if (deactivate === mine) deactivate = void 0;
    });
  }
};
var plugin_default = plugin;
export {
  PAGE_PATH,
  PLUGIN_ID,
  plugin_default as default,
  isNotFoundError,
  openTab,
  registerAvailabilityGate,
  registerSettingsPage
};
