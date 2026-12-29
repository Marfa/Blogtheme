/**
 * Rewrite leftover storage.ghost.io image URLs to the locale Ghost host.
 * If that request fails, retry the same path on img.themarfa.name.
 * Live pages use the inline copy in default.hbs; this file is the source reference.
 */
(function () {
  var CDN = "https://storage.ghost.io";
  var RU_PREFIX = CDN + "/c/71/cf/71cf070c-b8aa-467e-9efd-cf18f7dcf253";
  var EN_PREFIX = CDN + "/c/31/c7/31c7da9c-f519-464c-9a3b-2d4144b557a6";
  var RU_HOST = "https://blog.themarfa.name";
  var EN_HOST = "https://en.blog.themarfa.name";
  var PROXY = "https://img.themarfa.name";
  var ATTR = "data-ghost-img-local";

  function urlHasPrefix(url, prefix) {
    if (!url || url.indexOf(prefix) !== 0) return false;
    if (url.length === prefix.length) return true;
    var c = url.charAt(prefix.length);
    return c === "/" || c === "?" || c === "#";
  }

  function toLocal(url) {
    if (!url) return url;
    if (urlHasPrefix(url, RU_PREFIX)) return RU_HOST + url.slice(RU_PREFIX.length);
    if (urlHasPrefix(url, EN_PREFIX)) return EN_HOST + url.slice(EN_PREFIX.length);
    if (urlHasPrefix(url, CDN)) return PROXY + url.slice(CDN.length);
    return url;
  }

  function toProxy(url) {
    if (!url) return url;
    if (urlHasPrefix(url, RU_HOST)) return PROXY + url.slice(RU_HOST.length);
    if (urlHasPrefix(url, EN_HOST)) return PROXY + url.slice(EN_HOST.length);
    if (urlHasPrefix(url, CDN)) return PROXY + url.slice(CDN.length);
    return url;
  }

  function rewriteSrcset(srcset, mapFn) {
    if (!srcset) return srcset;
    return srcset
      .split(",")
      .map(function (part) {
        var bits = part.trim().split(/\s+/);
        if (!bits.length) return part;
        bits[0] = mapFn(bits[0]);
        return bits.join(" ");
      })
      .join(", ");
  }

  function srcsetNeeds(srcset, mapFn) {
    if (!srcset) return false;
    var parts = srcset.split(",");
    for (var i = 0; i < parts.length; i++) {
      var u = parts[i].trim().split(/\s+/)[0];
      if (mapFn(u) !== u) return true;
    }
    return false;
  }

  function apply(el, mapFn) {
    if (!el) return;
    var src = el.getAttribute("src") || "";
    var srcset = el.getAttribute("srcset") || "";
    var changed = false;
    if (src && mapFn(src) !== src) {
      el.setAttribute("src", mapFn(src));
      changed = true;
    }
    if (srcset && srcsetNeeds(srcset, mapFn)) {
      el.setAttribute("srcset", rewriteSrcset(srcset, mapFn));
      changed = true;
    }
    if (changed) el.setAttribute(ATTR, "1");
  }

  function rewriteTree(root, mapFn) {
    if (!root || root.nodeType !== 1) return;
    if (root.tagName === "IMG" || root.tagName === "SOURCE") apply(root, mapFn);
    if (!root.querySelectorAll) return;
    var imgs = root.querySelectorAll("img, source[srcset]");
    for (var i = 0; i < imgs.length; i++) apply(imgs[i], mapFn);
  }

  function onError(ev) {
    var t = ev.target;
    if (!t || (t.tagName !== "IMG" && t.tagName !== "SOURCE")) return;
    var probe = t.currentSrc || t.getAttribute("src") || t.getAttribute("srcset") || "";
    if (urlHasPrefix(probe, PROXY)) return;
    if (
      urlHasPrefix(probe, RU_HOST + "/content/") ||
      urlHasPrefix(probe, EN_HOST + "/content/") ||
      urlHasPrefix(probe, CDN) ||
      t.getAttribute(ATTR) === "1"
    ) {
      apply(t, toProxy);
    }
  }

  document.addEventListener("error", onError, true);

  if (typeof MutationObserver !== "undefined") {
    var obs = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var nodes = mutations[i].addedNodes;
        for (var j = 0; j < nodes.length; j++) rewriteTree(nodes[j], toLocal);
      }
    });
    obs.observe(document.documentElement, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      rewriteTree(document.documentElement, toLocal);
    });
  } else {
    rewriteTree(document.documentElement, toLocal);
  }
})();
