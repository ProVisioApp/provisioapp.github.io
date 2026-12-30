(() => {
  "use strict";
  if (
    location.origin !== "https://provisioapp.github.io" ||
    !["/", "/index.html"].includes(location.pathname) ||
    navigator.webdriver ||
    navigator.globalPrivacyControl ||
    navigator.doNotTrack === "1" ||
    window.doNotTrack === "1"
  )
    return;

  // Only a fixed label may leave the browser. Never send the referring URL.
  function source() {
    if (!document.referrer) return "direct";
    try {
      const host = new URL(document.referrer).hostname;
      if (host === location.hostname) return "internal";
      const sources = {
        github: ["github.com"],
        google: ["google.com", "google.com.ua"],
        search: ["bing.com", "duckduckgo.com", "search.brave.com", "yahoo.com"],
        telegram: ["t.me", "telegram.org"],
        youtube: ["youtube.com", "youtu.be"],
        instagram: ["instagram.com"],
        facebook: ["facebook.com", "fb.com", "messenger.com"],
        tiktok: ["tiktok.com"],
        discord: ["discord.com"],
        chatgpt: ["chatgpt.com", "chat.openai.com"],
      };
      for (const [name, domains] of Object.entries(sources)) {
        if (domains.some((d) => host === d || host.endsWith("." + d)))
          return name;
      }
    } catch {}
    return "other";
  }

  function count(path) {
    // Keep the native GitHub links fully functional even if the counter is blocked.
    try {
      fetch("https://provisio-visits.provisio.workers.dev/" + path, {
        method: "POST",
        credentials: "omit",
        referrerPolicy: "origin",
        keepalive: true,
        redirect: "error",
      }).catch(() => {});
    } catch {}
  }

  let seen = false;
  function visible() {
    if (seen || document.visibilityState !== "visible" || document.prerendering)
      return;
    seen = true;
    count("view/" + source());
    document.removeEventListener("visibilitychange", visible);
    document.removeEventListener("prerenderingchange", visible);
  }
  document.addEventListener("visibilitychange", visible);
  document.addEventListener("prerenderingchange", visible);
  visible();

  const last = new WeakMap();
  function download(e) {
    if (
      !e.isTrusted ||
      e.defaultPrevented ||
      e.button !== (e.type === "auxclick" ? 1 : 0)
    )
      return;
    const link = e.target.closest?.("a.download[data-install]");
    if (
      !link ||
      link.origin !== "https://github.com" ||
      !/^\/ProVisioApp\/provisioapp\.github\.io\/releases\/download\/[^/]+\/[^/]+\.exe$/i.test(
        link.pathname,
      )
    )
      return;
    const now = performance.now();
    if (now - (last.get(link) ?? -Infinity) < 1000) return;
    last.set(link, now);
    count("click/" + link.dataset.install);
  }
  document.addEventListener("click", download, { passive: true });
  document.addEventListener("auxclick", download, { passive: true });
})();
