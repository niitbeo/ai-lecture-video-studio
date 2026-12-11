#!/usr/bin/env python3
"""
Lightweight Local Offline Vietnamese TTS + Multilingual Subtitle Translator Server.
- VieNeu-TTS ONNX v3 Turbo (48 kHz studio Vietnamese audio, 0 PyTorch, 0 VND)
- NLLB-200-distilled-600M CTranslate2 INT8 (200 languages offline VI -> EN/JA/..., 0 PyTorch, 0 VND)

Endpoints:
  GET  /health           -> { ok, engine, voices: [{ id, label }], sampleRate, translator }
  POST /tts              -> body: { text, voice?, denoise? } -> audio/wav bytes
  GET  /translate/health -> { ok, available, loaded, engine, modelDir }
  POST /translate        -> body: { texts: string[], sourceLang?, targetLang } -> { translations, elapsedMs, engine }
"""

import io
import os
import re
import threading
import time
from typing import Optional

import soundfile as sf
from fastapi import FastAPI, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel
from vieneu import Vieneu

os.environ.setdefault("HF_HUB_OFFLINE", "1")

app = FastAPI(title="Local VieNeu-TTS & Offline NLLB Translator", version="1.1.0")

_lock = threading.Lock()
_tts: Optional[Vieneu] = None
_voice_cache: dict[str, dict] = {}
_voices_list: list[dict[str, str]] = []
_sample_rate = 48000

_tr_lock = threading.Lock()
_translator = None
_sp_processor = None
_NLLB_MODEL_DIR = os.environ.get(
    "LOCAL_NLLB_DIR",
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "models", "nllb-200-distilled-600M-int8"),
)

_LANG_ALIAS = {
    "vi": "vie_Latn",
    "vie": "vie_Latn",
    "en": "eng_Latn",
    "eng": "eng_Latn",
    "ja": "jpn_Jpan",
    "jp": "jpn_Jpan",
    "jpn": "jpn_Jpan",
    "ko": "kor_Hang",
    "zh": "zho_Hans",
    "fr": "fra_Latn",
    "de": "deu_Latn",
    "es": "spa_Latn",
}


def _nllb_files_ready() -> bool:
    return (
        os.path.isfile(os.path.join(_NLLB_MODEL_DIR, "model.bin"))
        and os.path.isfile(os.path.join(_NLLB_MODEL_DIR, "sentencepiece.bpe.model"))
    )


def get_translator():
    global _translator, _sp_processor
    if _translator is not None and _sp_processor is not None:
        return _translator, _sp_processor
    if not _nllb_files_ready():
        raise HTTPException(
            status_code=503,
            detail=f"Chưa có model NLLB-200 offline tại {_NLLB_MODEL_DIR}.",
        )
    with _tr_lock:
        if _translator is None or _sp_processor is None:
            t0 = time.perf_counter()
            import ctranslate2
            import sentencepiece as spm

            _sp_processor = spm.SentencePieceProcessor(
                model_file=os.path.join(_NLLB_MODEL_DIR, "sentencepiece.bpe.model")
            )
            _translator = ctranslate2.Translator(
                _NLLB_MODEL_DIR,
                device="cpu",
                compute_type="int8",
                intra_threads=4,
                inter_threads=2,
            )
            print(
                f"[local-nllb] Loaded NLLB-200-600M INT8 in {time.perf_counter() - t0:.2f}s",
                flush=True,
            )
    return _translator, _sp_processor


def _split_sentences(text: str) -> list[str]:
    clean = re.sub(r"\s+", " ", (text or "").strip())
    if not clean:
        return []
    # Split cleanly at sentence boundaries (. ! ? ;) while avoiding splitting decimal numbers like 3.14
    parts = re.split(r"(?<=[.!?])\s+(?=[^\d])|(?<=;)\s+", clean)
    return [p.strip() for p in parts if p and p.strip()]


def _resolve_nllb_lang(code: str) -> str:
    raw = (code or "").strip()
    if "_" in raw:
        return raw
    return _LANG_ALIAS.get(raw.lower(), raw or "eng_Latn")


def get_engine() -> Vieneu:
    global _tts, _voices_list, _sample_rate
    if _tts is not None:
        return _tts
    with _lock:
        if _tts is None:
            t0 = time.perf_counter()
            try:
                _tts = Vieneu()
            except Exception:
                # If offline cache was missing a file, retry online once
                os.environ.pop("HF_HUB_OFFLINE", None)
                _tts = Vieneu()
            _sample_rate = int(getattr(_tts, "sample_rate", 48000) or 48000)
            raw_voices = _tts.list_preset_voices() if hasattr(_tts, "list_preset_voices") else []
            _voices_list = [
                {"id": v_id, "label": label}
                for (label, v_id) in raw_voices
            ]
            print(
                f"[local-vieneu] Ready in {time.perf_counter() - t0:.2f}s "
                f"({len(_voices_list)} preset voices, {_sample_rate}Hz)",
                flush=True,
            )
    return _tts


