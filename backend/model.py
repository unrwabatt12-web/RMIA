"""
model.py  —  TB Detection AI Model Handler

Loads BEST_TB_MODEL.keras (DenseNet121, binary PA-chest-X-ray classifier).
Raises a clear error if the model file is missing — no dummy fallback.

DenseNet121 was selected as the best model based on evaluation results:
  AUC     : 0.9995  (vs EfficientNetB4: 0.9950)
  Test set: 700 TN, 133 TP, 1 FP, 6 FN  (840 total samples)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  VALIDATION PIPELINE  (ChestXrayValidator)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  Stage 0 — Basic sanity
            Resolution >= 64 px, image must be near-grayscale (not a photo).

  Stage 1 — Modality guard  (HARD REJECT with specific error message)
            1a. CT scan detection
                CT scanners reconstruct inside a circular Field-of-View.
                All four image corners are pure black (~0) AND the overall
                background fraction is high (> 20%).  Critically, the image
                inner region must also lack sufficient bright bone/mediastinum
                signal (< 4% bright pixels in the centre), which prevents
                false-positive rejection of chest X-rays that merely have
                black padding borders.
            1b. CT / MRI combined
                Very high near-black background fraction (> 20%) AND
                >= 3 dark corners.  Catches rotated CT and most MRI types
                (brain/spine/abdomen all share the dark-background trait).
                Guard: inner bright fraction < 4% prevents padded X-rays.
            1c. MRI without corner artifact
                High near-black background (> 20%) AND very few bright
                pixels (< 6%).  X-rays always have many bright pixels
                from bone and mediastinum; MRI soft-tissue images do not.

  Stage 2 — X-ray quality checks
            Aspect ratio <= 2.5, sufficient contrast, sensible mean intensity.

  Stage 3 — Chest anatomy scoring  (must pass >= 3 of 5)
            A  Bilateral symmetry   Pearson r >= 0.50 (paired lung fields)
            B  Lung-field darkness  lateral thirds darker than central third
            C  Dark-pixel density   15-70% of pixels are dark lung air
            D  Vertical gradient    top quarter != bottom quarter intensity
            E  Upper mediastinum    central column of upper half is noticeably
                                    brighter than lateral lung apices

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  POST-MODEL GATE  (inside TBDetectionModel.predict)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  Step 3b — TB-relevance confidence gate
            If BEST_TB_MODEL returns < 55% confidence in either direction
            the image is out-of-distribution (not a TB-relevant chest X-ray
            that slipped past the heuristic checks).  Rejected as
            error_type = 'not_tb_relevant'.
"""

import os
import sys
import io

# ── Silence TensorFlow / Keras BEFORE any tf import ──────────────────────────
os.environ['TF_CPP_MIN_LOG_LEVEL']  = '3'
os.environ['TF_ENABLE_ONEDNN_OPTS'] = '0'
os.environ['KERAS_BACKEND']         = 'tensorflow'
os.environ['KERAS_VERBOSE']         = '0'
# -----------------------------------------------------------------------------

import time
import logging
from datetime import datetime
import numpy as np

logging.getLogger('tensorflow').setLevel(logging.ERROR)
logging.getLogger('keras').setLevel(logging.ERROR)
logging.getLogger('absl').setLevel(logging.ERROR)
logging.getLogger('h5py').setLevel(logging.ERROR)

import tensorflow as tf
tf.get_logger().setLevel('ERROR')
tf.autograph.set_verbosity(0)

try:
    import absl.logging
    absl.logging.set_verbosity(absl.logging.ERROR)
    absl.logging.set_stderrthreshold('fatal')
    absl.logging.get_absl_handler().python_handler.stream = open(os.devnull, 'w')
except Exception:
    pass

from tensorflow.keras.models import load_model # type: ignore
from tensorflow.keras.preprocessing import image # type: ignore
from PIL import Image


# ==================== SILENCE CONTEXT MANAGER ====================

