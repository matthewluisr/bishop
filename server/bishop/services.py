"""The services the server knows. Keep in step with `connected` services in src/data/services.ts; a test compares them."""

ENGINE = {
    "face-matching": "face", "face-search-inhouse": "face", "face-search-external": "face", "face-detection": "face",
    "spoof-detection": "face", "face-liveness": "face", "voice-liveness": "voice", "signature-extraction": "signature",
    "nudity-detection": "screening", "sensitive-crop": "screening", "deepfake-detection": "screening", "image-enhancer": "image",
    "decision-model": "models", "signature-simulation": "models", "model-registry": "models",
}
BROWSER = {"image-cropper": "image", "image-quality-check": "image", "encoding-converter": "image"}
CATEGORY = ENGINE | BROWSER
REGISTRY = "model-registry"  # Works with stored files instead of checking one, so it has its own routes.
BATCH = {"face-detection", "spoof-detection", "deepfake-detection", "face-liveness"}
PERMISSIONS = ("manage-users", "review-requests", "view-activity")
