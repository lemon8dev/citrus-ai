/* Citrus AI — in-browser engine.
   Runs a small instruction-tuned model (Qwen3-0.6B, 8-bit ONNX) right inside the
   page with transformers.js on WebAssembly. No server, no account and no API
   key: the model files are fetched once from Hugging Face (about 590 MB, cached
   by the browser afterwards) and every reply is computed on this device.

   Exposes window.CITRUS_BROWSER_ENGINE:
     isSupported()            → boolean
     isReady()                → true once the model is loaded in memory
     load(onProgress)         → Promise (resolves when ready)
     generate(messages, opts) → Promise<string>
     progressText(event)      → short status line for the settings panel */
window.CITRUS_BROWSER_ENGINE = (function () {
  "use strict";

  const LIB_URL = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2";
  const MODEL_ID = "onnx-community/Qwen3-0.6B-ONNX";
  // WebAssembly + 8-bit weights: works in every modern browser (no WebGPU
  // needed) and gives the most reliable answers. Roughly 590 MB one-time
  // download, cached after that.
  const DEVICE = "wasm";
  const DTYPE = "q8";

  let lib = null;
  let libPromise = null;
  let generator = null;
  let modelPromise = null;
  let progressListener = null;
  let files = {};
  let lastPct = 0;

  function isSupported() {
    return typeof window !== "undefined" &&
      typeof WebAssembly === "object" &&
      typeof fetch === "function" &&
      typeof Promise === "function";
  }

  function isReady() {
    return !!generator;
  }

  function emit(phase, pct) {
    if (!progressListener) return;
    try { progressListener({ phase: phase, pct: pct }); } catch (e) { /* ignore */ }
  }

  function totalPct() {
    let loaded = 0;
    let total = 0;
    Object.keys(files).forEach((k) => {
      const f = files[k];
      if (f && f.total) {
        total += f.total;
        loaded += Math.min(f.loaded || 0, f.total);
      }
    });
    return total ? Math.min(99, Math.floor((loaded / total) * 100)) : 0;
  }

  function handleProgress(p) {
    if (!p) return;
    if (p.status === "progress" && p.file) {
      const prev = files[p.file] || { loaded: 0, total: 0 };
      files[p.file] = {
        loaded: typeof p.loaded === "number" ? p.loaded : prev.loaded,
        total: p.total || prev.total
      };
      // The first file is tiny (config.json), so keep the bar moving only
      // forwards instead of jumping to 99% and back down as more files appear.
      const pct = totalPct();
      if (pct > lastPct) {
        lastPct = pct;
        emit("download", pct);
      }
    } else if (p.status === "ready") {
      emit("start", 99);
    }
  }

  function progressText(ev) {
    if (!ev) return "Loading CitrusAI…";
    if (ev.phase === "download") return "Loading CitrusAI… " + ev.pct + "%";
    if (ev.phase === "library") return "Starting CitrusAI…";
    if (ev.phase === "start") return "Waking CitrusAI…";
    if (ev.phase === "ready") return "Running · in-browser engine";
    return "Loading CitrusAI…";
  }

  function loadLib() {
    if (lib) return Promise.resolve(lib);
    if (!libPromise) {
      libPromise = import(LIB_URL).then((mod) => {
        lib = mod;
        try { if (mod.env) mod.env.allowLocalModels = false; } catch (e) { /* ignore */ }
        return mod;
      }).catch((err) => {
        libPromise = null;
        throw new Error("couldn't load the engine library (" + (err && err.message ? err.message : err) + ")");
      });
    }
    return libPromise;
  }

  function load(onProgress) {
    if (onProgress) progressListener = onProgress;
    if (generator) return Promise.resolve(generator);
    if (modelPromise) return modelPromise;
    files = {};
    lastPct = 0;
    emit("library", 0);
    modelPromise = (async () => {
      const mod = await loadLib();
      const pipe = await mod.pipeline("text-generation", MODEL_ID, {
        device: DEVICE,
        dtype: DTYPE,
        progress_callback: handleProgress
      });
      generator = pipe;
      emit("ready", 100);
      return pipe;
    })().catch((err) => {
      modelPromise = null;
      generator = null;
      const msg = err && err.message ? err.message : String(err);
      throw new Error(msg.length > 140 ? msg.slice(0, 137) + "…" : msg);
    });
    return modelPromise;
  }

  function buildPrompt(tokenizer, messages) {
    // Qwen3 thinks out loud unless thinking is switched off; /no_think keeps
    // replies direct (and much faster in the browser).
    try {
      const out = tokenizer.apply_chat_template(messages, {
        tokenize: false, add_generation_prompt: true, enable_thinking: false
      });
      if (typeof out === "string" && out) {
        // Some tokenizer builds ignore enable_thinking; make sure it's off.
        return /<think\s*>\s*$/.test(out) ? out + "\n\n</think>\n\n" : out;
      }
    } catch (e) { /* fall back to the Qwen3 chat format below */ }
    return messages
      .map((m) => "<|im_start|>" + m.role + "\n" + m.content + "<|im_end|>")
      .join("\n") + "\n<|im_start|>assistant\n<think>\n\n</think>\n\n";
  }

  async function generate(messages, opts) {
    opts = opts || {};
    if (!isReady()) await load();
    if (!lib || !generator) throw new Error("engine not ready");
    const pipe = generator;
    const prompt = buildPrompt(pipe.tokenizer, messages);
    const maxNew = Math.max(16, Math.min(800, opts.maxNewTokens || 150));
    const temperature = typeof opts.temperature === "number" ? opts.temperature : 0.7;
    let text = "";
    const streamer = new lib.TextStreamer(pipe.tokenizer, {
      skip_prompt: true,
      skip_special_tokens: true,
      callback_function: (chunk) => { text += chunk; }
    });
    await pipe(prompt, {
      max_new_tokens: maxNew,
      do_sample: true,
      temperature: temperature,
      top_p: 0.8,
      top_k: 20,
      repetition_penalty: 1.05,
      streamer: streamer
    });
    // If the model slipped into a thinking block anyway, keep only the answer.
    const reply = String(text || "").replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/^\s+|\s+$/g, "");
    if (!reply) throw new Error("empty reply");
    return reply;
  }

  return {
    MODEL_ID: MODEL_ID,
    isSupported: isSupported,
    isReady: isReady,
    load: load,
    generate: generate,
    progressText: progressText
  };
})();