class _SilenceOutput:
    """
    Suppresses stdout / stderr during model load to prevent the Keras
    config JSON dump from polluting the console.

    Windows : Python-level redirect only (os.dup2 raises OSError on Windows).
    Linux/Mac: OS-level fd redirect + Python-level (catches C++ TF noise too).
    """

    def __init__(self):
        self._is_windows = sys.platform == 'win32'

    def __enter__(self):
        self._py_stdout = sys.stdout
        self._py_stderr = sys.stderr
        sys.stdout      = io.StringIO()
        sys.stderr      = io.StringIO()

        if not self._is_windows:
            try:
                self._devnull        = open(os.devnull, 'w')
                self._real_stdout_fd = os.dup(1)
                self._real_stderr_fd = os.dup(2)
                os.dup2(self._devnull.fileno(), 1)
                os.dup2(self._devnull.fileno(), 2)
                self._fd_redirected  = True
            except Exception:
                self._fd_redirected  = False
        else:
            self._fd_redirected = False
        return self

    def __exit__(self, *args):
        if self._fd_redirected:
            try:
                os.dup2(self._real_stdout_fd, 1)
                os.dup2(self._real_stderr_fd, 2)
                os.close(self._real_stdout_fd)
                os.close(self._real_stderr_fd)
                self._devnull.close()
            except Exception:
                pass
        sys.stdout = self._py_stdout
        sys.stderr = self._py_stderr


# ==================== IMAGE VALIDATOR ====================