class TtsRequest(BaseModel):
    text: str
    voice: Optional[str] = None
    denoise: bool = True


class TranslateRequest(BaseModel):
    texts: list[str]
    sourceLang: str = "vie_Latn"
    targetLang: str = "eng_Latn"
    beamSize: int = 2


@app.on_event("startup")
def _warmup() -> None:
    get_engine()


@app.get("/health")
def health():
    get_engine()
    return {
        "ok": True,
        "engine": "vieneu-onnx",
        "sampleRate": _sample_rate,
        "voices": _voices_list,
        "translator": {
            "available": _nllb_files_ready(),
            "loaded": _translator is not None,
            "engine": "nllb-200-distilled-600M-ct2-int8",
        },
    }


@app.get("/translate/health")
def translate_health():
    return {
        "ok": _nllb_files_ready(),
        "available": _nllb_files_ready(),
        "loaded": _translator is not None,
        "engine": "nllb-200-distilled-600M-ct2-int8",
        "modelDir": _NLLB_MODEL_DIR,
    }


@app.post("/translate")
def translate_batch(req: TranslateRequest):
    if not req.texts:
        return {"translations": [], "elapsedMs": 0, "engine": "nllb-200-distilled-600M-ct2-int8"}

    translator, sp = get_translator()
    src_code = _resolve_nllb_lang(req.sourceLang)
    tgt_code = _resolve_nllb_lang(req.targetLang)
    beam = max(1, min(4, int(req.beamSize or 2)))

    t0 = time.perf_counter()
    # Flatten multi-sentence narrations into sentence chunks so NLLB-200 never truncates long beats
    flat_sents: list[str] = []
    spans: list[tuple[int, int]] = []
    for txt in req.texts:
        sents = _split_sentences(txt)
        start = len(flat_sents)
        flat_sents.extend(sents)
        spans.append((start, len(flat_sents)))

    if not flat_sents:
        return {
            "translations": ["" for _ in req.texts],
            "elapsedMs": 0,
            "engine": "nllb-200-distilled-600M-ct2-int8",
        }

    src_tokens = [[src_code] + sp.encode(s, out_type=str) + ["</s>"] for s in flat_sents]
    with _tr_lock:
        results = translator.translate_batch(
            src_tokens,
            target_prefix=[[tgt_code]] * len(src_tokens),
            beam_size=beam,
            max_decoding_length=192,
            repetition_penalty=1.1,
            no_repeat_ngram_size=3,
        )

    decoded_sents: list[str] = []
    for r in results:
        toks = r.hypotheses[0] if r.hypotheses else []
        if toks and toks[0] == tgt_code:
            toks = toks[1:]
        decoded_sents.append(sp.decode(toks).strip())

    joiner = "" if tgt_code in ("jpn_Jpan", "zho_Hans", "zho_Hant") else " "
    out_texts = [
        joiner.join(s for s in decoded_sents[a:b] if s).strip()
        for (a, b) in spans
    ]
    elapsed_ms = int((time.perf_counter() - t0) * 1000)
    return {
        "translations": out_texts,
        "elapsedMs": elapsed_ms,
        "sentenceCount": len(flat_sents),
        "engine": "nllb-200-distilled-600M-ct2-int8",
    }


@app.post("/tts")
def synthesize(req: TtsRequest):
    text = (req.text or "").strip()
    if not text:
        raise HTTPException(status_code=400, detail="Missing text")

    engine = get_engine()
    voice_name = (req.voice or "").strip() or "Hải Đăng"

    t0 = time.perf_counter()
    with _lock:
        voice_obj = _voice_cache.get(voice_name)
        if voice_obj is None:
            try:
                voice_obj = engine.get_preset_voice(voice_name)
                _voice_cache[voice_name] = voice_obj
            except Exception:
                voice_obj = engine.get_preset_voice()

        audio = engine.infer(
            text,
            voice=voice_obj,
            denoise=req.denoise,
            apply_watermark=False,
        )

    buf = io.BytesIO()
    sf.write(buf, audio, _sample_rate, format="WAV", subtype="PCM_16")
    wav_bytes = buf.getvalue()
    elapsed = time.perf_counter() - t0
    dur = len(audio) / float(_sample_rate)
    return Response(
        content=wav_bytes,
        media_type="audio/wav",
        headers={
            "X-TTS-Engine": "vieneu-onnx",
            "X-TTS-Voice": voice_name.encode("ascii", "ignore").decode("ascii") or "preset",
            "X-TTS-Gen-Ms": str(int(elapsed * 1000)),
            "X-TTS-Audio-Ms": str(int(dur * 1000)),
        },
    )


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("LOCAL_TTS_PORT", "8018"))
    uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")
