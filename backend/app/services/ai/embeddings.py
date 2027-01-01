import asyncio
import hashlib
import re
from functools import lru_cache

import numpy as np

from app.core.config import settings
from app.core.logging import get_logger
from app.models.ai import InferenceMode

logger = get_logger("app.services.ai.embeddings")

EMBEDDING_DIM = 384
_TOKEN_RE = re.compile(r"[a-z0-9+#]+")


def _heuristic_embed(text: str) -> list[float]:
    """Deterministic L2-normalized 384-dim feature-hashing embedding for offline fallback."""
    vec = np.zeros(EMBEDDING_DIM, dtype=np.float32)
    tokens = _TOKEN_RE.findall(text.lower())
    if not tokens:
        vec[0] = 1.0
        return vec.tolist()

    ngrams = list(tokens)
    ngrams.extend(f"{tokens[i]}_{tokens[i + 1]}" for i in range(len(tokens) - 1))

    for gram in ngrams:
        digest = hashlib.blake2b(gram.encode("utf-8"), digest_size=8).digest()
        val = int.from_bytes(digest, "little")
        idx = val % EMBEDDING_DIM
        sign = 1.0 if ((val >> 16) & 1) == 0 else -1.0
        vec[idx] += sign

    norm = float(np.linalg.norm(vec))
    if norm > 0.0:
        vec /= norm
    else:
        vec[0] = 1.0
    return [float(x) for x in vec]


def cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    """Compute cosine similarity between two embedding vectors."""
    a = np.asarray(vec_a, dtype=np.float32)
    b = np.asarray(vec_b, dtype=np.float32)
    denom = float(np.linalg.norm(a) * np.linalg.norm(b))
    if denom <= 0.0:
        return 0.0
    return float(np.dot(a, b) / denom)


def calibrate_semantic_score(raw_cosine: float) -> float:
    """Remap cosine similarity [0.20, 0.85] into a calibrated [0, 100] score."""
    scaled = ((raw_cosine - 0.20) / (0.85 - 0.20)) * 100.0
    return round(max(0.0, min(100.0, scaled)), 2)


class EmbeddingService:
    """Lazy-loaded FastEmbed ONNX singleton with deterministic offline fallback."""

    def __init__(self, model_name: str = settings.EMBEDDING_MODEL) -> None:
        self.model_name = model_name
        self._model: object | None = None
        self._load_failed = False

    def _get_onnx_model(self) -> object | None:
        if self._model is not None:
            return self._model
        if self._load_failed:
            return None

        try:
            from fastembed import TextEmbedding

            self._model = TextEmbedding(model_name=self.model_name)
            logger.info("fastembed_onnx_loaded", model=self.model_name)
            return self._model
        except Exception as exc:
            self._load_failed = True
            logger.warning(
                "fastembed_onnx_unavailable_using_fallback",
                model=self.model_name,
                error=str(exc),
            )
            return None

    def embed_texts_sync(
        self,
        texts: list[str],
        *,
        force_heuristic: bool = False,
    ) -> tuple[list[list[float]], InferenceMode]:
        """Embed a batch of texts synchronously, falling back safely if offline."""
        if not texts:
            return [], InferenceMode.HEURISTIC_FALLBACK

        if not force_heuristic:
            model = self._get_onnx_model()
            if model is not None:
                try:
                    raw_vectors = list(model.embed(texts))  # type: ignore[attr-defined]
                    normalized: list[list[float]] = []
                    for vec in raw_vectors:
                        arr = np.asarray(vec, dtype=np.float32)
                        norm = float(np.linalg.norm(arr))
                        if norm > 0.0:
                            arr = arr / norm
                        normalized.append([float(x) for x in arr])
                    return normalized, InferenceMode.LOCAL_ONNX
                except Exception as exc:
                    logger.warning("fastembed_inference_failed", error=str(exc))
                    if not settings.HF_OFFLINE_FALLBACK:
                        raise

        return [_heuristic_embed(t) for t in texts], InferenceMode.HEURISTIC_FALLBACK

    async def embed_texts(
        self,
        texts: list[str],
        *,
        force_heuristic: bool = False,
    ) -> tuple[list[list[float]], InferenceMode]:
        """Async wrapper running ONNX inference off the event loop via asyncio.to_thread."""
        return await asyncio.to_thread(
            self.embed_texts_sync,
            texts,
            force_heuristic=force_heuristic,
        )


@lru_cache(maxsize=1)
def get_embedding_service() -> EmbeddingService:
    """Return the process-wide EmbeddingService singleton."""
    return EmbeddingService()