class ChestXrayValidator:
    """
    4-stage pipeline that accepts only TB-relevant PA/AP chest X-rays and
    explicitly rejects CT scans, MRI scans, and non-chest X-rays.

    See module docstring for full algorithm description.

    FIX (v2): CT/MRI detection in Stage 1a and 1b now also checks the
    inner-region bright-pixel fraction before hard-rejecting.  This prevents
    false-positive CT rejections of chest X-rays that have been padded with
    black borders (e.g. DICOM-to-JPEG exports with black background padding).
    A true CT scan has uniformly medium-grey internal content with very few
    bright pixels; a padded X-ray still shows abundant bone/mediastinum
    brightness in its inner region.
    """

    # ── Stage 0 ───────────────────────────────────────────────────────────────
    MIN_RESOLUTION          = 64
    MAX_COLOR_SATURATION    = 30    # per-channel mean absolute difference

    # ── Stage 1 — CT detection ────────────────────────────────────────────────
    CT_CORNER_SAMPLE_PCT    = 0.08  # crop this fraction of min(h,w) per corner
    CT_CORNER_DARK_MAX      = 15    # corner patch mean <= this counts as "dark"
    CT_ALL_CORNERS          = 4     # all 4 dark corners (necessary, not sufficient)
    BG_PIXEL_THRESH         = 15    # pixel <= this = near-black background pixel
    CT_BG_FRAC_MIN          = 0.20  # > 20% near-black required alongside corners

    # Inner-region bright-pixel guard — prevents false CT rejection of padded X-rays.
    # A chest X-ray always has abundant bone/mediastinum signal in its centre (>= 4%).
    # A true CT scan lacks this signal in its inner region (< 4% bright pixels).
    CT_INNER_MARGIN_PCT     = 0.20  # use centre 60% of image (strip 20% each side)
    CT_INNER_BRIGHT_MAX     = 0.04  # < 4% bright pixels in centre = true CT/MRI

    # ── Stage 1 — MRI detection ───────────────────────────────────────────────
    MRI_BG_FRAC_MIN         = 0.20  # > 20% near-black background
    MRI_BRIGHT_FRAC_MAX     = 0.06  # < 6% bright pixels (no bone signal in MRI)
    BRIGHT_PIXEL_THRESH     = 200   # pixel >= this counts as "bright"

    # ── Stage 2 ───────────────────────────────────────────────────────────────
    MAX_ASPECT_RATIO        = 2.5
    MIN_STD_DEVIATION       = 10
    MIN_MEAN_INTENSITY      = 20
    MAX_MEAN_INTENSITY      = 235

    # ── Stage 3 anatomy ───────────────────────────────────────────────────────
    MIN_SYMMETRY_CORR       = 0.50  # Pearson r, left vs mirrored-right half
    LUNG_DARK_MARGIN        = 8.0   # central_mean - lateral_mean >= this
    MIN_DARK_PIXEL_FRAC     = 0.15  # fraction of pixels <= DARK_PIX_THRESH
    MAX_DARK_PIXEL_FRAC     = 0.70
    DARK_PIX_THRESH         = 60    # pixel <= this = dark lung air
    MIN_VERT_GRADIENT       = 5.0   # |bottom_mean - top_mean|
    UPPER_MEDIASTINUM_RATIO = 1.12  # upper-central / upper-lateral brightness

    MIN_ANATOMY_SCORE       = 3     # must pass >= 3 of 5 anatomy checks

    # ─────────────────────────────────────────────────────────────────────────

    def validate(self, img_path: str) -> dict:
        """
        Run the full 4-stage pipeline on the image at img_path.

        Returns
        -------
        {'is_valid': True,  'reason': str, 'checks': dict}   -- pass
        {'is_valid': False, 'reason': str, 'checks': dict}   -- reject
        """

        # ── Open image ────────────────────────────────────────────────────────
        try:
            img_pil = Image.open(img_path).convert("RGB")
        except Exception as exc:
            return self._reject(
                f"Invalid Image — cannot open file: {exc}",
                modality='Unreadable File',
            )

        width, height = img_pil.size
        img_arr       = np.array(img_pil).astype(np.float32)
        gray          = np.mean(img_arr, axis=2)   # (H, W) in [0, 255]
        h, w          = gray.shape
        checks        = {}

        # ══════════════════════════════════════════════════════════════════════
        #  Stage 0 — Basic sanity
        # ══════════════════════════════════════════════════════════════════════

        # 0a. Minimum resolution
        checks['resolution'] = (
            width  >= self.MIN_RESOLUTION and
            height >= self.MIN_RESOLUTION
        )
        if not checks['resolution']:
            return self._reject(
                f"Image too small ({width}x{height} px). "
                f"Minimum required: {self.MIN_RESOLUTION}x{self.MIN_RESOLUTION} px.",
                checks,
                modality='Invalid Image (Too Small)',
            )

        # 0b. Colorfulness — medical radiological images are grayscale
        r, g, b    = img_arr[:, :, 0], img_arr[:, :, 1], img_arr[:, :, 2]
        color_diff = (
            np.mean(np.abs(r - g)) +
            np.mean(np.abs(r - b)) +
            np.mean(np.abs(g - b))
        ) / 3.0
        checks['grayscale'] = color_diff <= self.MAX_COLOR_SATURATION
        if not checks['grayscale']:
            return self._reject(
                "Invalid Image — colour photograph detected. "
                f"(colour saturation score = {color_diff:.1f}). "
                "X-rays, CT scans, and MRI scans are all greyscale. "
                "Please upload a standard PA or AP chest X-ray.",
                checks,
                modality='Colour Photograph',
            )

        # ══════════════════════════════════════════════════════════════════════
        #  Stage 1 — Modality guard  (hard-reject CT and MRI)
        # ══════════════════════════════════════════════════════════════════════

        # Pre-compute background and bright-pixel fractions used by all three
        # modality sub-checks below.
        bg_frac     = float(np.sum(gray <= self.BG_PIXEL_THRESH))     / gray.size
        bright_frac = float(np.sum(gray >= self.BRIGHT_PIXEL_THRESH)) / gray.size
        checks['background_fraction'] = round(bg_frac,     3)
        checks['bright_fraction']     = round(bright_frac, 3)

        # Corner patch size (at least 5 px even for small images)
        cs = max(int(min(h, w) * self.CT_CORNER_SAMPLE_PCT), 5)
        corner_means = {
            'top_left':     float(np.mean(gray[:cs,  :cs])),
            'top_right':    float(np.mean(gray[:cs,  -cs:])),
            'bottom_left':  float(np.mean(gray[-cs:, :cs])),
            'bottom_right': float(np.mean(gray[-cs:, -cs:])),
        }
        dark_corners = sum(
            1 for v in corner_means.values() if v <= self.CT_CORNER_DARK_MAX
        )
        checks['corner_means']      = {k: round(v, 1) for k, v in corner_means.items()}
        checks['dark_corner_count'] = dark_corners

        # ── Pre-compute inner-region bright fraction (used by 1a and 1b) ──────
        # Strip CT_INNER_MARGIN_PCT from each side and measure bright pixels
        # in the remaining central region.  Chest X-rays (even heavily padded
        # ones) always have abundant bone/mediastinum signal (>= 4%) here.
        # True CT and MRI scans do not — their inner content is medium-grey
        # soft tissue with very few pixels above the BRIGHT_PIXEL_THRESH.
        margin_y = max(int(h * self.CT_INNER_MARGIN_PCT), cs + 1)
        margin_x = max(int(w * self.CT_INNER_MARGIN_PCT), cs + 1)
        inner_region = gray[margin_y : h - margin_y, margin_x : w - margin_x]
        if inner_region.size > 0:
            inner_bright_frac = (
                float(np.sum(inner_region >= self.BRIGHT_PIXEL_THRESH))
                / inner_region.size
            )
        else:
            inner_bright_frac = bright_frac   # fallback for tiny images
        checks['inner_bright_fraction'] = round(inner_bright_frac, 3)

        # ── 1a. CT scan — circular FOV corner artifact ─────────────────────────
        # Standard DICOM-to-PNG/JPEG export always preserves the circular FOV
        # black corners.  This is the single most reliable CT indicator —
        # BUT it must be combined with:
        #   (i)  a high global background fraction (true CT has lots of black), AND
        #   (ii) low inner-region bright fraction (true CT lacks bone signal).
        # Without (i) and (ii) many valid chest X-rays with black padding borders
        # were falsely rejected.
        if dark_corners == self.CT_ALL_CORNERS:
            is_true_ct = (
                bg_frac           >  self.CT_BG_FRAC_MIN and
                inner_bright_frac <  self.CT_INNER_BRIGHT_MAX
            )
            if is_true_ct:
                checks['not_ct_scan'] = False
                return self._reject(
                    "Invalid Image — CT scan detected. "
                    "This system was trained exclusively on chest X-rays "
                    "(PA/AP projection) and cannot analyse CT images. "
                    "CT scans have fundamentally different tissue contrast, spatial "
                    "resolution, and imaging physics compared to X-rays, and will "
                    "produce invalid TB screening results. "
                    "Please upload a standard posterior-anterior (PA) or "
                    "anterior-posterior (AP) chest radiograph.",
                    checks,
                    modality='CT Scan',
                )
        checks['not_ct_scan'] = True

        # ── 1b. CT or MRI — high background fraction + majority corners dark ───
        # Catches rotated CT exports (3 of 4 corners dark) and the majority of
        # MRI scan types (brain axial, spine sagittal, abdominal) which all
        # share a characteristically large near-black background.
        # Inner-region bright-fraction guard prevents false rejection of
        # padded chest X-rays that happen to have 3 dark corners.
        if bg_frac > self.CT_BG_FRAC_MIN and dark_corners >= 3:
            is_true_ct_mri = inner_bright_frac < self.CT_INNER_BRIGHT_MAX
            if is_true_ct_mri:
                checks['not_ct_mri'] = False
                return self._reject(
                    "Invalid Image — CT or MRI scan detected. "
                    "This system is designed exclusively for chest X-ray (radiograph) "
                    "analysis. CT and MRI scans have a characteristically large "
                    "near-black background region that is absent in standard chest "
                    "X-rays. "
                    "Please upload a standard PA or AP chest X-ray.",
                    checks,
                    modality='CT / MRI Scan',
                )
        checks['not_ct_mri'] = True

        # ── 1c. MRI — large dark background + absent bone signal ───────────────
        # In X-rays, cortical bone and the mediastinum always produce many bright
        # pixels (>= 200/255).  MRI soft-tissue images (T1, T2, FLAIR, DWI) have
        # very little such signal because cortical bone returns near-zero MRI
        # signal.  High background fraction + low bright fraction = MRI.
        # Note: this check uses the GLOBAL bright_frac (not inner), which is the
        # correct signal here — overall bone brightness across the whole image.
        if bg_frac > self.MRI_BG_FRAC_MIN and bright_frac < self.MRI_BRIGHT_FRAC_MAX:
            checks['not_mri'] = False
            return self._reject(
                "Invalid Image — MRI scan detected. "
                "This system cannot analyse MRI images. "
                "MRI scans lack the bone-density bright-pixel signal "
                "that is essential for TB-pattern recognition on chest X-rays. "
                "Please upload a standard PA or AP chest X-ray.",
                checks,
                modality='MRI Scan',
            )
        checks['not_mri'] = True

        # ══════════════════════════════════════════════════════════════════════
        #  Stage 2 — X-ray quality checks
        # ══════════════════════════════════════════════════════════════════════

        # 2a. Aspect ratio
        aspect               = max(width, height) / min(width, height)
        checks['aspect_ratio'] = aspect <= self.MAX_ASPECT_RATIO
        if not checks['aspect_ratio']:
            return self._reject(
                f"Invalid Image — unusual aspect ratio ({aspect:.2f}:1). "
                "Standard chest X-rays are near-square to mildly rectangular. "
                "Very wide images (e.g. panoramic dental X-rays) are not "
                "suitable for TB screening.",
                checks,
                modality='Non-Chest X-Ray (Aspect Ratio)',
            )

        # 2b. Contrast
        std_dev              = float(np.std(gray))
        checks['contrast']   = std_dev >= self.MIN_STD_DEVIATION
        if not checks['contrast']:
            return self._reject(
                f"Invalid Image — insufficient contrast (std dev = {std_dev:.1f}). "
                "A diagnostic chest X-ray should show clear tonal variation "
                "between the dark lung fields and the bright bones/mediastinum.",
                checks,
                modality='Invalid X-Ray (Low Contrast)',
            )

        # 2c. Intensity range
        mean_intensity       = float(np.mean(gray))
        checks['intensity']  = (
            self.MIN_MEAN_INTENSITY < mean_intensity < self.MAX_MEAN_INTENSITY
        )
        if not checks['intensity']:
            return self._reject(
                f"Invalid Image — image brightness ({mean_intensity:.1f}/255) is "
                "outside the acceptable range. "
                "The image is either severely under-exposed or over-exposed "
                "and cannot be used for TB screening.",
                checks,
                modality='Invalid X-Ray (Exposure)',
            )

        # ══════════════════════════════════════════════════════════════════════
        #  Stage 3 — Chest anatomy scoring
        # ══════════════════════════════════════════════════════════════════════

        anatomy_score  = 0
        anatomy_detail = {}

        # ── Check A: Bilateral symmetry ────────────────────────────────────────
        # PA/AP chest X-rays are roughly left-right mirror images (paired lung
        # fields of similar size and density).  Other X-rays (knee, hand, spine,
        # skull) all lack this symmetry.
        mid           = w // 2
        left_half     = gray[:, :mid]
        right_flipped = np.fliplr(gray[:, mid : mid + mid])
        try:
            cc          = np.corrcoef(left_half.flatten(), right_flipped.flatten())
            symmetry_r  = float(cc[0, 1])
        except Exception:
            symmetry_r  = 0.0
        checks['bilateral_symmetry']     = symmetry_r >= self.MIN_SYMMETRY_CORR
        anatomy_detail['symmetry_r']     = round(symmetry_r, 3)
        if checks['bilateral_symmetry']:
            anatomy_score += 1

        # ── Check B: Lung-field darkness pattern ──────────────────────────────
        # Air-filled lung fields (outer thirds) are darker than the heart and
        # mediastinum (central third).  Spine AP and skull X-rays fail here
        # because they lack dark lateral lung zones.
        third          = w // 3
        central_col    = gray[:,  third : 2 * third]
        lateral_col    = np.concatenate(
            [gray[:, :third], gray[:, 2 * third:]], axis=1
        )
        central_mean   = float(np.mean(central_col))
        lateral_mean_v = float(np.mean(lateral_col))
        dark_diff      = central_mean - lateral_mean_v
        checks['lung_field_darkness']        = dark_diff >= self.LUNG_DARK_MARGIN
        anatomy_detail['lung_darkness_diff'] = round(dark_diff, 2)
        if checks['lung_field_darkness']:
            anatomy_score += 1

        # ── Check C: Dark-pixel air density ───────────────────────────────────
        # Air in the lung fields creates large dark zones.  The dark-pixel
        # fraction must be substantial (>= 15 %) but not overwhelming (<= 70 %,
        # to exclude images where nearly the entire frame is blacked out).
        dark_frac              = float(np.sum(gray <= self.DARK_PIX_THRESH)) / gray.size
        checks['dark_pixel_density']         = (
            self.MIN_DARK_PIXEL_FRAC <= dark_frac <= self.MAX_DARK_PIXEL_FRAC
        )
        anatomy_detail['dark_fraction']      = round(dark_frac, 3)
        if checks['dark_pixel_density']:
            anatomy_score += 1

        # ── Check D: Vertical intensity gradient ──────────────────────────────
        # The top quarter (lung apices, clavicles) and the bottom quarter
        # (diaphragm, upper abdomen) have detectably different mean intensities
        # in a chest X-ray.  A flat vertical distribution strongly suggests a
        # non-chest projection or a non-radiological image.
        quarter        = h // 4
        top_mean       = float(np.mean(gray[:quarter,     :]))
        bottom_mean    = float(np.mean(gray[3 * quarter:, :]))
        vert_grad      = abs(bottom_mean - top_mean)
        checks['vertical_gradient']          = vert_grad >= self.MIN_VERT_GRADIENT
        anatomy_detail['vertical_gradient']  = round(vert_grad, 2)
        if checks['vertical_gradient']:
            anatomy_score += 1

        # ── Check E: Upper mediastinal brightness signature ────────────────────
        # In the upper half of a PA chest X-ray the central column (trachea,
        # clavicle heads, upper mediastinum) is noticeably brighter than the
        # lateral regions (dark lung apices).
        # This ratio discriminates chest X-rays from knee, hand, skull, and
        # other non-chest radiographs where no such central brightness exists.
        upper           = gray[:h // 2, :]
        uw              = upper.shape[1]
        w3              = uw // 3
        upper_ctr       = float(np.mean(upper[:, w3 : 2 * w3]))
        upper_lat       = float(np.mean(
            np.concatenate([upper[:, :w3], upper[:, 2 * w3:]], axis=1)
        ))
        upper_ratio     = upper_ctr / max(upper_lat, 1.0)
        checks['upper_mediastinum']               = upper_ratio >= self.UPPER_MEDIASTINUM_RATIO
        anatomy_detail['upper_mediastinum_ratio'] = round(upper_ratio, 3)
        if checks['upper_mediastinum']:
            anatomy_score += 1

        checks['anatomy_score']  = anatomy_score
        checks['anatomy_detail'] = anatomy_detail

        # ── Stage 3 gate ───────────────────────────────────────────────────────
        if anatomy_score < self.MIN_ANATOMY_SCORE:
            failed = [
                k for k in (
                    'bilateral_symmetry', 'lung_field_darkness',
                    'dark_pixel_density', 'vertical_gradient',
                    'upper_mediastinum'
                )
                if not checks.get(k)
            ]
            return self._reject(
                f"Invalid Image — image does not appear to be a chest X-ray "
                f"suitable for TB analysis (anatomy score: {anatomy_score}/5, "
                f"minimum required: {self.MIN_ANATOMY_SCORE}/5). "
                f"Failed checks: {', '.join(failed)}. "
                "This may be an X-ray of another body part "
                "(e.g. knee, hand, spine, or skull). "
                "Please upload a standard PA or AP chest X-ray.",
                checks,
                modality='Non-Chest X-Ray (Other Body Part)',
            )

        return {
            'is_valid': True,
            'reason':   (
                f"Image passed chest X-ray validation for TB screening "
                f"(anatomy score: {anatomy_score}/5)."
            ),
            'checks': checks,
        }

    def _reject(self, reason: str, checks: dict = None,
                modality: str = 'Unknown') -> dict:
        return {
            'is_valid':          False,
            'reason':            reason,
            'checks':            checks or {},
            'detected_modality': modality,
            'display_message':   'Invalid Image',
            'display_subtitle':  f'Detected modality: {modality}. '
                                 'Only chest X-rays (PA/AP) are accepted.',
        }


# ==================== TB DETECTION MODEL ====================

class TBDetectionModel:
    """
    Loads BEST_TB_MODEL.keras (DenseNet121) and runs binary TB detection.

    Classes : Normal = 0,  TB Positive = 1
    Input   : (224, 224, 3)  pixels in [0, 255] — DenseNet121 rescales internally
    Output  : sigmoid probability  ->  TB probability

    DenseNet121 selected over EfficientNetB4 (AUC 0.9995 vs 0.9950, test set
    of 840 samples: 700 TN, 133 TP, 1 FP, 6 FN).
    """

    MODEL_FILENAME = 'BEST_TB_MODEL.keras'
    IMG_SIZE       = (224, 224)

    def __init__(self):
        self.model_path        = os.path.join(
            os.path.dirname(os.path.abspath(__file__)), 'models', self.MODEL_FILENAME
        )
        self.model             = None
        self.is_loaded         = False
        self.model_name        = None
        self.model_type        = 'DenseNet121 — Convolutional Neural Network'
        self.task              = 'TB Detection (Binary: Normal / TB Positive)'
        self.classes           = ['Normal', 'TB Positive']
        self.predictions_made  = 0
        self.tb_positive_count = 0
        self.normal_count      = 0
        self.validator         = ChestXrayValidator()

        self._load_model()

    # ── Model loading ─────────────────────────────────────────────────────────

    def _load_model(self):
        """
        Load BEST_TB_MODEL.keras with all console output suppressed.

        compile=False  skips optimizer/loss deserialisation (not needed for
                       inference-only use).
        _SilenceOutput redirects stdout/stderr as a secondary safety net.
        """
        if not os.path.exists(self.model_path):
            raise FileNotFoundError(
                f"\n\n"
                f"  Model file not found!\n"
                f"    Expected : {self.model_path}\n\n"
                f"    Steps to fix:\n"
                f"    1. Train the model on Kaggle using TB_Training_Kaggle.ipynb\n"
                f"    2. Download BEST_TB_MODEL.keras (DenseNet121) from the Kaggle Output tab\n"
                f"    3. Place it at: {self.model_path}\n"
                f"    4. Restart the Flask app\n"
            )

        print(f"Loading model: {self.MODEL_FILENAME} ...")

        try:
            with _SilenceOutput():
                self.model = load_model(self.model_path, compile=False)

            self.is_loaded  = True
            self.model_name = self.MODEL_FILENAME

            in_shape  = self.model.input_shape
            out_shape = self.model.output_shape
            print(f"Model loaded successfully!")
            print(f"   Name   : {self.model_name}")
            print(f"   Input  : {in_shape}")
            print(f"   Output : {out_shape}")
            print(f"   Params : {self.model.count_params():,}")

        except FileNotFoundError:
            raise

        except Exception as exc:
            raise RuntimeError(
                f"\n\n"
                f"  Failed to load model: {exc}\n"
                f"    Model path : {self.model_path}\n"
                f"    Make sure the .keras file was saved correctly from Kaggle.\n"
            ) from exc

    # ── Prediction ────────────────────────────────────────────────────────────

    def predict(self, img_path: str) -> dict:
        """
        Validate the image then run TB detection.

        Returns a result dict.  When the image is rejected the dict contains:
          error        = True
          error_type   = 'invalid_image'   (heuristic validator rejected it)
                       | 'not_tb_relevant' (model returned near-50/50 result)
        """
        start_time = time.time()

        # ── Step 1: Heuristic validator ───────────────────────────────────────
        # Runs Stages 0-3 of ChestXrayValidator.
        # Rejects colour photos, CT scans, MRI scans, and non-chest X-rays
        # before any GPU work is done.
        validation = self.validator.validate(img_path)
        if not validation['is_valid']:
            elapsed = time.time() - start_time
            modality = validation.get('detected_modality', 'Unknown')
            return {
                'tb_detected':               None,
                'prediction':                'Invalid Image',
                'display_message':           'Invalid Image',
                'display_subtitle':          validation.get(
                    'display_subtitle',
                    f'Detected modality: {modality}. '
                    'Only chest X-rays (PA/AP) are accepted.',
                ),
                'detected_modality':         modality,
                'error':                     True,
                'error_type':                'invalid_image',
                'error_message':             validation['reason'],
                'validation_checks':         validation['checks'],
                'color':                     'gray',
                'priority_level':            'N/A',
                'recommended_action':        (
                    'Please upload a standard PA or AP chest X-ray '
                    'for TB screening.'
                ),
                'findings':                  (
                    f"Invalid Image — {modality} detected. "
                    f"Reason: {validation['reason']}"
                ),
                'recommendations':           (
                    'Upload a proper greyscale chest X-ray (PA or AP view) '
                    'for TB analysis.'
                ),
                'model_type':                self.model_type,
                'model_name':                self.model_name,
                'task':                      self.task,
                'processing_time':           round(elapsed, 3),
                'processing_time_ms':        int(elapsed * 1000),
                'timestamp':                 datetime.utcnow().isoformat(),
                'requires_review':           False,
                'high_confidence':           False,
                'manual_review_recommended': False,
            }

        # ── Step 2: Preprocess ────────────────────────────────────────────────
        # DenseNet121 has its own rescaling layer — pass raw [0, 255] float32.
        img_obj   = image.load_img(img_path, target_size=self.IMG_SIZE)
        img_array = image.img_to_array(img_obj)       # (224, 224, 3) float32
        img_array = np.expand_dims(img_array, axis=0) # (1, 224, 224, 3)

        # ── Step 3: Inference ─────────────────────────────────────────────────
        with _SilenceOutput():
            probs = self.model.predict(img_array, verbose=0)[0]

        # Output shape handling (DenseNet121 trained with sigmoid output):
        #   (1,) single sigmoid  -> probability of TB Positive directly
        #   (2,) softmax         -> [P(Normal), P(TB Positive)]
        if len(probs) == 1:
            tb_prob     = float(probs[0])
            normal_prob = round(1.0 - tb_prob, 4)
        else:
            normal_prob = float(probs[0])
            tb_prob     = float(probs[1])

        prediction     = 'TB Positive' if tb_prob >= 0.5 else 'Normal'
        tb_detected    = prediction == 'TB Positive'
        confidence_raw = max(tb_prob, normal_prob)

        # ── Step 3b: Post-model TB-relevance confidence gate ──────────────────
        # BEST_TB_MODEL (DenseNet121) was trained on chest X-rays only.  If it
        # returns a near-50/50 result (< 55% confidence in either direction) the
        # input is out-of-distribution — it passed the heuristic checks but is
        # not a genuine TB-relevant chest X-ray.
        # Return error_type='not_tb_relevant' so app.py deletes the upload and
        # shows a specific message rather than a meaningless borderline result.
        if confidence_raw < 0.55:
            elapsed = time.time() - start_time
            return {
                'tb_detected':               None,
                'prediction':                'Not TB-Relevant',
                'error':                     True,
                'error_type':                'not_tb_relevant',
                'error_message':             (
                    "The uploaded image does not appear to be a chest X-ray "
                    "relevant to TB detection. "
                    f"The model returned an inconclusive result "
                    f"(TB: {tb_prob * 100:.1f}%, Normal: {normal_prob * 100:.1f}%). "
                    "Please upload a standard PA or AP chest X-ray."
                ),
                'tb_probability':            round(tb_prob,      4),
                'normal_probability':        round(normal_prob,  4),
                'confidence':                round(confidence_raw, 4),
                'validation_checks':         validation.get('checks', {}),
                'color':                     'gray',
                'priority_level':            'N/A',
                'recommended_action':        (
                    'Upload a valid PA or AP chest X-ray for TB screening.'
                ),
                'findings':                  (
                    'Image rejected — model returned inconclusive probabilities. '
                    'Not a TB-relevant chest X-ray.'
                ),
                'recommendations':           (
                    'Upload a proper PA or AP chest X-ray for TB analysis.'
                ),
                'model_type':                self.model_type,
                'model_name':                self.model_name,
                'task':                      self.task,
                'processing_time':           round(elapsed, 3),
                'processing_time_ms':        int(elapsed * 1000),
                'timestamp':                 datetime.utcnow().isoformat(),
                'requires_review':           False,
                'high_confidence':           False,
                'manual_review_recommended': False,
            }

        # ── Step 4: Update session counters ───────────────────────────────────
        self.predictions_made += 1
        if tb_detected:
            self.tb_positive_count += 1
        else:
            self.normal_count += 1

        processing_time = time.time() - start_time
        confidence      = confidence_raw

        return {
            # Core result
            'tb_detected':                  tb_detected,
            'prediction':                   prediction,
            'error':                        False,
            # Probabilities
            'tb_probability':               round(tb_prob,     4),
            'tb_probability_percent':       f"{tb_prob     * 100:.2f}%",
            'normal_probability':           round(normal_prob, 4),
            'normal_probability_percent':   f"{normal_prob * 100:.2f}%",
            # Confidence
            'confidence':                   round(confidence, 4),
            'confidence_percent':           f"{confidence * 100:.2f}%",
            'confidence_level':             (
                'High'   if confidence > 0.85 else
                'Medium' if confidence > 0.70 else
                'Low'
            ),
            # Clinical
            'color':                        'red'  if tb_detected else 'green',
            'priority_level':               'Critical' if tb_detected else 'Non-Urgent',
            'risk_score':                   round(tb_prob, 4),
            'recommended_action':           (
                'Immediate clinical review & TB treatment protocol'
                if tb_detected else
                'Routine follow-up — no TB indicators detected'
            ),
            'findings':                     (
                f"Chest X-ray classified as {prediction} "
                f"(confidence: {confidence * 100:.1f}%)"
            ),
            'recommendations':              (
                'Refer to TB specialist immediately. Initiate sputum test '
                'and contact tracing.'
                if tb_detected else
                'No TB indicators detected. Continue routine screening '
                'if patient is symptomatic.'
            ),
            # Meta
            'model_type':                   self.model_type,
            'model_name':                   self.model_name,
            'task':                         self.task,
            'processing_time':              round(processing_time, 3),
            'processing_time_ms':           int(processing_time * 1000),
            'timestamp':                    datetime.utcnow().isoformat(),
            # Review flags
            'requires_review':              tb_detected,
            'high_confidence':              confidence > 0.85,
            'manual_review_recommended':    tb_detected and confidence < 0.85,
            # Session stats
            'session_predictions_made':     self.predictions_made,
            'session_tb_positive_count':    self.tb_positive_count,
            'session_normal_count':         self.normal_count,
        }

    # ── Info / stats ──────────────────────────────────────────────────────────

    def get_model_info(self) -> dict:
        return {
            'model_name':        self.model_name,
            'model_type':        self.model_type,
            'task':              self.task,
            'classes':           self.classes,
            'input_size':        f"{self.IMG_SIZE[0]}x{self.IMG_SIZE[1]}",
            'predictions_made':  self.predictions_made,
            'tb_positive_count': self.tb_positive_count,
            'normal_count':      self.normal_count,
            'is_loaded':         self.is_loaded,
        }

    def get_statistics(self) -> dict:
        total = self.predictions_made or 1
        return {
            'model_name':        self.model_name,
            'predictions_made':  self.predictions_made,
            'tb_positive_count': self.tb_positive_count,
            'normal_count':      self.normal_count,
            'tb_positive_rate':  round(self.tb_positive_count / total * 100, 1),
            'normal_rate':       round(self.normal_count      / total * 100, 1),
            'classes':           self.classes,
        }


# ==================== FACTORY ====================

def get_model() -> TBDetectionModel:
    """
    Factory function called by app.py.
    Raises FileNotFoundError if BEST_TB_MODEL.keras is missing.
    """
    return TBDetectionModel()